# Parallel deployments

Two long-lived branches keep both hosting paths available:

- `codex/deploy-vercel`: current Vercel deployment using Vercel Blob.
- `codex/deploy-oracle`: Docker/Caddy deployment using mounted filesystem data.

`main` is the source of truth for application code. The deployment branches are
release pointers synchronized from `main`; provider-specific behavior comes
from environment variables, not branch-only source changes. Never commit
provider secrets.

## Release workflow

Start from an up-to-date `main`, verify the application, then commit and push:

```bash
git switch main
git pull --ff-only origin main

npm run lint
npm test
npm run build

git add .
git commit -m "Describe the update"
git push origin main
```

After `main` is pushed, update both deployment branches:

```bash
npm run deploy-vercel
npm run deploy-oracle
```

Each command fetches the remote state, verifies that the worktree is clean and
`main` is fully pushed, fast-forwards the selected deployment branch, pushes it,
and restores the branch where the command started. It stops instead of creating
an automatic merge if a branch has diverged.

These commands synchronize Git branches. The connected Vercel project may
deploy its branch automatically. The Oracle command does not publish by itself
until the Oracle instance and its deployment connection are configured.

## Vercel environment

When storage-driver changes are shared back to the Vercel branch, set:

```text
STORAGE_DRIVER=vercel-blob
NEXT_PUBLIC_STORAGE_DRIVER=vercel-blob
BLOB_READ_WRITE_TOKEN=...
```

Keep the existing Auth.js/Google and admin email variables. Every domain that
supports admin sign-in needs its corresponding Google OAuth callback URL.

## Oracle environment

Use `.env.oracle.example` and [deploy/oracle/README.md](deploy/oracle/README.md).
The Oracle environment must set both storage-driver variables to `filesystem`.

## Release checklist for both branches

1. Run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` on
   `main`.
2. Verify admin content save/reload and media uploads.
3. Verify analytics writes, reads, and time-spent records.
4. Verify saved video order on the homepage in both languages.
5. Push `main`, then run `npm run deploy-vercel` and
   `npm run deploy-oracle`.
6. Confirm each provider completed its actual deployment after reviewing its
   environment values.
