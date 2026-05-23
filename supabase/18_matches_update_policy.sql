-- 18_matches_update_policy.sql
-- Allow match participants to update their own match row. Needed by
-- submitUnlockAnswer (writes user_*_unlock_answer) and markMatchSeen (writes
-- user_*_seen_at), both of which run client-side under the user's session.
--
-- Before this, matches had RLS enabled with only a SELECT policy. The only
-- writer was the swipe_right() SECURITY DEFINER function, which bypasses RLS.
-- The redesigned unlock + match-overlay flows write to the row directly,
-- which RLS was silently blocking — the UPDATE affected 0 rows and the
-- subsequent .select().single() threw "cannot coerce the result to a single
-- json object".
create policy matches_update on public.matches
  for update to authenticated
  using (user_a_id = auth.uid() or user_b_id = auth.uid())
  with check (user_a_id = auth.uid() or user_b_id = auth.uid());
