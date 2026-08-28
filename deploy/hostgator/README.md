# HostGator shared-hosting deployment

The release contains static HTML/CSS/JavaScript in `public_html/` and PHP API
code in `public_html/api/`. MySQL migrations and command-line tools remain in
the private release directory. Node.js is needed only on the development
machine that builds the static frontend.

## Local requirements

- Node.js 20.9 or newer and the checked-in npm lockfile
- PHP 8.x or Docker for PHP linting
- Docker with Compose for the Apache/PHP/MariaDB integration simulation, or
  a dedicated disposable MySQL database supplied through `HOSTGATOR_TEST_DSN`
  for the native PHP/MySQL integration suite
- `zip`, `ssh`, `sftp`, and `curl` for real releases

Copy `.env.hostgator.example` to `.env.hostgator`. The local Docker defaults are
not production credentials.

## Validate and package

```bash
npm ci
npm run test:hostgator
npm run package:hostgator
npm run deploy-hostgator:dry-run
```

The test command runs shared tests, TypeScript, ESLint, PHP lint, route parity,
and integration coverage. Docker runs the full Apache/PHP/MariaDB simulation.
When Docker is unavailable, configure the exact disposable database name
`glg_hostgator_test` in `HOSTGATOR_TEST_DSN`; the safety guard refuses every
other database name. The command fails when neither integration path is usable.

The build uses an isolated temporary copy with `output: "export"`. It removes
Node API routes, server actions, Auth.js, and the proxy only from that temporary
copy. It then places the PHP backend and `.htaccess` protections in the staged
artifact. `scripts/hostgator/validate-artifact.mjs` rejects likely secrets and
Node production-runtime files before ZIP creation.

## cPanel preparation

1. Create a MySQL database and least-privilege database user.
2. Enable PHP 8.x with PDO MySQL.
3. Create private release/configuration directories outside `public_html`.
4. Configure `.env.hostgator` with absolute remote paths and the HTTPS health URL.
5. Install the public SSH key in cPanel and verify batch-mode SSH/SFTP access.
6. Keep the production PHP configuration outside every replaced release path.
7. Point the domain at `public_html` and enable TLS before the first publication.

HostGator account-level PHP limits can override repository `php.ini` values.
Confirm in cPanel that `upload_max_filesize` is at least 100 MB and
`post_max_size` is greater than 100 MB before testing video uploads.

## Publish

Push the reviewed `codex/deploy-hostgator` commit, then set the one-time consent
value shown in `.env.hostgator.example` and run:

```bash
export DEPLOY_CONFIRM=hostgator
npm run deploy-hostgator -- --confirm-publish
```

Before the first release, create `public_html/api/config.local.php` from the
example and keep it there; deployment preserves that file and the complete
`public_html/uploads` directory. The script requires both the literal command
flag and `DEPLOY_CONFIRM=hostgator`. It reruns the complete quality gate before
creating the publication archive, then uploads it over SFTP, makes a remote public-file
backup, backs up the database, applies migrations, idempotently seeds missing
site content from the packaged canonical defaults,
replaces the site, and calls the HTTPS health endpoint. Publication requires
the literal flag every time.

## Rollback

If the health endpoint fails, public files are restored automatically from the
pre-release archive. Database migrations must be additive/backward-compatible.
When a migration changes data destructively, stop and create a separately
reviewed restore procedure before publishing; automatic file rollback cannot
make an unsafe schema backward-compatible.

Never place SQL dumps, production configuration, private keys, `.env` files, or
database credentials in `public_html` or a release ZIP.
