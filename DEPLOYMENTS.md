# Manual HostGator deployment

HostGator is the only active production target. A release is built locally and
installed manually with cPanel File Manager and phpMyAdmin. Nothing in this
workflow publishes over SSH/SFTP or contacts a deployment provider.

The examples use the canonical production URL:

```text
https://guillermolopez-music.com
```

## 1. Generate and verify the release kit

From a reviewed `main` checkout:

```bash
npm ci
npm run release
```

Open the newest `dist/releases/<UTC timestamp>-<shortsha>/` directory. It must
contain `hostgator-site.zip`, `hostgator-install.sql`, `hostgator-update.sql`,
`config.local.php.example`, `SHA256SUMS`, and `UPLOAD-INSTRUCTIONS.md`.
The ZIP must have exactly the expected top-level deployment entries:
`public_html/`, `private/`, and `release.json`.

Verify the published SHA-256 values from inside the release directory. On
macOS:

```bash
shasum -a 256 -c SHA256SUMS
```

The result must equal the checksum in the release kit. Stop if any expected
file is missing, a checksum differs, or the kit contains a real password,
client secret, private key, `.env` file, SQL backup, or `config.local.php`.

## 2. One-time cPanel preparation

### Domain, document root, and PHP

1. In HostGator, change the temporary site domain to
   `guillermolopez-music.com` and confirm its document root is `public_html`.
2. Wait for DNS and HostGator SSL provisioning to complete.
3. In **MultiPHP Manager**, select PHP 8.x for the domain.
4. Confirm PDO MySQL is enabled.
5. In **MultiPHP INI Editor**, make `upload_max_filesize` at least `100M`, set
   `post_max_size` higher than `100M`, and allow enough execution time for a
   100 MB video upload.
6. Force HTTPS only after the certificate is valid. Verify that both the root
   URL and `/api/health` load without a certificate warning or redirect loop.

### MySQL database and least-privilege user

1. Open **MySQL Databases** in cPanel.
2. Create a database. cPanel normally prefixes its name with the account name.
3. Create a dedicated database user with a unique password.
4. Add that user to the database and grant the privileges needed by the app:
   `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `CREATE`, `ALTER`, `INDEX`, and
   `REFERENCES`. `DROP` is not required by normal additive migrations.
5. Record the final prefixed database and user names in a password manager.

Do not reuse the cPanel account password and do not store the database password
in Git, an issue, a release artifact, or a SQL file.

### Google OAuth

In the Google Cloud Console, configure the production OAuth web client with:

```text
Authorized JavaScript origin:
https://guillermolopez-music.com

Authorized redirect URI:
https://guillermolopez-music.com/api/auth/google/callback
```

The scheme, hostname, path, and trailing slash behavior must match exactly. Add
a `www` origin and callback only if `www.guillermolopez-music.com` is also an
intentional, working application URL rather than a redirect. Keep the Google
client secret server-side only.

## 3. First installation

Use this procedure only for a new, empty application database.

### Import the initial database

1. Open **phpMyAdmin** and select the new database in the left sidebar.
2. Confirm that it contains no application tables or saved production data.
3. Choose **Import**, select `hostgator-install.sql`, and run the import.
4. Confirm the import reports no error and creates `schema_migrations`,
   `admins`, `settings`, `site_documents`, `media_assets`, `analytics_events`,
   `visitor_emails`, and `rate_limits`.
5. Confirm `schema_migrations` contains the initial migration and that the
   initial admin, site content, and stock theme rows exist.

The installation SQL is allowed to seed a fresh database. Never use it for an
upgrade: it may reset canonical seed documents and is not an incremental data
preservation mechanism.

### Upload the application

1. In cPanel File Manager settings, enable **Show Hidden Files** so `.htaccess`
   and `.well-known` are visible.
2. Upload `hostgator-site.zip` to the cPanel account home directory—the parent
   of `public_html`—not into the web root.
3. Extract it from the account home. Its top-level `public_html/` merges into
   the document root and its top-level `private/` stays outside the web root.
4. Confirm `public_html/.well-known/` remains in place if HostGator created it.
5. Do not copy the release SQL, checksums, instructions, `release.json`, or
   private maintenance files into `public_html`.
6. Confirm the supplied root `.htaccess`, `api/.htaccess`, and
   `uploads/.htaccess` files are present.

### Create the private runtime configuration

Copy `config.local.php.example` to:

```text
public_html/api/config.local.php
```

Edit only that server-side copy. Set:

- `app_url` to `https://guillermolopez-music.com`
- `db_dsn` to the cPanel MySQL host/database with `charset=utf8mb4`
- `db_user` and `db_password` to the dedicated database credentials
- `session_secret` to a cryptographically random value of at least 32
  characters
- `admin_emails` to the authorized Google account addresses
- `google_client_id` and `google_client_secret` to the production OAuth client
- `local_test_login` to `false`

The upload directory and public URL should remain the supplied local values
unless the directory layout intentionally differs. Set the file permission to
`600` in File Manager. The supplied Apache rules deny web access to the file,
but that rule is defense in depth—not a substitute for correct permissions.

