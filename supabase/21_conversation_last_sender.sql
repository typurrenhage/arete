-- 21_conversation_last_sender.sql
-- Track who sent the last message so the client can show "your turn / their turn".
alter table public.conversations add column if not exists last_message_sender_id uuid;

-- Extend the existing last-message trigger to also record the sender.
create or replace function public.update_conversation_last_message()
returns trigger
language plpgsql
as $$
begin
  update public.conversations
  set last_message = new.text,
      last_message_timestamp = new.created_at,
      last_message_sender_id = new.sender_id
  where id = new.conversation_id;
  return new;
end;
$$;
-- Trigger messages_update_conversation (migration 01) already calls this function.
