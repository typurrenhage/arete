-- Anyone (even unauthenticated) can view profile photos. Path includes the user's uuid
-- so security relies on hard-to-guess URLs.
create policy "Public profile photos read"
on storage.objects for select
to public
using (bucket_id = 'profile-photos');

-- Authenticated users can only upload to a folder named after their own user id.
create policy "Users upload to own folder"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users update own folder"
on storage.objects for update
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Users delete own folder"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'profile-photos'
  and (storage.foldername(name))[1] = auth.uid()::text
);
