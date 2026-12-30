# Progress

The open pull requests say what is being reviewed, and `git log` on `develop` says what is done. Neither is repeated here, because every merge would then conflict with every open pull request.

Add a row only for a task that has no pull request yet, so that nobody else starts it. Remove the row in the pull request of that task, and leave the rows of others alone. Reviews, test results and decisions about one change belong in its pull request.

Unfixed security problems are not listed here, because this repository is public.

## Started, without a pull request

| Task | Owner | Branch | State |
| --- | --- | --- | --- |

## Production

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
