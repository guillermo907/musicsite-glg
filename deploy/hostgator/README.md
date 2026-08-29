# HostGator release workflow

Production is static HTML/CSS/browser JavaScript plus PHP 8.x and MySQL. Node.js
is a local build and test tool only. There is no SSH/SFTP publisher and no
provider deployment branch to synchronize.

## Create a release

Install the locked dependencies once, then run the single release command:

```bash
npm ci
npm run release
```

The command runs frontend tests, TypeScript, ESLint, PHP lint, route-parity and
artifact/secret checks. It runs the PHP/MySQL integration suite automatically
when Docker or `HOSTGATOR_TEST_DSN` is available; otherwise it reports that the
optional local integration was skipped. It then builds and packages the site.
It never opens a network connection to HostGator or publishes anything.

The timestamped directory under `dist/hostgator/releases/` contains:

- `public_html/` — unpacked production files for inspection
- `private/` — optional offline maintenance helpers; keep outside web root
- `hostgator-site.zip` — upload to and extract from the cPanel account home;
  it contains top-level `public_html/`, `private/`, and `release.json`
- `hostgator-install.sql` — first installation only
- `hostgator-update.sql` and `migrations/` — additive existing-site updates
- `config.local.php.example` — credential-free configuration template
- `SHA256SUMS` — release integrity checks
- `UPLOAD-INSTRUCTIONS.md` — cPanel, phpMyAdmin, verification, and rollback steps

## Local integration coverage

For native PHP/MySQL testing, set `HOSTGATOR_TEST_DSN` to a disposable database
named exactly `glg_hostgator_test`. The safety guard rejects other database
names. Docker Compose can alternatively provide the isolated Apache/PHP/MySQL
simulation. HostGator account-level PHP settings may override the checked-in
`php.ini`; verify upload and post limits in cPanel before testing video uploads.

The local Google OAuth callback is
`http://localhost:8088/api/auth/google/callback`. Production uses
`https://YOUR-DOMAIN/api/auth/google/callback`, not NextAuth's callback path.

## Installation and updates

Follow the generated `UPLOAD-INSTRUCTIONS.md`. On every update, back up both
`public_html` and the database and preserve `.well-known/`, `uploads/`, and
`api/config.local.php`. Never upload SQL files, backups, environment files,
private keys, or the completed PHP configuration into a web-accessible release.
