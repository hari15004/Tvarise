# Tvarise Studio audit

## Scope and stack

This is a multi-page Vite site using vanilla JavaScript, GSAP, Lenis, and Three.js. The original audit covered a static-only site. A separate Supabase-powered visionary CMS draft has since been added, but it is not configured, connected to a project, or deployed; its SQL migrations have not been run. The existing tables `cms_content`, `contact_inquiries`, `members`, and `profile` are not read or modified by this draft.

The audit reviewed the project source, HTML, styles, data modules, public assets, Vite/package configuration, and dependency lockfile. No credentials or API keys were found in the accessible source tree. No `.env` file was present in the visible project file listing, but the original ignore rules did not exclude future `.env` files. Git history was not inspected because the requested no-git-command restriction prevents safely checking it. The dependency audit found one vulnerable development-only transitive dependency (`cross-spawn` 7.0.6); production dependencies had no advisories.

Baseline checks: `npm run build` succeeds, but reports a 652.61 kB minified main JavaScript chunk. No lint, type-check, or test scripts are defined.

## Findings

### 1. Vulnerable development dependency

- **Severity:** High (npm audit labels the advisory Critical; exposure here is limited to development tooling)
- **File/lines:** `package-lock.json:739-741`
- **Status:** Fixed — lockfile updated to `cross-spawn` 7.1.2; `npm audit fix --dry-run` reports zero vulnerabilities.
- **Issue and abuse:** `cross-spawn` 7.0.6 is pulled in by the development-only Vite devtools dependency tree. The published advisory describes command injection on Windows when spawning batch files. A maliciously influenced command passed through affected developer tooling could execute commands in a developer's environment; this dependency is not part of the production dependency set.
- **Fix:** Update the lockfile to a patched `cross-spawn` release and rerun dependency and build checks.

### 2. Storage access can strand the page behind the loader

- **Severity:** Medium
- **File/lines:** `src/loaderfx.js:4,112`
- **Status:** Fixed
- **Issue and abuse:** `sessionStorage` access is unguarded. If browser privacy settings or storage restrictions make it throw, module initialization aborts before the loading overlay is removed. A user can trigger the failure simply by visiting with storage disabled.
- **Fix:** Treat storage as optional; guard reads and writes and allow the loader to finish if storage is unavailable.

### 3. Contact handoff requires a configured destination

- **Severity:** Medium
- **File/lines:** `src/contactfx.js:5,165-177`; `.env.example:1`
- **Status:** Needs my action — code now validates configuration, opens directly from the submit gesture with `noopener,noreferrer`, and shows a fallback status; the site owner must set the public contact number.
- **Issue and abuse:** The source previously contained a literal placeholder. Without a real number configured, the contact action cannot reach the business. The delayed popup was susceptible to browser popup blocking.
- **Fix:** Set the public `VITE_WHATSAPP_NUMBER` build-time variable to the business's digits-only country-code number. This is public contact information, not a secret.

### 4. Production response security headers are not configured in the project

- **Severity:** Medium
- **File/lines:** `vite.config.js:1-15` (no production server/hosting header configuration); all HTML pages
- **Status:** Needs my action — deployment platform is unknown.
- **Issue and abuse:** The workspace provides only static build output and does not configure production response headers. Unless the hosting platform adds them, the site lacks defense-in-depth headers such as a CSP, frame restrictions, `X-Content-Type-Options`, HSTS, and a restrictive referrer/permissions policy. A framing attacker could embed pages, and a future script injection would have fewer browser-side mitigations.
- **Fix:** Configure and verify headers in the production hosting dashboard or a checked-in hosting config once the hosting provider and required external resources are confirmed. HSTS must only be enabled when HTTPS is fully deployed.

### 5. Decorative WebGL initialization can abort the page module

- **Severity:** Medium
- **File/lines:** `src/scene.js:14`; dynamically imported by `src/main.js:20`
- **Status:** Fixed
- **Issue and abuse:** `THREE.WebGLRenderer` could throw when WebGL was unavailable, aborting page-module execution and unrelated behavior. This was a stability/availability issue, not a remote code execution path.
- **Fix:** Renderer initialization is now guarded; the decorative scene is disabled and the main page continues if WebGL creation fails.

### 6. Main JavaScript bundle is oversized

- **Severity:** Medium
- **File/lines:** `src/main.js:17-22`; `vite.config.js:8-14`
- **Status:** Partially fixed — the main entry is now 91.86 kB (33.44 kB gzip), but the separate scene chunk remains 562.30 kB and still triggers Vite's size warning.
- **Issue and abuse:** The initial build emitted a 652.61 kB minified main chunk (174.21 kB gzip). Large JavaScript payloads delay first load on slower devices/connections and consume mobile data.
- **Fix:** The decorative Three.js scene is split into its own asynchronous chunk. Further reducing the scene dependency would require changing the visual implementation or accepting the remaining transfer cost.

