# Deployment

The owner deploys. Nothing in this repository deploys to the server or applies migrations by itself.

Steps marked **assumed** describe the server from the outside. Nobody working on this repository has seen its setup, so check them before the first release and correct this page.

## Environment

| Name | Needed for | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Everything | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Everything | No |
| `NEXT_PUBLIC_SITE_URL` | Page metadata, password recovery and contact mail. `https://fadialhazim.com` | No |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Contact form and comments | No |
| `TURNSTILE_SECRET_KEY` | Contact form and comments | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Contact form, comments and reactions | Yes |
| `ADMIN_LOGIN_USERNAME`, `ADMIN_AUTH_EMAIL` | Admin sign-in | Yes |
| `RESEND_API_KEY`, `CONTACT_RECIPIENT_EMAIL`, `CONTACT_FROM_EMAIL` | Contact mail | Key only |
| `KEEPALIVE_SECRET` | [Database keep-alive](supabase-keepalive.md) | Yes |
| `GITHUB_TOKEN` | Optional. A higher GitHub limit for project blocks. Use a token without any permissions | Yes |

`NEXT_PUBLIC_` values are fixed when the application is built. Changing one needs a new build. Never give a secret that prefix.

## Release

1. **Check.** The commit is on `develop` and its checks passed. Merge `develop` into `master`.
2. **Back up the database.** From a computer linked to the project with `supabase link`:

   ```sh
   supabase db dump --linked -f backup-schema.sql
   supabase db dump --linked --data-only --use-copy -f backup-data.sql
   ```

   Keep both files outside the repository. They contain private messages. Uploaded media is not included.
3. **Note the running version** on the server with `git rev-parse HEAD`, for rollback.
4. **Build on the server** (assumed: a Git checkout of this repository, Node 22.13 or newer):

   ```sh
   git fetch origin && git checkout master && git pull --ff-only
   npm ci
   npm run build
   ```

   Stop here if the build fails.
5. **Apply migrations.** Read the list first; it must match the table below.

   ```sh
   supabase db push --dry-run
   supabase db push
   ```
6. **Restart** straight after the migrations (assumed: PM2): `pm2 list`, then `pm2 restart <name>`. Run a single process, because each one keeps its own page cache.
7. **Verify.** Open the public pages, sign in to the admin panel, save a project without changing it, open the contact page, and check `pm2 logs <name>` for errors.
8. **Record.** Run `scripts/db/schema-fingerprint.sql` in the Supabase SQL editor and update `supabase/production-schema.json`.

## Pending migrations

Production has every migration up to `20261118123000`. These are waiting, in this order:

| Migration | Effect | Works with the previous application version |
| --- | --- | --- |
| `20261229100000_drop_unused_videos` | None, the table is already absent | Yes |
| `20261229101000_experiences_updated_at` | Career entries record when they change | Yes |
| `20261229110000_atomic_project_saves` | Adds two functions | Yes |
| `20261229120000_public_contact` | Contact page reads through a function | Yes, but its contact links are hidden until the new version runs |

The new application version needs all of them.

## Rollback

**Application:** check out the version noted in step 3, run `npm ci` and `npm run build`, and restart.

**Database:** leave the migrations in place. They only add to what the previous version uses, apart from the contact links noted above. The two save functions can be removed once the previous version runs again, but keeping them is harmless. If a migration itself fails, it is not applied; fix it in the repository instead of editing the database by hand.

**Data:** restore from the backup only when content was lost, and restore single rows rather than the whole file.
