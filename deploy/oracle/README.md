# Oracle deployment

This branch runs the same Next.js application as Vercel, but persists mutable
data on Docker volumes instead of Vercel Blob. It is designed for an Oracle
Linux VM (including ARM64 Ampere instances) with Docker Compose and Caddy.

## 1. Prepare the VM and DNS

1. Create a compute instance and attach a reserved public IP.
2. Point the site's DNS `A` record to that IP.
3. Allow inbound TCP 80 and 443 in both the Oracle VCN/security rules and the
   host firewall. Keep SSH restricted to trusted addresses where possible.
4. Install Docker Engine and the Docker Compose plugin.
5. Clone this repository and check out `codex/deploy-oracle`.

## 2. Configure secrets

```sh
cp .env.oracle.example .env.oracle
chmod 600 .env.oracle
```

Fill in the domain, Auth.js secrets, Google OAuth credentials, and admin email.
Never commit `.env.oracle`. In Google Cloud Console, add this exact authorized
redirect URI:

```text
https://YOUR_DOMAIN/api/auth/callback/google
```

`NEXTAUTH_URL` must use that same origin. Oracle must keep
`STORAGE_DRIVER=filesystem`; this prevents production requests from touching
Vercel Blob even if a Blob token exists in the shell.

## 3. Start and verify

```sh
docker compose --env-file .env.oracle -f compose.oracle.yml up -d --build
docker compose --env-file .env.oracle -f compose.oracle.yml ps
curl -fsS https://YOUR_DOMAIN/api/health
```

The health response must report `"storageDriver":"filesystem"`. Then verify:

- public pages and media render;
- Google admin login returns to `/admin`;
- content changes survive `docker compose ... restart app`;
- an uploaded image/video survives the same restart;
- analytics records appear after a page visit and flush.

## 4. Migrate existing Vercel data without deleting it

On a trusted machine with the Vercel Blob token:

```sh
BLOB_READ_WRITE_TOKEN='...' npm run export:vercel -- /tmp/glg-oracle-export
```

The exporter creates a new directory, downloads content, analytics, media
metadata, and uploaded assets, then rewrites known Blob media URLs to local
`/uploads/...` paths. It never modifies or deletes the Vercel source.

Copy that directory to the VM. Before importing, stop the app and take a backup.
Then copy the export into the mounted volumes:

```sh
docker compose --env-file .env.oracle -f compose.oracle.yml stop app
docker compose --env-file .env.oracle -f compose.oracle.yml run --rm --user root \
  --volume /absolute/path/glg-oracle-export:/import:ro app \
  sh -c 'cp -a /import/data/. /data/ && cp -a /import/uploads/. /app/public/uploads/ && chown -R 1001:1001 /data /app/public/uploads'
docker compose --env-file .env.oracle -f compose.oracle.yml up -d app
```

Use an empty/new Oracle volume for the first migration. If the Oracle site has
already accepted writes, reconcile the copies before importing rather than
overwriting newer data.

## Backups and restore

The application state is entirely in the `oracle_data` and `oracle_uploads`
volumes. Keep automated off-instance backups; a VM boot disk alone is not a
backup. At minimum, create an archive while app writes are stopped:

```sh
docker compose --env-file .env.oracle -f compose.oracle.yml stop app
docker run --rm -v guillermo-lopez-guitar_oracle_data:/data:ro \
  -v guillermo-lopez-guitar_oracle_uploads:/uploads:ro \
  -v /var/backups/glg:/backup alpine \
  tar -czf /backup/glg-$(date +%F-%H%M).tgz /data /uploads
docker compose --env-file .env.oracle -f compose.oracle.yml start app
```

Copy encrypted backups off-instance (for example with restic/rclone) and test
restores periodically into new volumes. Do not restore over live volumes.

## Updating

```sh
git pull --ff-only
docker compose --env-file .env.oracle -f compose.oracle.yml up -d --build
```

Rebuilding replaces only the application image. Named volumes retain content,
analytics, uploads, Caddy certificates, and media metadata.
