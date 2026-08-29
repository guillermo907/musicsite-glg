# Guillermo Lopez Guitar

This repository is the canonical source for the HostGator production site. The
browser application is built locally as static HTML, CSS, and JavaScript. The
production backend uses PHP 8.x and MySQL for authentication, editable content,
theme settings, media, and analytics. HostGator does not need Node.js, Docker,
SSH, or a deployment service.

Production releases are manual and deliberately simple: run one local command,
then upload the generated ZIP with cPanel File Manager and import the supplied
SQL with phpMyAdmin. The release command never connects to HostGator.

## Local development

Install Node.js 20.9 or newer and the locked dependencies:

```bash
npm ci
```

The supported project commands are:

```bash
npm run dev       # local frontend development
npm test          # automated tests
npm run lint      # TypeScript, ESLint, and PHP checks
npm run build     # production static build
npm run release   # validate and create the manual HostGator release kit
```

Node.js is a local build and test tool only. Admin changes in production are
stored by PHP/MySQL and appear on the public site without rebuilding the
frontend.

The public document loads the saved theme from `/api/public/theme.css` as a
render-blocking stylesheet. The endpoint is generated from validated MySQL
settings, supports ETag revalidation, and does not create an authentication
session. This prevents the build-time fallback palette from flashing before the
saved production theme appears.

For the optional PHP/MySQL integration suite, use the repository's local test
environment or provide the disposable test database configuration described by
the test command. Never point tests at a production database.

## Create a release

Start from the reviewed `main` branch with dependencies installed, then run:

```bash
npm run release
```

The command runs the full quality gate, builds the static frontend, assembles
the PHP backend, rejects secrets and production Node runtime files, and creates
a timestamped directory at `dist/releases/<UTC timestamp>-<shortsha>/`. The
release directory contains:

- `hostgator-site.zip`
- `hostgator-install.sql` for a new database
- `hostgator-update.sql` containing only versioned, additive upgrade migrations
- `config.local.php.example` without credentials
- `SHA256SUMS`
- `UPLOAD-INSTRUCTIONS.md`

The ZIP has top-level `public_html/`, `private/`, and `release.json` entries so
it can be uploaded to and extracted from the cPanel account home directory.

Treat the generated release directory as immutable. Verify its checksums before
uploading, keep it out of source control, and never add credentials to it.

## Deploy to HostGator

Follow [DEPLOYMENTS.md](DEPLOYMENTS.md) for the complete manual procedure. It
covers cPanel and MySQL setup, first installation, safe upgrades, Google OAuth,
SSL, smoke testing, backup, and rollback.

The three production-owned paths must survive every update:

- `public_html/.well-known/`
- `public_html/uploads/`
- `public_html/api/config.local.php`

Never import `hostgator-install.sql` into an existing site. Use only
`hostgator-update.sql`; it must not replace saved content, analytics,
appearance settings, or media records.

## Runtime and security notes

- Use PHP 8.x with PDO MySQL enabled.
- Keep `api/config.local.php` at permission `600` and never commit or package it.
- Keep `.env*`, private keys, database dumps, and production credentials out of
  `public_html` and release archives.
- Keep the supplied Apache rules. They protect PHP internals and prevent script
  execution inside `uploads/`.
- Google OAuth uses Authorization Code + PKCE and the callback
  `https://guillermolopez-music.com/api/auth/google/callback`.
- Runtime route and storage behavior is documented in
  [docs/hostgator-route-parity.md](docs/hostgator-route-parity.md).
