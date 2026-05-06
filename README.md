# Music Site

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

Editable site content and theme settings live in `data/site-content.json`. The admin panel at `/admin` writes to that same JSON file, so the project stays easy to inspect and configure from the repo without Prisma, Blob storage, or a database.

Default fallback content is in `src/lib/default-content.ts`. Theme normalization and contrast safety live in `src/lib/theme-contrast.ts`.

## Admin

The admin dashboard is available only at `/admin`. There is no public admin button or link on the homepage. Admin access is restricted to emails listed in `ADMIN_EMAILS`, and all content-saving server actions call the server-side admin guard.

## Deploy

Recommended production deploy command:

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
