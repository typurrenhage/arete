-- Drop the intent + intent_category columns from profiles.
-- Apply by pasting into Supabase SQL editor and running. Idempotent.
--
-- After this runs, the client code (post-Task-2) no longer reads or writes these
-- columns; any data they contained is discarded.

alter table public.profiles
  drop column if exists intent,
  drop column if exists intent_category;
