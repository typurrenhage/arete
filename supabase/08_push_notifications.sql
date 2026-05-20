-- Push notifications via Expo Push API, triggered from Postgres on new messages and matches.
-- Prerequisite: enable the `pg_net` extension in Supabase dashboard → Database → Extensions.

-- Add the push token column to profiles. Nullable so existing rows are fine.
alter table public.profiles add column if not exists expo_push_token text;

-- Helper: send a push via Expo's API. Returns the request id from pg_net.
-- Skips if recipient has no token.
create or replace function public.send_expo_push(
  recipient_id uuid,
  title text,
  body text,
  data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  token text;
begin
  select expo_push_token into token from public.profiles where id = recipient_id;
  if token is null or token = '' then return; end if;

  -- Fire-and-forget POST to Expo's push API.
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb,
    body := jsonb_build_object(
      'to', token,
      'title', title,
      'body', body,
      'data', data,
      'sound', 'default'
    )
  );
end;
$$;

-- Trigger: on a new message, push to everyone in the conversation except the sender.
create or replace function public.on_new_message_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sender_name text;
  recipient uuid;
begin
  select name into sender_name from public.profiles where id = new.sender_id;

  -- Find the other participant via the match for this conversation.
  for recipient in
    select case when m.user_a_id = new.sender_id then m.user_b_id else m.user_a_id end
    from public.matches m
    where m.conversation_id = new.conversation_id
  loop
    perform public.send_expo_push(
      recipient,
      coalesce(sender_name, 'New message'),
      new.text,
      jsonb_build_object('type', 'message', 'conversation_id', new.conversation_id)
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_message_push on public.messages;
create trigger trg_message_push
after insert on public.messages
for each row execute function public.on_new_message_push();

-- Trigger: on a new match, push to both parties.
create or replace function public.on_new_match_push()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  name_a text;
  name_b text;
begin
  select name into name_a from public.profiles where id = new.user_a_id;
  select name into name_b from public.profiles where id = new.user_b_id;

  perform public.send_expo_push(
    new.user_a_id,
    'You matched!',
    'You matched with ' || coalesce(name_b, 'someone'),
    jsonb_build_object('type', 'match', 'conversation_id', new.conversation_id)
  );
  perform public.send_expo_push(
    new.user_b_id,
    'You matched!',
    'You matched with ' || coalesce(name_a, 'someone'),
    jsonb_build_object('type', 'match', 'conversation_id', new.conversation_id)
  );
  return new;
end;
$$;

drop trigger if exists trg_match_push on public.matches;
create trigger trg_match_push
after insert on public.matches
for each row execute function public.on_new_match_push();
