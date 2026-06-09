-- 25_circles.sql
-- Invite-only small groups ("Circles"). NO public directory/discovery: a Circle is
-- visible ONLY to its members and people with a pending invite (RLS-enforced). No size
-- cap, no forced removal. All mutations go through SECURITY DEFINER RPCs; reads and
-- message sends use RLS. Invites are vouch-gated: you can only invite your connections.

create table public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  topic text,
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.circle_members (
  circle_id uuid not null references public.circles(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);

create table public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  inviter_id uuid not null references public.profiles(id) on delete cascade,
  invitee_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (circle_id, invitee_id)
);
create index circle_invites_invitee_idx on public.circle_invites (invitee_id, status);

create table public.circle_messages (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);
create index circle_messages_circle_created_idx on public.circle_messages (circle_id, created_at);

-- Membership check as SECURITY DEFINER to avoid RLS recursion inside policies.
create or replace function public.is_circle_member(cid uuid, uid uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (select 1 from public.circle_members where circle_id = cid and user_id = uid);
$$;

alter table public.circles enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_invites enable row level security;
alter table public.circle_messages enable row level security;

-- circles: visible to members or pending invitees only. No public listing exists.
create policy circles_select on public.circles
  for select to authenticated
  using (
    public.is_circle_member(id, auth.uid())
    or exists (
      select 1 from public.circle_invites ci
      where ci.circle_id = circles.id and ci.invitee_id = auth.uid() and ci.status = 'pending'
    )
  );

create policy circle_members_select on public.circle_members
  for select to authenticated
  using (public.is_circle_member(circle_id, auth.uid()));

create policy circle_invites_select on public.circle_invites
  for select to authenticated
  using (
    invitee_id = auth.uid()
    or inviter_id = auth.uid()
    or public.is_circle_member(circle_id, auth.uid())
  );

create policy circle_messages_select on public.circle_messages
  for select to authenticated
  using (public.is_circle_member(circle_id, auth.uid()));

create policy circle_messages_insert on public.circle_messages
  for insert to authenticated
  with check (sender_id = auth.uid() and public.is_circle_member(circle_id, auth.uid()));

-- Create a circle; caller becomes the first member.
create or replace function public.create_circle(name text, topic text default null)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  caller uuid := auth.uid();
  new_id uuid;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  if coalesce(trim(name), '') = '' then raise exception 'Name required'; end if;
  insert into public.circles (name, topic, created_by)
  values (trim(name), nullif(trim(coalesce(topic, '')), ''), caller)
  returning id into new_id;
  insert into public.circle_members (circle_id, user_id) values (new_id, caller);
  return new_id;
end;
$$;

-- Invite one of YOUR connections to a circle you belong to.
create or replace function public.invite_to_circle(cid uuid, invitee uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_name text;
  circle_name text;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  if not public.is_circle_member(cid, caller) then raise exception 'Only members can invite'; end if;
  if invitee = caller then raise exception 'You are already in this circle'; end if;
  if public.is_circle_member(cid, invitee) then raise exception 'They are already a member'; end if;
  if not exists (
    select 1 from public.matches m
    where (m.user_a_id = caller and m.user_b_id = invitee)
       or (m.user_a_id = invitee and m.user_b_id = caller)
  ) then
    raise exception 'You can only invite people you are connected to';
  end if;

  insert into public.circle_invites (circle_id, inviter_id, invitee_id, status)
  values (cid, caller, invitee, 'pending')
  on conflict (circle_id, invitee_id) do update set status = 'pending', inviter_id = caller, created_at = now();

  select name into caller_name from public.profiles where id = caller;
  select name into circle_name from public.circles where id = cid;
  perform public.send_expo_push(invitee, 'Circle invite',
    coalesce(caller_name, 'Someone') || ' invited you to ' || coalesce(circle_name, 'a circle'),
    jsonb_build_object('type', 'circle_invite', 'circle_id', cid));
end;
$$;

-- Accept an invite -> become a member. Returns the circle id.
create or replace function public.accept_circle_invite(invite_id uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  caller uuid := auth.uid();
  inv public.circle_invites;
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  select * into inv from public.circle_invites where id = invite_id;
  if inv.id is null then raise exception 'Invite not found'; end if;
  if inv.invitee_id <> caller then raise exception 'Not your invite'; end if;
  update public.circle_invites set status = 'accepted' where id = invite_id;
  insert into public.circle_members (circle_id, user_id)
  values (inv.circle_id, caller)
  on conflict (circle_id, user_id) do nothing;
  return inv.circle_id;
end;
$$;

-- Decline an invite (silently).
create or replace function public.decline_circle_invite(invite_id uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then raise exception 'Not authenticated'; end if;
  update public.circle_invites set status = 'declined'
   where id = invite_id and invitee_id = caller;
end;
$$;

grant select on public.circles, public.circle_members, public.circle_invites, public.circle_messages to authenticated;
grant insert on public.circle_messages to authenticated;
grant execute on function public.is_circle_member(uuid, uuid) to authenticated;
grant execute on function public.create_circle(text, text) to authenticated;
grant execute on function public.invite_to_circle(uuid, uuid) to authenticated;
grant execute on function public.accept_circle_invite(uuid) to authenticated;
grant execute on function public.decline_circle_invite(uuid) to authenticated;

alter publication supabase_realtime add table public.circle_messages;
