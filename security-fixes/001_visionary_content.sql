-- Create a separate allowlist for owner accounts; no existing application table is changed.
create table public.visionary_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Store only public visionary-page content in a dedicated table.
create table public.visionary_profiles (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  name text not null check (length(name) between 1 and 80),
  role text not null default '' check (length(role) <= 80),
  photo_path text check (
    photo_path is null
    or (length(photo_path) <= 256 and photo_path !~ '(^/|(^|/)\.\.(/|$))')
  ),
  bio text not null default '' check (length(bio) <= 2000),
  quote text not null default '' check (length(quote) <= 500),
  skills text[] not null default '{}'
    check (cardinality(skills) <= 20),
  levels smallint[] not null default '{}'
    check (cardinality(levels) <= 20),
  learned text[] not null default '{}'
    check (cardinality(learned) <= 20),
  stats jsonb not null default '[]'::jsonb
    check (jsonb_typeof(stats) = 'array' and jsonb_array_length(stats) <= 10),
  projects text[] not null default '{}'
    check (cardinality(projects) <= 20),
  social_links jsonb not null default '{}'::jsonb
    check (jsonb_typeof(social_links) = 'object'),
  published boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- Add lookup ordering for the small public profile list.
create index visionary_profiles_published_order_idx
  on public.visionary_profiles (sort_order, slug)
  where published;

-- Require an allowlisted user and an MFA-verified (AAL2) session for privileged writes.
create or replace function public.is_visionary_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal' = 'aal2', false)
    and exists (
      select 1
      from public.visionary_admins
      where user_id = auth.uid()
    );
$$;

-- Prevent direct access to the allowlist except for an authenticated user's own membership row.
alter table public.visionary_admins enable row level security;

-- Let an authenticated user check only whether their own account is allowlisted.
create policy "visionary_admins_read_own_membership"
  on public.visionary_admins
  for select
  to authenticated
  using (user_id = (select auth.uid()));

-- Restrict table privileges; RLS policies below control row-level profile access.
revoke all on public.visionary_admins from public, anon, authenticated;
grant select on public.visionary_admins to authenticated;
revoke all on public.visionary_profiles from public, anon, authenticated;
grant select on public.visionary_profiles to anon, authenticated;
grant update (
  name, role, photo_path, bio, quote, skills, levels, learned, stats, projects, social_links, updated_at
)
  on public.visionary_profiles to authenticated;

-- Keep profile rows protected and expose only published records or records to AAL2 admins.
alter table public.visionary_profiles enable row level security;

-- Allow public visitors to read published profiles and allow verified admins to read all profiles.
create policy "visionary_profiles_read_published_or_admin"
  on public.visionary_profiles
  for select
  to anon, authenticated
  using (published or (select public.is_visionary_admin()));

-- Allow only allowlisted, MFA-verified admins to update profile content.
create policy "visionary_profiles_update_admin"
  on public.visionary_profiles
  for update
  to authenticated
  using ((select public.is_visionary_admin()))
  with check ((select public.is_visionary_admin()));

-- Make the AAL2 check callable by RLS policies without granting it broader table access.
revoke all on function public.is_visionary_admin() from public;
grant execute on function public.is_visionary_admin() to anon, authenticated;

-- Seed the two existing public profiles; do not import or alter records in legacy tables.
insert into public.visionary_profiles
  (slug, name, role, bio, quote, skills, levels, learned, stats, projects, social_links, sort_order)
values
  (
    'anand',
    'Anand Mandloi',
    'Role',
    'A creative mind at Tvarise, turning ideas into impact.',
    'Ideas become real when we dare to build them.',
    array['Skill one', 'Skill two', 'Skill three'],
    array[90, 80, 70]::smallint[],
    '{}',
    '[{"n":10,"s":"+","l":"Projects"},{"n":2,"s":"","l":"Years"},{"n":3,"s":"","l":"Skills"}]'::jsonb,
    '{}',
    '{"instagram":"","github":"","x":""}'::jsonb,
    1
  ),
  (
    'hari',
    'Hari Om',
    'Developer',
    'Builds the websites and apps at Tvarise, from first idea to final launch.',
    'Build it fast, polish it until it glows.',
    array['Web development', 'Animation and 3D', 'App building'],
    array[90, 80, 70]::smallint[],
    array['Node.js', 'Next.js', 'React', 'MongoDB', 'Express', 'Tailwind', 'GSAP', 'Three.js'],
    '[{"n":10,"s":"+","l":"Projects"},{"n":2,"s":"","l":"Years"},{"n":3,"s":"","l":"Skills"}]'::jsonb,
    array['roomslider', 'tvarise', 'spreeda'],
    '{"instagram":"","github":"","x":""}'::jsonb,
    2
  );

-- Create a public-read image bucket with strict image types and a 5 MiB upload cap.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'visionary-photos',
  'visionary-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
);

-- Permit visitors to load only profile-photo paths, not unrelated objects in the bucket.
create policy "visionary_photos_public_read"
  on storage.objects
  for select
  to anon, authenticated
  using (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] in ('anand', 'hari')
  );

-- Restrict photo uploads to allowlisted, MFA-verified admins.
create policy "visionary_photos_admin_insert"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] in ('anand', 'hari')
    and (select public.is_visionary_admin())
  );

-- Restrict photo replacement to allowlisted, MFA-verified admins.
create policy "visionary_photos_admin_update"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] in ('anand', 'hari')
    and (select public.is_visionary_admin())
  )
  with check (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] in ('anand', 'hari')
    and (select public.is_visionary_admin())
  );

-- Restrict photo deletion to allowlisted, MFA-verified admins.
create policy "visionary_photos_admin_delete"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'visionary-photos'
    and (storage.foldername(name))[1] in ('anand', 'hari')
    and (select public.is_visionary_admin())
  );
