-- Server-side rollback for the brand re-skin / Hooking-doc / Addendum work.
-- Paste into Supabase SQL editor and run. Every drop is guarded so it's safe to
-- run even if you never applied some of the migrations.

-- ── pg_cron jobs from 11_wednesday_drop.sql ───────────────────────────────
do $$ begin perform cron.unschedule('wednesday-drop-push'); exception when others then null; end $$;
do $$ begin perform cron.unschedule('tuesday-tease-push');  exception when others then null; end $$;
do $$ begin perform cron.unschedule('sunday-recap-push');   exception when others then null; end $$;

-- ── functions from 11/12/14 (drop before columns they may reference) ─────
drop function if exists public.send_wednesday_drop();
drop function if exists public.send_tuesday_tease();
drop function if exists public.send_sunday_recap();

drop function if exists public.propose_meeting(uuid, text);
drop function if exists public.accept_meeting(uuid, timestamptz);
drop function if exists public.decline_meeting(uuid);
drop function if exists public.skip_meeting_card(uuid);
drop function if exists public.confirm_meeting(uuid, boolean);
drop function if exists public.list_meeting_proposals(uuid);

drop function if exists public.submit_qotd_answer(text, text);
drop function if exists public.clear_qotd_answer();

-- ── tables from 12 + 15 (drop before columns they FK to) ─────────────────
drop table if exists public.meeting_confirmations cascade;
drop table if exists public.meeting_skips         cascade;
drop table if exists public.meeting_proposals     cascade;
drop table if exists public.saved_profiles        cascade;

-- ── columns added to existing tables ────────────────────────────────────
alter table public.profiles
  drop column if exists wednesday_drop_enabled,
  drop column if exists sunday_recap_enabled,
  drop column if exists tuesday_tease_enabled,
  drop column if exists prompt_id,
  drop column if exists prompt_answer,
  drop column if exists voice_intro_url,
  drop column if exists member_commitment_at,
  drop column if exists qotd_prompt,
  drop column if exists qotd_answer,
  drop column if exists qotd_answered_at,
  drop column if exists first_met_celebrated_at;

alter table public.matches  drop column if exists met_irl_at;
alter table public.messages drop column if exists meeting_id;

-- ── voice-intros storage policies (from the earlier 13.sql) ──────────────
-- Note: the bucket itself can't be dropped via SQL — Supabase's protect_delete
-- trigger blocks DELETE on storage.objects/buckets. After this script runs,
-- go to the Storage tab in the Supabase dashboard, open the 'voice-intros'
-- bucket if it exists, delete any objects in it, then delete the bucket.
drop policy if exists "Public voice intros read"      on storage.objects;
drop policy if exists "Users upload own voice intros" on storage.objects;
drop policy if exists "Users update own voice intros" on storage.objects;
drop policy if exists "Users delete own voice intros" on storage.objects;
