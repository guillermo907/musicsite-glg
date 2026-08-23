# Parallel deployments

Two long-lived branches keep both hosting paths available:

- `codex/deploy-vercel`: current Vercel deployment using Vercel Blob.
- `codex/deploy-oracle`: Docker/Caddy deployment using mounted filesystem data.

Product changes should be developed and tested once, then merged or
cherry-picked into both branches. Deployment-specific commits should stay on
their respective branch. Never commit provider secrets.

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

1. Run `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build`.
2. Verify admin content save/reload and media uploads.
3. Verify analytics writes, reads, and time-spent records.
4. Verify saved video order on the homepage in both languages.
5. Deploy only after reviewing the target provider's environment values.
