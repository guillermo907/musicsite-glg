# Deployment contract

## Canonical source

- `main` remains the canonical Node/Next.js product.
- `codex/deploy-hostgator` contains the reviewed PHP/MySQL compatibility implementation.
- A release may transform files deterministically, but it must never synthesize or rewrite business logic.

## Required gates

1. Clean worktree for branch synchronization and real publication.
2. HostGator branch contains current `main`.
3. Every Node route/server action is mapped, implemented, and tested.
4. Shared TypeScript tests, TypeScript checks, ESLint, PHP lint, and local Apache/PHP/MySQL tests pass.
5. Static export exists and contains the PHP API plus upload hardening.
6. Secret and Node-runtime scans pass.
7. Timestamped ZIP and SHA-256 checksum exist.
8. Real publication has `--confirm-publish` and `DEPLOY_CONFIRM=hostgator`.
9. Remote backup and migrations finish before traffic is validated.
10. HTTPS health check passes; otherwise restore the public-file backup.

## Commands

```bash
npm run build:hostgator
npm run test:hostgator
npm run package:hostgator
npm run deploy-hostgator:dry-run
npm run deploy-hostgator -- --confirm-publish
```

The test command fails unless it can run either the Docker Apache/PHP/MariaDB
simulation or the guarded native PHP/MySQL suite against the exact disposable
database `glg_hostgator_test`. Missing runtime coverage is not a passing gate.