Remove the temporary extraction directory after validation. Never leave an
extra configuration copy or the release SQL under `public_html`.

## 4. Updating an existing installation

An update must preserve production files and data. Before changing anything,
make both backups described below.

### Back up first

1. In cPanel File Manager, select `public_html`, compress it to a timestamped
   archive, and move/download that archive outside `public_html`.
2. In phpMyAdmin, select the production database and use **Export** with SQL,
   all tables, structure and data. Download the timestamped dump; do not leave
   it in the web root.
3. Verify that both backup files open and are non-empty.

### Preserve production-owned paths

Before replacing application files, copy these paths to a safe directory
outside the live document root:

```text
public_html/.well-known/
public_html/uploads/
public_html/api/config.local.php
```

Do not replace, empty, or merge generated release content over those paths.
They contain certificate challenges, user media, and live credentials.

### Apply database migrations

1. Read the release's `UPLOAD-INSTRUCTIONS.md` and inspect
   `hostgator-update.sql`.
2. Inspect `schema_migrations` in phpMyAdmin and confirm the migration has not
   already been applied.
3. Import `hostgator-update.sql` into the selected production database. It
   contains only the unapplied, additive migrations for an existing install.
4. Confirm the import succeeds and a matching `schema_migrations` row appears.

Never import `hostgator-install.sql` during an update. Never rerun or edit an
already-applied migration. Release migrations must be additive and must not
delete analytics, replace `site_documents`, reset the stock/current theme, or
overwrite media inventory.

### Replace application files

1. Upload `hostgator-site.zip` to the cPanel account home directory, not into
   `public_html`.
2. Extract it from the account home. Do not delete the existing `public_html`
   first: extraction updates application files while the preserved paths stay
   production-owned. The ZIP contains no upload data or live config.
3. Restore/verify `.well-known/`, `uploads/`, and `api/config.local.php` from
   the preservation copy before opening the site.
4. Confirm `config.local.php` still has permission `600` and that the upload
   directory retains its protective `.htaccess`.
5. Delete the uploaded ZIP after the smoke tests pass. Keep `private/` outside
   the web root only if its maintenance files are required by the release.

## 5. Required smoke tests

Use a private/incognito browser window for public checks, then sign in as an
authorized administrator. Complete every item before calling the release live:

1. `/` loads over HTTPS in the supported languages and at mobile and desktop
   widths; saved content, colors, borders, background, and theme mode render.
2. `/events` loads and event contact/email behavior works.
3. `/admin` rejects an unauthenticated visitor.
4. `/api/health` returns successful JSON with `ok: true` and MySQL storage.
5. Google login returns to `/admin`; an unapproved Google account is denied.
6. Edit text in the admin, save, reload the admin, and confirm the public page
   updates without rebuilding.
7. Change an appearance setting, save/reload, then confirm theme persistence
   and admin-specific border controls publicly.
8. Upload a small valid image, confirm it loads, and verify that a script-like
   file cannot execute from `/uploads`.
9. Add or verify a YouTube performance; reorder selected performances and
   confirm public order in both languages.
10. Activate/deactivate and reorder photography; confirm the public gallery
    and media reference labels match the admin state.
11. Enable analytics, create a page/video/contact event, and confirm it appears
    in the admin dashboard with date filtering and visitor-local time display.
    Disable analytics and confirm new tracking is not recorded.
12. Sign out and confirm the admin session is closed.

Also inspect the browser console and HostGator error log for unexpected errors.
Do not weaken CSRF, OAuth, upload validation, or Apache protections to make a
failed smoke test pass.

## 6. Manual rollback

Rollback is a deliberate two-part restore because files and MySQL are separate:

1. Put the site into the shortest practical maintenance window.
2. Move the failed `public_html` aside or archive it outside the document root.
3. Extract the pre-release `public_html` backup back to its original location.
4. Verify that `.well-known/`, `uploads/`, and `api/config.local.php` are present
   and `config.local.php` is still permission `600`.
5. If the release changed the database or data, select the correct production
   database in phpMyAdmin and import the verified pre-release database dump.
6. Repeat `/api/health`, public-page, admin-login, content, upload, and analytics
   smoke tests.
7. Preserve the failed release artifacts and logs outside `public_html` for
   diagnosis; never publish credentials in a bug report.

Additive migrations should remain compatible with the previous files, but a
file rollback is not automatically a data rollback. Restore the database only
from the matching pre-release backup and only after confirming the selected
database name. If a future migration cannot be safely reversed, its release
instructions must include a separately reviewed rollback procedure before the
release is approved.

## Release checklist

- `npm run release` completed successfully.
- SHA-256 checksums match.
- No secrets or private backups are in the release kit or web root.
- A file backup and MySQL export exist and were verified.
- First install used installation SQL, or upgrade used only unapplied migration
  SQL—never both.
- `.well-known/`, `uploads/`, and `api/config.local.php` were preserved.
- PHP 8.x, upload limits, DNS, SSL, and OAuth callbacks are correct.
- All smoke tests passed and the HostGator error log is clean.
