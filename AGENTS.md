# Repository Agent Guide

## Purpose

This repository is the shared source of truth for fadialhazim.com and admin.fadialhazim.com.
Protect existing content, data, access controls, and the work of all collaborating agents.

## Synchronize before work

1. Run `git fetch --prune --tags`.
2. Inspect `git status`, `develop`, recent commits, open pull requests, and active task branches.
3. Read `.github/copilot-instructions.md`, this file, and the canonical project documents in `docs/`.
4. Do not assume another agent's in-progress branch is abandoned.
5. Choose only an available, independent task. If ownership is uncertain, stop and coordinate.
6. Create a dedicated task branch from `origin/develop`.

## Permanent workflow

- `master` is production. Never merge or push to `master` without explicit owner approval.
- `develop` is shared integration.
- Use isolated task branches for implementation.
- Keep changes focused and preserve unrelated local work.
- Add or update relevant tests with every behavior or database change.
- Run the smallest relevant checks, then the full applicable suite before completion.
- Make meaningful commits and push task branches for remote visibility.
- Open a pull request to `develop`.
- Update your row in `docs/PROGRESS.md`.
- Never force-push shared branches.
- Never commit secrets, `.env.local`, generated build output, or unrelated local changes.
- Do not apply production migrations or alter production infrastructure without approval.
- Do not merge to `develop` or make final public design decisions without qualified independent review.

## Quality gates

- `npm run typecheck`
- `npm run lint`
- `npm run format`, which lays out the code (CI runs `format:check`)
- `npm test`
- `npm run test:db` when migrations or database behavior change
- `npm run test:e2e` when routes or user workflows change
- `npm run build`

Record test results and decisions in the pull request. Keep only the task, owner, branch and state in `docs/PROGRESS.md`.

## Readable code

The owner wants code that reads as if a careful person wrote it.

- One file has one purpose, and its name says which. Split a file when it does two things, not because it is long.
- A route reads the request, calls a module in `lib/server/` and answers. The rules live in the module.
- Name things after what they mean to the owner or the visitor. A reader should not need a comment to follow the steps.
- Write one step per line. Do not pack several statements, conditions or nested calls into one.
- Comment on why, not on what. Leave out comments that repeat the code.
- Reuse what exists, such as `adminRoute`, `readPublicForm` and `readImageInput`, before writing another version.
- When you work on an older, dense file, make it readable in the same pull request, with tests that show it behaves as before.

## Architecture

- Next.js App Router, React, and TypeScript under `app/`. Public pages are in `app/(site)/`, the parts they share in `app/components/` and `app/shell/`.
- Shared logic under `lib/`
- Supabase Auth, PostgreSQL, RLS, and storage under `supabase/`
- Public host: `fadialhazim.com`
- Admin host: `admin.fadialhazim.com`
- Route-specific components stay beside their routes.
- Shared project data and validation belong in `lib/projects.ts`.
- Database changes require ordered migrations and database tests.

## Product and security

Preserve existing content and behavior. Do not invent personal facts.
The owner approved the public design on 30 December 2026. Follow it, and do not replace it with another direction.
Technical, security, database, and administration work may continue independently.
Follow the OWASP practices documented in the repository and preserve MFA, RLS, same-origin checks, and least-privilege access.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