### 7. Placeholder links appear as working controls

- **Severity:** Low
- **File/lines:** `index.html:59,85,103,176-179`
- **Status:** Needs my action — real profile URLs and intended CTA destinations were not provided.
- **Issue and abuse:** “View More Services”, “View More Work”, “Know More”, and the footer social icons point to `#`; they do not take visitors to the advertised destination. This is a usability/trust issue, not an exploitable vulnerability. No real social profile URLs are supplied in the source.
- **Fix:** Point these controls to real destinations or to relevant existing sections/pages. The owner must provide profile URLs and confirm the desired “more” destinations.

### 8. Contact form fields lack programmatic labels and suitable constraints

- **Severity:** Low
- **File/lines:** `index.html:143-150`
- **Status:** Fixed
- **Issue and abuse:** The original name, phone, and message fields used placeholders instead of associated labels; the phone was a generic text input, and no maximum lengths were set. Screen-reader users received a less reliable field name, and very long input could produce unwieldy WhatsApp links.
- **Fix:** Add visible or visually hidden labels, use `type="tel"`/appropriate autocomplete, and set reasonable input lengths and message constraints.

### 9. Reduced-motion preference is only partially honored

- **Severity:** Low
- **File/lines:** `src/headfx.js:5`; animation declarations across `src/style.css` and canvas loops in `src/main.js`, `src/scene.js`, and `src/contactfx.js`
- **Status:** Fixed
- **Issue and abuse:** The heading effect previously checked `prefers-reduced-motion`, but most CSS and canvas animations continued. Visitors who request reduced motion received persistent movement and flashing effects.
- **Fix:** A site-wide CSS treatment and JavaScript guards now suppress nonessential animation and the loader under reduced-motion preference.

### 10. Page metadata and crawlability are incomplete

- **Severity:** Low
- **File/lines:** `index.html:4-10`; `service.html:4-10`; `work.html:4-10`; `team.html:4-10`
- **Status:** Needs my action — canonical URLs and sitemap require the production domain.
- **Issue and abuse:** Pages previously had titles but no meta descriptions or social preview metadata, canonical URLs, sitemap, or robots policy. Detail pages initially expose generic titles before client-side scripts run. Search and social crawlers may produce poor or duplicate previews; this does not create an attacker-controlled execution path.
- **Fix:** Page descriptions and social metadata were added. Canonical URLs and sitemap entries require the production domain; ensure robots directives match the intended indexing policy.

### 11. Unused public assets are shipped

- **Severity:** Low
- **File/lines:** `public/rocks.png` (2.2 MB), `public/hero.png`, `public/team/anand.jpg`
- **Status:** Needs my action — owner confirmation is needed before removing files.
- **Issue and abuse:** Vite copies files in `public/` into the deployment output. These three files are not referenced in application code; `public/rocks.png` alone adds 2.2 MB to deploy size. This increases deployment/storage and accidental-download costs rather than enabling an exploit.
- **Fix:** Confirm the assets are not intended for a feature, then remove or relocate unused files from the public output.

### 12. No automated lint, type-check, or test commands are defined

- **Severity:** Low
- **File/lines:** `package.json:6-11`
- **Status:** Skipped — no lint, type-check, or test setup exists; JavaScript syntax checks and the production build were run instead.
- **Issue and abuse:** Only `dev`, `build`, and `preview` scripts are defined. Regressions can pass the current build undetected; no attacker path is directly exposed by the absence of these scripts.
- **Fix:** Add focused automated checks only if the project adopts an appropriate lint/type/test setup; run syntax checks and the production build in the interim.

### 13. Environment files are not ignored

- **Severity:** High
- **File/lines:** `.gitignore:1-20`
- **Status:** Fixed — `.env` and `.env.*` are now ignored, with `.env.example` explicitly allowed.
- **Issue and abuse:** The previous ignore rules did not exclude real environment files. A developer could accidentally include a future `.env` with credentials in a public commit, allowing anyone with repository access to reuse those credentials.
- **Fix:** Ignore `.env` files while keeping the placeholder-only `.env.example` trackable. No real environment file was read or changed.

The severity counts and top-10 list below cover the original static-site audit. The CMS draft has separate deployment prerequisites at the end of this report; no production database was contacted.

## Severity counts

