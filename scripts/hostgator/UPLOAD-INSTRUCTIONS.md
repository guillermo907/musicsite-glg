# HostGator manual upload

This kit never connects to HostGator. Complete these steps in cPanel and
phpMyAdmin. Keep the release directory and `SHA256SUMS` as your local record.

## Before the first installation

1. In cPanel, select PHP 8.x and enable PDO MySQL.
2. Create a MySQL database and user, grant that user all privileges on this
   database, and note HostGator's full prefixed database/user names.
3. In phpMyAdmin, select the new database and import `hostgator-install.sql`.
4. Copy `config.local.php.example` to `config.local.php`, fill in the database,
   application URL, Google OAuth, administrator, and session-secret values.
   Never commit or share the completed file.
5. In Google Cloud Console, add the production HTTPS origin and
   `https://YOUR-DOMAIN/api/auth/google/callback` redirect URI.

## Upload the site

1. Back up the current `public_html` files and database before changing them.
2. In cPanel File Manager, preserve these existing paths when present:
   `.well-known/`, `uploads/`, and `api/config.local.php`.
3. Upload `hostgator-site.zip` to the cPanel account home directory (the parent
   of `public_html`) and extract it there. The ZIP contains top-level
   `public_html/`, `private/`, and `release.json` entries. Extraction merges the
   application into `public_html` and keeps maintenance helpers outside web root.
4. Upload the completed `config.local.php` to `public_html/api/` and set its
   permissions to `600`. Do not place SQL files or backups in `public_html`.
5. Confirm `public_html/uploads/.htaccess` exists; it prevents uploaded files
   from executing as PHP.
6. After HostGator provisions SSL, force HTTPS and confirm the registered
   domain points at this `public_html` directory.

## Update an existing installation

1. Back up `public_html` and export the database through phpMyAdmin.
2. In `schema_migrations`, identify versions that are already applied.
3. From `hostgator-update.sql` (or the individual files under `migrations/`),
   import only migration sections whose version is absent. These migrations do
   not seed or overwrite saved content, settings, media, administrators, or
   analytics.
4. Upload `hostgator-site.zip` to the cPanel account home directory and extract
   it there while preserving `.well-known/`, `uploads/`, and
   `api/config.local.php`.

## Verify and roll back

Open `/`, `/events`, `/admin`, and `/api/health`. Then verify Google sign-in,
content and appearance save/reload, an image upload, a YouTube performance,
public media ordering, analytics recording, and analytics date filtering.

If verification fails, restore the saved `public_html` backup and re-import the
database backup. Do not reverse a database migration by guessing; restore the
known-good database export.
