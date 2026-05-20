-- Enable RLS on every table.
alter table public.profiles enable row level security;
alter table public.swipes enable row level security;
alter table public.conversations enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.prompts enable row level security;

-- profiles: anyone authenticated can read any active profile (needed for the deck).
create policy profiles_select on public.profiles
  for select to authenticated
  using (is_active = true);

-- profiles: user can only insert their own row (id must equal their auth uid).
create policy profiles_insert on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

-- profiles: user can only update their own row.
create policy profiles_update on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- swipes: a user can only read swipes they made (their own outgoing).
create policy swipes_select on public.swipes
  for select to authenticated
  using (swiper_id = auth.uid());

-- swipes: a user can only insert swipes where they are the swiper.
create policy swipes_insert on public.swipes
  for insert to authenticated
  with check (swiper_id = auth.uid());

-- matches: a user can read matches they're part of.
create policy matches_select on public.matches
  for select to authenticated
  using (user_a_id = auth.uid() or user_b_id = auth.uid());

-- conversations: visible if the user is part of the linked match.
create policy conversations_select on public.conversations
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = conversations.id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- messages: readable if the user is part of the conversation's match.
create policy messages_select on public.messages
  for select to authenticated
  using (
    exists (
      select 1 from public.matches m
      where m.conversation_id = messages.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- messages: insertable only when the user is the sender AND part of the conversation.
create policy messages_insert on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.matches m
      where m.conversation_id = messages.conversation_id
        and (m.user_a_id = auth.uid() or m.user_b_id = auth.uid())
    )
  );

-- prompts: read-only to all authenticated users.
create policy prompts_select on public.prompts
  for select to authenticated
  using (true);