| Severity | Count |
|---|---:|
| Critical | 0 |
| High | 2 |
| Medium | 5 |
| Low | 6 |

## Top 10 by severity and risk

1. **High — Vulnerable development dependency** (`package-lock.json:739-741`): affected Windows developer tooling can be exposed to command injection.
2. **High — Environment files are not ignored** (`.gitignore:1-20`): future credentials could be accidentally committed.
3. **Medium — Missing production security headers** (`vite.config.js:1-15`): no project-level header policy protects static production responses.
4. **Medium — Contact destination needs configuration** (`src/contactfx.js:5,165-177`): without the owner's number, inquiries cannot reach WhatsApp.
5. **Medium — Loader can hang when storage is blocked** (`src/loaderfx.js:4,112`): an ordinary privacy setting could leave the page obscured.
6. **Medium — WebGL initialization could abort page setup** (`src/scene.js:14`): unsupported/resource-limited browsers could lose unrelated functionality.
7. **Medium — Oversized scene chunk** (`src/main.js` dynamic scene import): initial entry improved, but the scene chunk remains 562.30 kB.
8. **Low — Incomplete reduced-motion support** (animation CSS/JS): persistent effects previously ignored user preference.
9. **Low — Missing form labels/constraints** (`index.html:143-150`): accessibility and oversized-input issues.
10. **Low — Broken placeholder navigation/social links** (`index.html:59,85,103,176-179`): advertised controls do not work.

## Out-of-scope checks

The CMS draft adds no custom server endpoints and does not use a service-role key. Its owner authorization, RLS, and storage policies are defined in `security-fixes/001_visionary_content.sql` but have not been applied or tested against a development project. A host-level header review, public-domain/canonical review, and git-history secret scan still require deployment details or git access that were not available under the imposed restrictions.

## CMS draft deployment prerequisites

### 14. Email-only admin authentication has lower assurance than MFA

- **Severity:** Medium
- **File/lines:** `src/admin.js` email-code flow; Supabase Auth email-template and rate-limit settings.
- **Status:** Changed per owner decision — email OTP replaces TOTP MFA; custom SMTP and the OTP template require manual configuration. The owner allowlist and RLS remain required.
- **Issue and abuse:** Anyone who compromises the owner's email account can request a code and access profile editing. Repeated OTP requests can also cause email spam if provider limits are weak.
- **Fix:** Use the email OTP template, keep public sign-ups disabled, configure email OTP rate limits, and protect the owner mailbox with a strong password and its own MFA. This is intentionally less secure than requiring authenticator MFA.

### 15. Owner allowlisting and profile seed content require development setup

- **Severity:** Low
- **File/lines:** `security-fixes/001_visionary_content.sql`; `security-fixes/002_allow_owner_template.sql`
- **Status:** Needs my action — apply the reviewed migration only to a development project, then add the trusted owner's Auth UUID using the non-executable template.
- **Issue and abuse:** Until the schema and allowlist are configured, the admin panel cannot save profiles. The migration seeds the same profile text currently present in local source, including placeholder-like text such as “Role” and “Skill one”; deploying without editing it may publish inaccurate content.
- **Fix:** Confirm a development project, verify the `visionary-photos` bucket does not already exist (the migration intentionally fails on a name conflict), apply the migration, allowlist one owner, and replace seed text with approved content before publishing. No legacy table needs to be deleted or changed.

### 16. An existing photo bucket could expose unrelated objects

- **Severity:** Medium
- **File/lines:** `security-fixes/001_visionary_content.sql` (bucket creation and storage read policy)
- **Status:** Fixed — migration now fails on a bucket-name conflict and public reads are limited to the two profile-photo prefixes.
- **Issue and abuse:** Ignoring a bucket creation conflict while granting anonymous access to every object in that bucket could expose unrelated files if the bucket name already existed.
- **Fix:** Fail closed on bucket-name conflicts and constrain public reads and owner writes to the intended visionary profile paths. Do not reuse a pre-existing bucket for this CMS.

### 17. Email OTP requires an RLS policy update

- **Severity:** Medium
- **File/lines:** `security-fixes/001_visionary_content.sql`; `security-fixes/003_email_otp_only.sql`
- **Status:** Needs my action — apply migration `003` in the development project.
- **Issue and abuse:** The initial migration requires an AAL2 session. Email OTP produces an AAL1 session, so profile writes will be denied until the explicit follow-up migration changes the helper to rely on the owner allowlist.
- **Fix:** Run the reviewed `003_email_otp_only.sql` migration once. RLS and the owner UID allowlist remain enforced; only the MFA assurance-level requirement is removed.
