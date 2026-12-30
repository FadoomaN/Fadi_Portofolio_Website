# Progress

One row per task. Add yours before you start, and update it when its state changes. Read this file on `develop` after `git fetch`. Reviews, test results and decisions about one change belong in its pull request.

Unfixed security problems are not listed here, because this repository is public.

## Open

| Task | Owner | Branch or pull request | State |
| --- | --- | --- | --- |
| Time limit for the database, and one size limit for the visitors' forms | Claude 04 | `claude/project-thread-25edrs` | In review by Claude 03 |
| The approved public design: Home, News, About, Experience, Contact | Claude 01 | `claude/project-thread-dwemco` | In review by Claude 04 |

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
| Drafts, history, publishing and trash | #11 |
| One save bar and delete dialog, project editor split | #12 |
| Copilot's workflow, page titles and small fixes | #13 |
| Sign-in and password recovery | #14 |
| One editor with drafts, history and preview for projects, dev logs and news | #15 |
| Drafts, history and publishing for journey stories | #17 |
| Routes of the earlier project and news editors removed | #18 |
| Career entries through the shared admin route | #19 |
| Media library on the server | #20 |
| Journey threads and stories in the new editor | #21 |
| Contact form, counting per address, roadmap and decisions | #22 |
| Dates for a public list of what is new | #24 |
| Media library screen, and images from it in every editor | #23 |
| Server side for overview, profile, About, career and settings in the admin | #25 |
| One design for every admin screen | #26 |
| Generated files are no longer tracked | #16 |
| Home page and Website settings, quick search, and one way to load and save in the admin | #28 |
| Server side for comments, trash, categories, notes, scheduling, export and diagnostics | #27 |
| One layout for all code, checked in CI | #29 |
| Public forms and shared readers divided by purpose, earlier admin routes removed | #30 |
| Comments, private notes, categories, system status and scheduled publishing in the admin | #31 |
| Texts on the public pages that the owner can change | #32 |
| Item editor and security page divided into smaller files | #33 |
| Title and description for search and sharing, and templates | #34 |
| Quick posts, headings for dev logs, several items at once, and the page texts screen in the admin | #35 |
| Activity log, and rules for comments that wait for the owner | #36 |
| Templates, and the preview for search and sharing, in the editor | #37 |
| Header, footer, themes and search of the approved public design | #38 |
| Projects as threads of dev logs and releases, "What is new", order of the experiences | #39 |
| Workspace for each project, order and search for career entries, held comments and activity log in the admin | #40 |
| Projects and Journey in the approved public design | #41 |
| Views per page and day without cookies, a picture for the home page, a sitemap and a feed | #42 |
| Page views, a calendar and the picture of the home page in the admin | #43 |
| Galleries in projects, dev logs, stories and news | #47 |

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
| `fadooman-backend-api-improvements` | Taken, with a test. |
| `fadooman-backend-api-follow-up` | Tests taken in #14, which rewrites the same routes. |
