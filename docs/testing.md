# Testing

| Command | What it checks | Needs |
| --- | --- | --- |
| `npm test` | Shared logic | Nothing |
| `npm run test:db` | Migrations, access rules, database functions | A local PostgreSQL 17, see [database.md](database.md) |
| `npm run test:e2e` | The built app in a browser: sign-in with MFA, publishing, public pages | Docker |

No test can reach the hosted project. The database and browser tests refuse any server that is not local.

## Access rules

`tests/db/access.test.ts` runs every public table against four kinds of user: a visitor, a signed-in user who is not the owner, the owner before MFA, and the owner after MFA. Each table is listed there with who may read it. A migration that adds a table fails until the table is listed and has a row in `tests/db/fixtures.sql`.

## Browser tests

```sh
npx playwright install chromium   # once
npx supabase start                # local Supabase in Docker, with every migration applied
npm run test:e2e                  # builds and starts the app, then runs the tests
npx supabase stop --no-backup
```

The setup step creates a throwaway owner with a new password and authenticator on every run. The app decides between the public site and the admin by address, so the browser maps the admin address to this computer. Send API requests from inside the page (`page.evaluate`), because Playwright's own request client ignores that mapping and would contact the real address.

Import `test` from `tests/e2e/fixtures.ts`. It fails a test when the content security policy blocks something in the test's own browser context. If a new feature needs another source, add it to `lib/content-security-policy.ts` with the reason. Never add `'unsafe-inline'` or a wildcard to `script-src`.
