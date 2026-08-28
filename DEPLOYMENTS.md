# Dual deployment architecture

`main` is the canonical Node.js/Next.js application. Two deployment targets are
maintained deliberately:

- `codex/deploy-vercel` is the Node/Vercel release pointer.
- `codex/deploy-hostgator` is a compatibility branch containing the reviewed
  static-export frontend and PHP/MySQL adapter for shared hosting.

The HostGator branch is not a generated pointer. Never overwrite it from
`main`, and never translate server code with AI during a release.

## Canonical Node/Vercel release

Test and push `main`, then advance the Vercel pointer:

```bash
git switch main
git pull --ff-only origin main
npm run lint
npm test
npm run build
git add .
git commit -m "Describe the update"
git push origin main
npm run deploy-vercel
```

The Vercel environment retains Auth.js/Google credentials, admin allowlists,
and Vercel Blob configuration. Never commit provider secrets.

## Synchronize the HostGator compatibility branch

Start from a clean, fully pushed compatibility branch:

```bash
git switch codex/deploy-hostgator
npm run sync:hostgator
```

The command fetches current branches and prepares a non-fast-forward merge from
`main` without committing or pushing. It stops on conflicts or unmapped Node
server features. Review every incoming change, update the PHP adapter and
`hostgator/route-map.json`, then run:

```bash
npm run test:hostgator
npm run package:hostgator
npm run deploy-hostgator:dry-run
git add .
git commit -m "Sync main into HostGator compatibility target"
git push origin codex/deploy-hostgator
```

## Publish HostGator

Copy `.env.hostgator.example` to ignored `.env.hostgator`. Real publication
requires both confirmation mechanisms and a pushed, clean compatibility branch:

```bash
export DEPLOY_CONFIRM=hostgator
npm run deploy-hostgator -- --confirm-publish
```

The package is written to `dist/hostgator/releases/` with a SHA-256 checksum.
The publisher uploads over SFTP, preserves uploads and production PHP config,
backs up files and MySQL, migrates and seeds idempotently, and calls the HTTPS
health endpoint. A failed health check restores the previous files and data.

See [deploy/hostgator/README.md](deploy/hostgator/README.md) for cPanel setup,
local Apache/PHP/MariaDB simulation, credentials, and rollback limitations.
