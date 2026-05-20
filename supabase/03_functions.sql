-- swipe_right: the only safe way to attempt a match. Enforces the 3-match weekly cap
-- atomically on the server. Returns JSON describing what happened.
create or replace function public.swipe_right(target uuid)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
  caller_count int;
  target_count int;
  reciprocal text;
  new_conv_id uuid;
  new_match record;
  user_a uuid;
  user_b uuid;
begin
  if caller is null then
    raise exception 'Not authenticated';
  end if;
  if target = caller then
    raise exception 'Cannot swipe on yourself';
  end if;

  -- Caller's match count.
  select weekly_match_count into caller_count from public.profiles where id = caller;
  if caller_count is null then
    raise exception 'Caller profile not found';
  end if;
  if caller_count >= 3 then
    -- At cap: swipe is fully blocked, not even recorded.
    return json_build_object('match', null, 'queued', false, 'blocked', true);
  end if;

  -- Record the swipe (upsert so the user can retry without duplicate-key errors).
  insert into public.swipes (swiper_id, target_id, action)
  values (caller, target, 'like')
  on conflict (swiper_id, target_id) do update set action = 'like', created_at = now();

  -- Target's cap. If target is capped, swipe is queued but no match created yet.
  select weekly_match_count into target_count from public.profiles where id = target;
  if target_count is null then
    return json_build_object('match', null, 'queued', false, 'blocked', false);
  end if;
  if target_count >= 3 then
    return json_build_object('match', null, 'queued', true, 'blocked', false);
  end if;

  -- Mutual check: did target previously right-swipe me?
  select action into reciprocal from public.swipes
   where swiper_id = target and target_id = caller;
  if reciprocal is null or reciprocal <> 'like' then
    return json_build_object('match', null, 'queued', false, 'blocked', false);
  end if;

  -- Mutual match! Create conversation with 3 random prompts, create match row, bump both counts.
  insert into public.conversations (assigned_prompts)
  values ((select array(select text from public.prompts order by random() limit 3)))
  returning id into new_conv_id;

  if caller < target then
    user_a := caller;
    user_b := target;
  else
    user_a := target;
    user_b := caller;
  end if;

  insert into public.matches (user_a_id, user_b_id, conversation_id)
  values (user_a, user_b, new_conv_id)
  returning * into new_match;

  update public.profiles set weekly_match_count = weekly_match_count + 1
   where id in (caller, target);

  return json_build_object(
    'match', row_to_json(new_match),
    'queued', false,
    'blocked', false,
    'conversation_id', new_conv_id
  );
end;
$$;

-- swipe_left: simple pass. Could be done via direct insert+RLS but wrapping keeps API symmetric.
create or replace function public.swipe_left(target uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.swipes (swiper_id, target_id, action)
  values (auth.uid(), target, 'pass')
  on conflict (swiper_id, target_id) do update set action = 'pass', created_at = now();
$$;

-- pending_like_count: number of users who right-swiped me but I haven't responded to yet.
-- Powers the "X people are waiting" retention hook.
create or replace function public.pending_like_count(for_user uuid)
returns int
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::int
  from public.swipes s
  where s.target_id = for_user
    and s.action = 'like'
    and not exists (
      select 1 from public.swipes s2
      where s2.swiper_id = for_user
        and s2.target_id = s.swiper_id
    );
$$;

-- Grant execute to authenticated role.
grant execute on function public.swipe_right(uuid) to authenticated;
grant execute on function public.swipe_left(uuid) to authenticated;
grant execute on function public.pending_like_count(uuid) to authenticated;
