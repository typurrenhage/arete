-- Blocks: one row per (blocker, blocked) pair. A block is one-way in the DB but
-- enforced as mutual at the query layer — if I block you, neither of us sees the other.
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

alter table public.blocks enable row level security;

-- A user can read their own outgoing blocks AND any block where they are the blocked party
-- (so client code can filter "people who blocked me" from their deck).
create policy blocks_select on public.blocks
  for select to authenticated
  using (blocker_id = auth.uid() or blocked_id = auth.uid());

create policy blocks_insert on public.blocks
  for insert to authenticated
  with check (blocker_id = auth.uid());

create policy blocks_delete on public.blocks
  for delete to authenticated
  using (blocker_id = auth.uid());

-- Reports: one row per report submission. Reporter can read their own; admin (via dashboard
-- with the service role) reads all. No update / delete from client.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete set null,
  reported_id uuid not null references public.profiles(id) on delete cascade,
  reason_category text not null check (reason_category in ('spam', 'inappropriate', 'harassment', 'fake', 'other')),
  reason_text text not null default '',
  created_at timestamptz not null default now()
);
create index reports_reported_idx on public.reports (reported_id);

alter table public.reports enable row level security;

create policy reports_select on public.reports
  for select to authenticated
  using (reporter_id = auth.uid());

create policy reports_insert on public.reports
  for insert to authenticated
  with check (reporter_id = auth.uid());

-- block_user: convenience function that inserts the block AND deletes any existing
-- conversation between the two users (cascades to matches and messages).
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  pair_a uuid;
  pair_b uuid;
begin
  if me is null then raise exception 'Not authenticated'; end if;
  if target = me then raise exception 'Cannot block yourself'; end if;

  -- Insert the block (no-op if already blocked).
  insert into public.blocks (blocker_id, blocked_id) values (me, target)
    on conflict (blocker_id, blocked_id) do nothing;

  -- Delete the conversation(s) between the two, which cascades to matches and messages.
  if me < target then pair_a := me; pair_b := target;
  else pair_a := target; pair_b := me; end if;
  delete from public.conversations
   where id in (
     select conversation_id from public.matches
      where user_a_id = pair_a and user_b_id = pair_b
   );
end;
$$;

grant execute on function public.block_user(uuid) to authenticated;
