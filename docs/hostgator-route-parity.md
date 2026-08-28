# HostGator PHP/MySQL route parity

This document is the contract between the canonical Next.js application and the static HostGator target. The static client uses same-origin `/api` URLs. All JSON timestamps are UTC ISO-8601 values; the browser remains responsible for formatting them in the administrator's timezone.

## Authentication contract

The PHP target replaces NextAuth's Google provider with a dependency-free OAuth 2.0 Authorization Code + PKCE flow:

1. `GET /api/auth/google?callbackUrl=/admin` stores a one-time state, PKCE verifier, and safe relative callback in the PHP session, then redirects to Google.
2. Google must be configured with the exact callback `APP_URL/api/auth/google/callback`.
3. The callback exchanges the code server-side, reads Google's verified user profile, and permits only an active `admins` row or an address in `admin_emails`.
4. Successful login regenerates the session ID. The cookie is HTTP-only, `SameSite=Lax`, secure on HTTPS, and never enters browser storage.
5. `GET /api/auth/session` returns `{ authenticated, user: { email, name } | null, csrfToken }`.
6. Every authenticated state-changing request sends `X-CSRF-Token`. Requests with a foreign `Origin` are also rejected.

`POST /api/auth/local-test-login` exists only when `local_test_login=true` **and** the request originates from loopback. It cannot enable preview access on a production HostGator request.

## Route inventory

| Current source | PHP endpoint | Request | Response | Protection | MySQL/files | Coverage |
|---|---|---|---|---|---|---|
| `src/app/api/health/route.ts#GET` | `GET /api/health` | none | `{ok:true,storageDriver:"mysql"}` | public | DB connectivity | structural + deployment health |
| `src/app/api/auth/[...nextauth]/route.ts#GET` | `GET /api/auth/session`, `/api/auth/google`, `/api/auth/google/callback` | query for OAuth | session payload or redirect | OAuth state + PKCE + allowlist | `admins`, PHP session | unit + deployment OAuth smoke |
| `src/app/api/auth/[...nextauth]/route.ts#POST` | `POST /api/auth/logout` | header CSRF | `{ok:true,redirectTo}` | admin + CSRF | PHP session | structural + HTTP smoke |
| `src/app/api/analytics/track/route.ts#POST` | `POST /api/analytics/track` | `{events: AnalyticsEvent[]}`, max 100 / 1 MB | `{ok,count,disabled?}` | public, IP-hashed rate limit | `analytics_events`, `visitor_emails`, `rate_limits`, `site_documents` | validation + MySQL integration |
| `src/app/api/analytics/data/route.ts#GET` | `GET /api/analytics/data` (also `/api/admin/analytics`) | `startDate`, `endDate`; maximum 366 days | `{events,visitorEmails,range}` | admin | `analytics_events`, `visitor_emails` | range + auth smoke |
| `src/app/api/admin/media/route.ts#GET` | `GET /api/admin/media` | none | `{media: AdminMediaAsset[]}` | admin | `media_assets` | contract + MySQL integration |
| `src/app/api/admin/media/route.ts#POST` | `POST /api/admin/media` | one multipart `file`, optional `title` | `{media}` with 201 | admin + CSRF | `media_assets`, `site_documents`, `uploads/` | upload hardening + deployment smoke |
| `src/app/api/admin/media/finalize/route.ts#POST` | `POST /api/admin/media/finalize` | `{assetId}` or local `{pathname}` | `{media}` with 201 | admin + CSRF | `media_assets` | local-only finalization contract |
| `saveSiteContentAction` | `PUT /api/admin/content` (`POST` alias) | `{content}` or direct content object, max 8 MB | `{ok,message,content,version}` | admin + CSRF | `site_documents`, `media_assets` usage sync | save/reload integration |
| `setAnalyticsTrackingAction` | `PATCH /api/admin/analytics/settings` | `{enabled:boolean}` | `{ok,enabled,message,content}` | admin + CSRF | `site_documents` | toggle integration |
| `saveSiteThemeAction` | `PUT /api/admin/theme` | `{theme}`, max 8 MB for current embedded wallpapers | `{ok,message,theme,themeHistory,content}` | admin + CSRF | `site_documents` | history integration |
| `restoreThemeRevisionAction` | `POST /api/admin/theme/restore` | `{revisionId}` | `{ok,message,theme,themeHistory}` | admin + CSRF | `site_documents` | restore integration |
| `restoreStockThemeAction` | `POST /api/admin/theme/stock` | `{}` | `{ok,message,theme,themeHistory}` | admin + CSRF | `site_documents`, `settings.stock_theme` | stock restore integration |
| `signOutAction` | `POST /api/auth/logout` | CSRF header | `{ok,redirectTo}` | admin + CSRF | PHP session | auth smoke |

