# HostGator PHP/MySQL runtime contract

This document records the production contract for the static browser client and
the PHP/MySQL runtime on `main`. The client uses same-origin `/api` URLs. JSON
timestamps are UTC ISO-8601 values; the browser formats them in the visitor's
local timezone.

## Authentication

The PHP application uses Google OAuth 2.0 Authorization Code + PKCE:

1. `GET /api/auth/google?callbackUrl=/admin` stores one-time state, a PKCE
   verifier, and a safe relative callback in the PHP session, then redirects to
   Google.
2. Google must be configured with the exact callback
   `APP_URL/api/auth/google/callback`.
3. The callback exchanges the code server-side, reads Google's verified user
   profile, and permits only an active `admins` row or an address in
   `admin_emails`.
4. Successful login regenerates the session ID. The cookie is HTTP-only,
   `SameSite=Lax`, secure on HTTPS, and never enters browser storage.
5. `GET /api/auth/session` returns
   `{ authenticated, user: { email, name } | null, csrfToken }`.
6. Every authenticated state-changing request sends `X-CSRF-Token`. Requests
   with a foreign `Origin` are rejected.

`POST /api/auth/local-test-login` is available only when
`local_test_login=true` and the request originates from loopback. Production
configuration must always set it to `false`.

## Route inventory

| PHP endpoint | Request | Response/behavior | Protection | Storage |
|---|---|---|---|---|
| `GET /api/health` | none | `{ok:true,storageDriver:"mysql"}` | public | database connectivity |
| `GET /api/auth/session` | none | current session and CSRF token | session | PHP session |
| `GET /api/auth/google` | optional safe callback | begins Google OAuth | state + PKCE | PHP session |
| `GET /api/auth/google/callback` | OAuth query | signs in or rejects | state + PKCE + allowlist | `admins`, PHP session |
| `POST /api/auth/logout` | CSRF header | closes session | admin + CSRF | PHP session |
| `GET /api/public/content` | none | runtime content/version | public | `site_documents` |
| `GET /api/public/theme.css` | optional `If-None-Match` | validated theme tokens as CSS; supports `ETag`/`304` revalidation | public, no session | `site_documents` |
| `POST /api/analytics/track` | up to 100 events / 1 MB | records enabled analytics | validation + rate limit | analytics tables |
| `GET /api/analytics/data` | start/end date, max 366 days | events and visitor emails | admin | analytics tables |
| `GET /api/admin/media` | none | media inventory | admin | `media_assets` |
| `POST /api/admin/media` | multipart file and optional title | creates uploaded media | admin + CSRF | `media_assets`, `uploads/` |
| `POST /api/admin/media/youtube` | YouTube URL and title | creates performance | admin + CSRF | content + media metadata |
| `PATCH /api/admin/media/order` | selected video/photo IDs | updates public order | admin + CSRF | content + media metadata |
| `PUT /api/admin/content` | content object, max 8 MB | saves normalized content | admin + CSRF | `site_documents` |
| `PATCH /api/admin/analytics/settings` | enabled boolean | enables/disables tracking | admin + CSRF | `site_documents` |
| `PUT /api/admin/theme` | theme object, max 8 MB | saves theme and history | admin + CSRF | `site_documents` |
| `POST /api/admin/theme/restore` | revision ID | restores revision | admin + CSRF | `site_documents` |
| `POST /api/admin/theme/stock` | empty object | restores stock theme | admin + CSRF | `site_documents`, `settings` |

The machine-readable contract is
[`hostgator/route-map.json`](../hostgator/route-map.json). Release validation
must fail when the static client expects a server feature not represented by
the PHP runtime.

## Storage

| Behavior | Production storage |
|---|---|
| Site content and current theme | `site_documents` JSON document with optimistic version |
| Immutable stock theme | `settings.stock_theme`, seeded once on first installation |
| Theme history | `site_documents`, maximum three unique revisions |
| Media bytes | configured local `uploads/` tree |
| Media metadata, active state, order, and references | `media_assets` |
| Analytics | indexed `analytics_events` rows |
| Visitor/email association | `visitor_emails` |
| Administrator allowlist | active `admins` rows plus private config |

Admin changes are runtime-driven. Content and theme changes appear without a
new static build. Static HTML metadata remains the build-time SEO default until
the next release; secrets, sessions, analytics, uploads, and private records
never enter public JSON.

The static document links `/api/public/theme.css` as a render-blocking
stylesheet in `<head>`. The PHP route reads the saved theme without starting an
authentication session and emits only normalized, allowlisted public tokens.
This makes the stored colors, wallpaper, surfaces, blur, borders, and decorative
colors available before the browser's first paint. A tiny head script selects
the visitor's saved light/dark mode before paint; it reads the current storage
key first and retains the legacy key only for backwards compatibility. The
admin-only border width is intentionally excluded from this public stylesheet.

## Upload hardening

- Allowed files are JPEG, PNG, WebP, AVIF (15 MB default) and MP4 (100 MB
  default).
- PHP `finfo`, extension checks, and magic-byte checks must agree.
- Files receive a random UUID plus normalized filename and remain under the
  configured upload root.
- `uploads/.htaccess` removes executable handlers, rejects script extensions,
  disables indexes/CGI, and sets `nosniff` and a restrictive CSP.
- The compatibility finalize endpoint may return only an already registered
  local asset; it must never register arbitrary external URLs.
- HostGator PHP limits must support the configured application upload limits.

## Database lifecycle

- First installation uses the release's `hostgator-install.sql` to create the
  full schema and seed initial content, the stock theme, and administrator.
- Existing installations import only the release's `hostgator-update.sql`,
  which contains new, versioned, additive migration SQL.
- `schema_migrations` records every applied migration and checksum. An
  already-applied migration must never be changed or rerun.
- Upgrades must not replace saved content, delete analytics, reset appearance,
  or overwrite media inventory.
- A verified database export is required before every production migration.

The complete operator procedure is in [DEPLOYMENTS.md](../DEPLOYMENTS.md).
