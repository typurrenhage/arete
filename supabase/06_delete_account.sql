-- Deletes the calling user's profile (cascades to swipes/matches) and their auth.users row.
-- Storage objects must be deleted client-side BEFORE calling this function — once the
-- auth.users row is gone, the user's session is invalid and they can no longer delete
-- their own Storage objects via RLS policies.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Delete profile. ON DELETE CASCADE on swipes/matches FKs handles those automatically.
  delete from public.profiles where id = uid;

  -- Delete the auth user. This invalidates the current session.
  delete from auth.users where id = uid;
end;
$$;

grant execute on function public.delete_my_account() to authenticated;
