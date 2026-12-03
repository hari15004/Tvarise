-- Keep visionary_admins as the authorization gate while allowing the requested email-OTP (AAL1) session.
create or replace function public.is_visionary_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.visionary_admins
    where user_id = auth.uid()
  );
$$;

-- Prevent anonymous callers from using the function with default PUBLIC privileges.
revoke all on function public.is_visionary_admin() from public;

-- Let RLS policies check the allowlist; non-allowlisted and anonymous users receive false.
grant execute on function public.is_visionary_admin() to anon, authenticated;
