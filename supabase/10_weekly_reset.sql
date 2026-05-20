-- Weekly reset of the match cap. Runs every Wednesday at 7pm UTC.
-- Note: Wednesday = day 3 in pg_cron's 0-6 (Sun-Sat) scheme.
-- 7pm UTC is mid-afternoon US Eastern, mid-morning US Pacific. Adjust later if needed.
--
-- Prerequisite: enable the `pg_cron` extension in Supabase dashboard → Database → Extensions.

-- Unschedule an existing job by the same name first so this script is idempotent.
-- (cron.unschedule throws if the name doesn't exist; wrap in a DO block so it's safe to re-run.)
do $$
begin
  perform cron.unschedule('weekly-match-count-reset');
exception when others then
  -- Job didn't exist; nothing to unschedule.
  null;
end $$;

select cron.schedule(
  'weekly-match-count-reset',
  '0 19 * * 3',
  $$ update public.profiles set weekly_match_count = 0; $$
);
