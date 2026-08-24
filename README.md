# Music Site

Deployment notes: [DEPLOYMENTS.md](DEPLOYMENTS.md). Oracle/Docker instructions:
[deploy/oracle/README.md](deploy/oracle/README.md).

Premium musician website built with Next.js 16, TypeScript, SCSS modules, and Auth.js/NextAuth Google SSO.

## Local Setup

1. Install dependencies:

```bash
npm install
```

2. Copy env values:

```bash
cp .env.example .env
```

3. Fill in `AUTH_SECRET`, Google OAuth credentials, and `ADMIN_EMAILS`.

4. Run locally:

```bash
npm run dev
```

## Content And Theme

Editable site content and theme settings live in `data/site-content.json` for local development. In production on Vercel, set `BLOB_READ_WRITE_TOKEN` so `/admin` saves persist across refreshes, cold starts, and deploys. This keeps the repo simple while using durable storage only where the platform requires it.

Default fallback content is in `src/lib/default-content.ts`. Theme normalization and contrast safety live in `src/lib/theme-contrast.ts`.

## Admin

The admin dashboard is available only at `/admin`. There is no public admin button or link on the homepage. Admin access is restricted to emails listed in `ADMIN_EMAILS`, and all content-saving server actions call the server-side admin guard.

## Deploy

`main` is the source of truth. After testing and pushing a release to `main`,
synchronize both hosting branches with the deployment scripts:

```bash
git switch main
git pull --ff-only origin main

# Make and verify the changes.
npm run lint
npm test
npm run build

git add .
git commit -m "Describe the update"
git push origin main

# Update both deployment branches from main.
npm run deploy-vercel
npm run deploy-oracle
```

The deployment scripts require a clean worktree, refuse divergent or unpushed
branches, push the selected deployment branch, and return you to the branch
where you started.

- `npm run deploy-vercel` updates `codex/deploy-vercel`. Vercel deploys it
  automatically only when that branch is connected to the Vercel project.
- `npm run deploy-oracle` updates `codex/deploy-oracle`. This synchronizes the
  release branch; the Oracle server must also be created and connected before
  it can publish the application.

See [DEPLOYMENTS.md](DEPLOYMENTS.md) for provider configuration and the full
release checklist.

### Manual Vercel deployment

If an immediate CLI deployment is needed instead of the connected branch:

```bash
npx vercel --prod --name music-site
```

Production alias:

```text
https://guillermo-lopez-guitar.vercel.app
```

Configure these environment variables in Vercel before deploying:

- `AUTH_SECRET`
- `NEXTAUTH_URL`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `ADMIN_EMAILS`
- `BLOB_READ_WRITE_TOKEN`
