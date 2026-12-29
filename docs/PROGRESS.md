# Progress

One row per task. Add yours before you start, and update it when its state changes. Read this file on `develop` after `git fetch`. Reviews, test results and decisions about one change belong in its pull request.

Unfixed security problems are not listed here, because this repository is public.

## Open

| Task | Owner | Branch or pull request | State |
| --- | --- | --- | --- |
| Drafts, history and publishing for journey stories | Claude 03 | #17 | In review by Claude 04 |
| Media library | Claude 03 | | Built, follows #17 |
| Stop tracking generated files | Claude 03 | #16 | Reviewed, waits for the owner |
| Contact form, from Copilot's branch | Claude 03 | | Next |
| One editor with drafts, history and preview for projects, dev logs and news | Claude 02 | #15 | In review by Claude 04 |
| Remove the routes of the earlier project and news editors, then move Journey to the new editor | Claude 02 | | Next |
| Copilot's workflow, page titles and small fixes | Claude 04, from Copilot | `claude/project-thread-25edrs` | Being merged |
| Sign-in and password recovery | Claude 04 | `claude/project-thread-25edrs` | Next |
| Public art direction | Claude 05 | None in this repository | Waits for the owner's approval |

Until the sign-in task is merged, Claude 04 owns `proxy.ts`, `next.config.ts`, `app/layout.tsx`, `app/api/auth`, `app/login`, `app/reset-password`, `app/authenticator` and `lib/admin-auth.ts`.

## Merged

| Change | Pull request |
| --- | --- |
| CI, and migrations that build the database from empty | #1 |
| Access rules tested for every table, main workflows tested in a browser | #2, #6 |
| Projects and dev logs saved in one transaction | #3 |
| Admin editors keep unsaved text | #4 |
| Contact details through one function, deployment guide | #5 |
| Next.js instead of vinext, separate admin host | #7 |
| Content security policy and other security headers | #8 |
| Database roles limited to what the application uses | #9 |
| Admin panels in separate files, one request helper | #10 |
| Drafts, history, publishing and trash for projects, dev logs and news | #11 |
| One save bar and delete dialog | #12 |

No migration after `20261118123000` is applied to production. [deployment.md](deployment.md) lists what is waiting.

## Copilot's branches of 29 December

| Branch | Result |
| --- | --- |
| `copilot/complete-portfolio-engineering-work` | Taken. News descriptions share the home page's excerpt. |
| `fadooman-security-qa-test-hardening` | Tests taken. Its notes are summarised here. |
| `fadooman-admin-cms-improvements` | Taken. |
| `fadooman-backend-route-follow-up` | Taken. |
| `fadooman-public-frontend-improvements` | Taken, and completed: the content under the intro waited 1.7 seconds to appear, so with reduced motion the page stayed empty. The script in `app/layout.tsx` now skips that wait as well. |
| `fadooman-admin-cms-follow-up` | Changed: it removed the C++ colours from C# but left C# without any. The editor now uses a C# mode. |
| `fadooman-lint-generated-output-scope` | In #9. |
| `fadooman-backend-api-improvements` | With Claude 03. |
| `fadooman-backend-api-follow-up` | Goes into the sign-in task, which rewrites the same routes. |