The machine-readable equivalent is [`hostgator/route-map.json`](../hostgator/route-map.json). Deployment parity checks must fail when a new route or `"use server"` export is absent from that file.
The executable HTTP smoke suite is `hostgator/tests/run.sh`; it verifies the
exported public/admin documents, database health, runtime content, analytics
ingestion (including time spent), and unauthenticated admin rejection.

## HostGator-specific endpoints

- `GET /api/public/content` returns `{content,version,updatedAt}`. Public content and theme changes therefore appear without rebuilding the static files.
- `POST /api/admin/media/youtube` accepts `{url,title}`. It validates HTTPS YouTube hosts and their 11-character video identifier, creates a media record, and appends the performance in English and Spanish.
- `PATCH /api/admin/media/order` accepts `{videoIds:string[],photoUrls?:string[]}` and updates public order transactionally. Newly selected uploaded photos get a minimal gallery record; inactive uploads stay only in the media library.

## Storage mapping

| Behavior | Next/Vercel | HostGator |
|---|---|---|
| Site document | `site-content.json` Blob/filesystem | `site_documents` JSON document, optimistic version |
| Stock theme | compiled default | `settings.stock_theme`, seeded once during installation |
| Theme history | site content JSON | same shape inside `site_documents`, maximum three unique revisions |
| Media bytes | Blob or filesystem | configured `uploads/` tree |
| Media metadata | media library JSON | `media_assets`, including active state, order, and references |
| Daily analytics JSON | Blob/filesystem | indexed `analytics_events` rows |
| Visitor-email map | JSON document | `visitor_emails` |
| Admin allowlist | environment | config plus active `admins` rows |

## Upload hardening

- Allowed content is JPEG, PNG, WebP, AVIF (15 MB default) and MP4 (100 MB default).
- PHP `finfo`, extension checks, and magic-byte checks must all agree.
- Files use a random UUID plus a normalized filename and are moved only into the configured root.
- The upload tree's `.htaccess` removes executable handlers, denies script-like extensions, disables indexes/CGI, and adds `nosniff` plus a restrictive CSP.
- Direct external Blob finalization is intentionally replaced with local server upload. The compatibility finalize route can only return an already registered local asset; it never registers arbitrary external URLs.
- HostGator PHP limits (`upload_max_filesize`, `post_max_size`, `max_execution_time`) must be raised to match the configured application limits before 100 MB uploads are expected to work.

## Database lifecycle

- `php hostgator/bin/install.php --content=data/site-content.json` applies checksummed migrations and seeds content, the immutable stock theme, and configured admins without replacing existing rows.
- `php hostgator/bin/migrate.php` refuses to proceed if an already-applied migration file changed.
- `php hostgator/bin/backup-database.php` writes a permission-restricted `.sql.gz` logical backup.
- `php hostgator/bin/restore-database.php --input backup.sql.gz` accepts only backups carrying the project header and restores inside a transaction.

## Static SEO consequence

Runtime content and theme update immediately because the browser reads `/api/public/content`. HTML metadata produced by the static export remains the build-time SEO default until the next deployment. This is the sole intentional static-hosting limitation; secrets, admin state, analytics, uploads, and private records never enter public JSON.
