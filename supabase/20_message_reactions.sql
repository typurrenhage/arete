-- 20_message_reactions.sql
-- One reaction per (message, user). Re-reacting replaces the emoji (upsert).
create table public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index message_reactions_conv_idx on public.message_reactions (conversation_id);

alter table public.message_reactions enable row level security;

-- Read if you're a participant of the conversation's match.
create policy message_reactions_select on public.message_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = message_reactions.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- Insert only your own reaction, and only in a conversation you're in.
create policy message_reactions_insert on public.message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.conversation_id = message_reactions.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- Update only your own reaction (covers upsert that changes the emoji).
create policy message_reactions_update on public.message_reactions
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- Delete only your own reaction.
create policy message_reactions_delete on public.message_reactions
  for delete to authenticated
  using (user_id = auth.uid());

-- Realtime so the partner sees reactions live.
alter publication supabase_realtime add table public.message_reactions;
