# Music Site

Deployment notes: [DEPLOYMENTS.md](DEPLOYMENTS.md).

HostGator shared-hosting releases use a static Next.js export plus the reviewed
PHP/MySQL compatibility layer. See [deploy/hostgator/README.md](deploy/hostgator/README.md).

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

# Update the Vercel deployment pointer from main.
npm run deploy-vercel
```

The deployment scripts require a clean worktree, refuse divergent or unpushed
branches, push the selected deployment branch, and return you to the branch
where you started.

- `npm run deploy-vercel` updates `codex/deploy-vercel`. Vercel deploys it
  automatically only when that branch is connected to the Vercel project.
- `npm run sync:hostgator`, run from `codex/deploy-hostgator`, prepares a
  reviewed merge from `main` without committing, pushing, or publishing it.

See [DEPLOYMENTS.md](DEPLOYMENTS.md) for provider configuration and the full
release checklist.

### HostGator shared hosting

The production HostGator artifact does not require Node.js. These commands fail
closed on unmapped Node routes/server actions, failed PHP checks, detected
secrets, or Node runtime files in the artifact:

```bash
npm run build:hostgator
npm run test:hostgator
npm run package:hostgator
npm run deploy-hostgator:dry-run
```

A real publication is intentionally separate and requires explicit confirmation:

```bash
export DEPLOY_CONFIRM=hostgator
npm run deploy-hostgator -- --confirm-publish
```

Copy `.env.hostgator.example` to ignored `.env.hostgator` and configure it
before publication. The first publication also requires
`HOSTGATOR_FIRST_DEPLOY_APPROVED=I_UNDERSTAND_THIS_PUBLISHES`. Building,
testing, packaging, and dry-running never publish the site.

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
