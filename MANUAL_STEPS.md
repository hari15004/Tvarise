# Manual steps before deployment

1. Set `VITE_WHATSAPP_NUMBER` in the hosting provider's build environment to the business's digits-only phone number, including country code. The contact number is public information and is embedded in the site; do not put credentials in this variable. `.env.example` documents the variable name.
2. In the hosting dashboard, enable HTTPS and configure response security headers: a CSP compatible with the site's scripts/styles and Google Fonts, frame protection, `X-Content-Type-Options`, a restrictive referrer policy, and a restrictive permissions policy. Enable HSTS only after HTTPS is fully working. Test the live pages after applying the policy.
3. Provide the public site domain so canonical URLs and a sitemap can be added. Confirm the site should be indexed before setting its robots policy.
4. Replace placeholder `#` links in the home-page calls to action and social icons with the intended destination URLs.
5. Confirm that `public/rocks.png`, `public/hero.png`, and `public/team/anand.jpg` are not needed before removing them from deployment output.
6. Review repository history locally for credentials because history was not inspected under the no-git-command restriction. If you find an exposed credential, revoke/rotate it with its provider; deleting the file alone is not sufficient.

## Visionary editor setup (development project only)

7. Identify or create a Supabase **development** project first. Do not run these SQL files against production. Confirm `visionary-photos` is not already an existing bucket; migration `001` intentionally stops if that bucket name is taken.
8. In Supabase Auth settings, disable public sign-ups, keep the Email provider enabled, and review email OTP rate limits. To send a code, configure custom SMTP. If using the existing Gmail account, use host `smtp.gmail.com`, port `465`, the full Gmail address as SMTP user/sender, and a Google App Password (requires 2-Step Verification)—never the normal Gmail password. Enter SMTP credentials only in Supabase settings, never in this repository or chat. Gmail may have delivery/volume limits; use a suitable transactional SMTP provider before higher-volume production use.
9. In the Magic Link email template, use `{{ .Token }}` instead of `{{ .ConfirmationURL }}` so Supabase sends a one-time code rather than a sign-in link.
10. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the local/deployment build environment. These are public client settings; never use a service-role/secret key in the site. Keep real local environment files out of source control.
11. The owner has applied `security-fixes/001_visionary_content.sql` and added the owner UID using a private copy of `security-fixes/002_allow_owner_template.sql` in the new development project. Do not run `001` or the owner insert again.
12. Apply `security-fixes/003_email_otp_only.sql` in the development project's SQL editor to allow email-OTP sessions while retaining the owner allowlist and RLS.
13. Sign in at `/admin.html` using the emailed code. Replace placeholder-like seed text before deploying the Supabase configuration publicly.
14. Test owner and non-owner accounts: only the allowlisted owner should be able to update profiles or upload/delete profile photos. Confirm public visitors see published profile data and the profile photos used by the site. Email-only login is less secure than MFA; protect the owner mailbox with a strong password and its own MFA.
15. Before deploying this editor update or saving external project links/using “Add another visionary,” run `security-fixes/004_add_visionaries_and_project_links.sql` once in the development project's SQL editor. Do not rerun migrations `001` or `003`. The new profile form publishes profiles immediately; existing Tvarise project slugs remain supported, and external project links must use HTTPS.
