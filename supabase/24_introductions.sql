-- 24_introductions.sql
-- Trust-based introductions: an introducer (matched with both) connects two of their
-- connections. Both must accept; a decline/ignore is SILENT to the other party
-- (face-saving, like the match mechanic). On mutual acceptance a normal match +
-- conversation is created (so it flows through the existing overlay/unlock/chat path)
-- WITHOUT touching the weekly match cap.
-- (Migration number 24: 23 was the reverted meet feature and is intentionally skipped.)

create table public.introductions (
  id uuid primary key default gen_random_uuid(),
  introducer_id uuid not null references public.profiles(id) on delete cascade,
  invitee_a_id uuid not null references public.profiles(id) on delete cascade,
  invitee_b_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '',
  a_accepted boolean not null default false,
  b_accepted boolean not null default false,
  a_declined boolean not null default false,
  b_declined boolean not null default false,
  resulting_match_id uuid references public.matches(id) on delete set null,
  created_at timestamptz not null default now(),
  check (invitee_a_id <> invitee_b_id),
  check (introducer_id <> invitee_a_id and introducer_id <> invitee_b_id)
);
create index introductions_invitee_a_idx on public.introductions (invitee_a_id);
create index introductions_invitee_b_idx on public.introductions (invitee_b_id);

alter table public.introductions enable row level security;

-- Read if you're the introducer or an invitee. (Writes go through the RPCs below.)
create policy introductions_select on public.introductions
  for select to authenticated
  using (auth.uid() in (introducer_id, invitee_a_id, invitee_b_id));

-- Create an introduction. Validates the caller is matched with BOTH invitees.
create or replace function public.create_introduction(invitee_a uuid, invitee_b uuid, note text default '')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  new_id uuid;
  caller_name text;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  if invitee_a = invitee_b then raise exception 'Pick two different people'; end if;
  if caller in (invitee_a, invitee_b) then raise exception 'Cannot introduce yourself'; end if;

  if not exists (
    select 1 from public.matches m
    where (m.user_a_id = caller and m.user_b_id = invitee_a)
       or (m.user_a_id = invitee_a and m.user_b_id = caller)
  ) or not exists (
    select 1 from public.matches m
    where (m.user_a_id = caller and m.user_b_id = invitee_b)
       or (m.user_a_id = invitee_b and m.user_b_id = caller)
  ) then
    raise exception 'You can only introduce people you are connected to';
  end if;

  if exists (
    select 1 from public.matches m
    where m.user_a_id = least(invitee_a, invitee_b)
      and m.user_b_id = greatest(invitee_a, invitee_b)
  ) then
    raise exception 'They are already connected';
  end if;

  if exists (
    select 1 from public.introductions i
    where i.introducer_id = caller
      and i.resulting_match_id is null
      and ((i.invitee_a_id = invitee_a and i.invitee_b_id = invitee_b)
        or (i.invitee_a_id = invitee_b and i.invitee_b_id = invitee_a))
  ) then
    raise exception 'You already introduced these two';
  end if;

  insert into public.introductions (introducer_id, invitee_a_id, invitee_b_id, note)
  values (caller, invitee_a, invitee_b, coalesce(note, ''))
  returning id into new_id;

  select name into caller_name from public.profiles where id = caller;
  perform public.send_expo_push(invitee_a, 'You have an introduction',
    coalesce(caller_name, 'Someone') || ' wants to introduce you to someone',
    jsonb_build_object('type', 'introduction'));
  perform public.send_expo_push(invitee_b, 'You have an introduction',
    coalesce(caller_name, 'Someone') || ' wants to introduce you to someone',
    jsonb_build_object('type', 'introduction'));

  return new_id;
end;
$$;

-- Accept an introduction. Returns the conversation_id when this acceptance makes it
-- mutual (a match is created), else null. The new match fires the existing
-- on_new_match_push trigger, so no extra push here.
create or replace function public.accept_introduction(intro_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  intro public.introductions;
  conv_id uuid;
  ua uuid;
  ub uuid;
  found_match_id uuid;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  select * into intro from public.introductions where id = intro_id;
  if intro.id is null then raise exception 'Introduction not found'; end if;
  if caller not in (intro.invitee_a_id, intro.invitee_b_id) then
    raise exception 'Not your introduction';
  end if;

  if caller = intro.invitee_a_id then
    update public.introductions set a_accepted = true where id = intro_id;
    intro.a_accepted := true;
  else
    update public.introductions set b_accepted = true where id = intro_id;
    intro.b_accepted := true;
  end if;

  if not (intro.a_accepted and intro.b_accepted) then
    return null;
  end if;

  if intro.resulting_match_id is not null then
    select conversation_id into conv_id from public.matches where id = intro.resulting_match_id;
    return conv_id;
  end if;

  if intro.invitee_a_id < intro.invitee_b_id then
    ua := intro.invitee_a_id; ub := intro.invitee_b_id;
  else
    ua := intro.invitee_b_id; ub := intro.invitee_a_id;
  end if;

  select id, conversation_id into found_match_id, conv_id
    from public.matches where user_a_id = ua and user_b_id = ub;

  if found_match_id is null then
    insert into public.conversations default values returning id into conv_id;
    insert into public.matches (user_a_id, user_b_id, conversation_id)
    values (ua, ub, conv_id)
    returning id into found_match_id;
  end if;

  update public.introductions set resulting_match_id = found_match_id where id = intro_id;
  return conv_id;
end;
$$;

-- Decline (silently). Marks the caller's decline flag so the card leaves their inbox.
create or replace function public.decline_introduction(intro_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  intro public.introductions;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  select * into intro from public.introductions where id = intro_id;
  if intro.id is null then return; end if;
  if caller = intro.invitee_a_id then
    update public.introductions set a_declined = true where id = intro_id;
  elsif caller = intro.invitee_b_id then
    update public.introductions set b_declined = true where id = intro_id;
  end if;
end;
$$;

grant execute on function public.create_introduction(uuid, uuid, text) to authenticated;
grant execute on function public.accept_introduction(uuid) to authenticated;
grant execute on function public.decline_introduction(uuid) to authenticated;
