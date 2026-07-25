-- Mazad Tar Phase 2B — storage buckets + realtime preparation

-- Storage buckets
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'vehicle-images',
    'vehicle-images',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp']
  ),
  (
    'vehicle-documents',
    'vehicle-documents',
    false,
    10485760,
    array['application/pdf', 'image/jpeg', 'image/png']
  )
on conflict (id) do nothing;

-- Public read for vehicle images
create policy "vehicle_images_public_read"
  on storage.objects for select
  using (bucket_id = 'vehicle-images');

create policy "vehicle_images_auth_upload"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-images'
    and auth.role() = 'authenticated'
  );

create policy "vehicle_images_owner_update"
  on storage.objects for update
  using (
    bucket_id = 'vehicle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vehicle_images_owner_delete"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Private documents: path = {user_id}/...
create policy "vehicle_docs_storage_select"
  on storage.objects for select
  using (
    bucket_id = 'vehicle-documents'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

create policy "vehicle_docs_storage_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'vehicle-documents'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "vehicle_docs_storage_delete"
  on storage.objects for delete
  using (
    bucket_id = 'vehicle-documents'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or public.is_admin()
    )
  );

-- Realtime preparation (enable publication for live features later)
-- Safe if tables already members.
do $$
begin
  alter publication supabase_realtime add table public.auction_sessions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.bids;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.wallets;
exception when duplicate_object then null;
end $$;
