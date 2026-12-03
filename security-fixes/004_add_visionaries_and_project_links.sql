-- Store optional external project cards separately from the existing internal project slugs.
alter table public.visionary_profiles
  add column project_links jsonb not null default '[]'::jsonb
  check (
    case
      when jsonb_typeof(project_links) = 'array' then jsonb_array_length(project_links) <= 20
      else false
    end
  );

-- Allow the allowlisted owner to save external project links on existing profiles.
grant update (project_links)
  on public.visionary_profiles to authenticated;

-- Allow the allowlisted owner to create a complete profile without granting delete access.
grant insert (
  slug, name, role, photo_path, bio, quote, skills, levels, learned, stats,
  projects, project_links, social_links, sort_order, updated_at
)
  on public.visionary_profiles to authenticated;

-- Enforce the owner allowlist for profile creation.
create policy "visionary_profiles_insert_admin"
  on public.visionary_profiles
  for insert
  to authenticated
  with check ((select public.is_visionary_admin()));

-- Replace the initial two-profile photo read rule with a rule tied to published profile rows.
drop policy "visionary_photos_public_read" on storage.objects;

-- Allow public photo listing only for image paths attached to a published profile.
create policy "visionary_photos_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'visionary-photos'
    and exists (
      select 1
      from public.visionary_profiles
      where photo_path = name
        and (published or (select public.is_visionary_admin()))
    )
  );

-- Replace upload restrictions tied to the original two profile slugs.
drop policy "visionary_photos_admin_insert" on storage.objects;

-- Allow only allowlisted owners to upload under a valid profile slug.
create policy "visionary_photos_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] ~ '^[a-z0-9][a-z0-9-]{0,62}$'
    and (select public.is_visionary_admin())
  );

-- Replace photo update restrictions tied to the original two profile slugs.
drop policy "visionary_photos_admin_update" on storage.objects;

-- Allow only allowlisted owners to replace photos under a valid profile slug.
create policy "visionary_photos_admin_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] ~ '^[a-z0-9][a-z0-9-]{0,62}$'
    and (select public.is_visionary_admin())
  )
  with check (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] ~ '^[a-z0-9][a-z0-9-]{0,62}$'
    and (select public.is_visionary_admin())
  );

-- Replace photo delete restrictions tied to the original two profile slugs.
drop policy "visionary_photos_admin_delete" on storage.objects;

-- Allow only allowlisted owners to delete photos under a valid profile slug.
create policy "visionary_photos_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] ~ '^[a-z0-9][a-z0-9-]{0,62}$'
    and (select public.is_visionary_admin())
  );
