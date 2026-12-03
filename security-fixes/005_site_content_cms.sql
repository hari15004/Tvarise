create table if not exists public.site_content (
  section_key text primary key
    check (section_key ~ '^(hero|services|work|about|team|contact|footer)$'),
  eyebrow text not null default '' check (length(eyebrow) <= 100),
  title text not null default '' check (length(title) <= 300),
  description text not null default '' check (length(description) <= 4000),
  cta_text text not null default '' check (length(cta_text) <= 100),
  cta_url text not null default '' check (length(cta_url) <= 2048),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30),
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

revoke all on public.site_content from public, anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert (section_key, eyebrow, title, description, cta_text, cta_url, items, updated_at)
  on public.site_content to authenticated;
grant update (eyebrow, title, description, cta_text, cta_url, items, updated_at)
  on public.site_content to authenticated;

create policy "site_content_public_read"
  on public.site_content
  for select
  to anon, authenticated
  using (true);

create policy "site_content_insert_admin"
  on public.site_content
  for insert
  to authenticated
  with check ((select public.is_visionary_admin()));

create policy "site_content_update_admin"
  on public.site_content
  for update
  to authenticated
  using ((select public.is_visionary_admin()))
  with check ((select public.is_visionary_admin()));
