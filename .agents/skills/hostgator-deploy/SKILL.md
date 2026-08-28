---
name: hostgator-deploy
description: Build, validate, package, synchronize, publish, health-check, and roll back the Guillermo Lopez Guitar PHP/MySQL release for HostGator shared hosting. Use when Codex needs to prepare or deploy the `codex/deploy-hostgator` target, check Node-to-PHP route parity, create a static public_html artifact, run the local Apache/PHP/MySQL simulation, or diagnose a HostGator release failure.
---

# HostGator Deploy

Keep `main` as the canonical Node/Next.js application. Treat the PHP implementation and route map as reviewed source code, never as AI-generated output produced during a release.

## Run the workflow

1. Read [references/deployment-contract.md](references/deployment-contract.md).
2. Inspect `git status`, the current branch, and `hostgator/route-map.json`.
3. Stop if the worktree is dirty before branch synchronization or publication. Never discard user changes.
4. Synchronize only approved, committed changes by running `npm run sync:hostgator` from `codex/deploy-hostgator`. This prepares a reviewed, uncommitted merge from `main`; it never pushes or publishes.
5. Run `python3 .agents/skills/hostgator-deploy/scripts/deploy.py test`.
6. Run `python3 .agents/skills/hostgator-deploy/scripts/deploy.py package`.
7. Run `python3 .agents/skills/hostgator-deploy/scripts/deploy.py dry-run` and inspect the reported ZIP and checksum.
8. Publish only after explicit user authorization with `python3 .agents/skills/hostgator-deploy/scripts/deploy.py publish`. Never infer authorization from a request to build, test, package, or inspect.

## Enforce parity

Require every current `src/app/api/**/route.*`, `src/app/**/actions.*`, and file containing `"use server"` to have an `implemented` entry in `hostgator/route-map.json`, a PHP endpoint, and tests. Let `scripts/hostgator/check-route-parity.mjs` fail closed when a Node server feature is new, stale, or unmapped. Fix the PHP implementation and route map deliberately; do not bypass the check.

## Protect releases

- Keep credentials only in ignored `.env.hostgator` or the shell environment.
- Require `--confirm-publish` plus `DEPLOY_CONFIRM=hostgator` for every real deployment and `HOSTGATOR_FIRST_DEPLOY_APPROVED=I_UNDERSTAND_THIS_PUBLISHES` for the first one.
- Package only `dist/hostgator/stage`; reject Node runtime files and likely secrets.
- Store uploads and local PHP configuration outside replacement paths when configuring the server.
- Back up the current remote release before migrations or file replacement.
- Run the configured HTTPS health endpoint after publishing. Restore the previous public files automatically if it fails.
- Do not delete deployment branches, production files, backups, or databases without separate, explicit authorization.

## Report

Report the commit, route-parity count, tests actually run, skipped checks, artifact path, checksum, and health result. Do not claim PHP integration coverage when Docker/PHP was unavailable.
