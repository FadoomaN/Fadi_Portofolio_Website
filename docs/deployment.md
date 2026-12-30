# Deployment

The owner deploys. Nothing in this repository deploys to the server or applies migrations by itself.

Steps marked **assumed** describe the server from the outside. Nobody working on this repository has seen its setup, so check them before the first release and correct this page.

## Environment

| Name | Needed for | Secret |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Everything | No |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Everything | No |
| `NEXT_PUBLIC_SITE_URL` | Page metadata, password recovery and contact mail. `https://fadialhazim.com` | No |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Contact form, comments, likes and dislikes | No |
| `TURNSTILE_SECRET_KEY` | Contact form, comments, likes and dislikes | Yes |
| `SUPABASE_SERVICE_ROLE_KEY` | Sign-in, password recovery, contact form, comments and reactions | Yes |
| `ADMIN_LOGIN_USERNAME`, `ADMIN_AUTH_EMAIL` | Admin sign-in | Yes |
| `RESEND_API_KEY` | All mail that the site sends: contact messages, sign-in alerts, the weekly summary and the newsletter | Yes |
| `CONTACT_RECIPIENT_EMAIL` | Where messages and alerts go until the owner saves an address in the admin. Without either, the contact form says that it is not configured | No |
| `CONTACT_FROM_EMAIL` | Optional. The sender of contact mail | No |
| `KEEPALIVE_SECRET` | Optional. The [extra keep-alive job](supabase-keepalive.md) on the server | Yes |
| `GITHUB_TOKEN` | Optional. A higher GitHub limit for project blocks. Use a token without any permissions | Yes |

`NEXT_PUBLIC_` values are fixed when the application is built. Changing one needs a new build. Never give a secret that prefix.

## Reverse proxy

The application listens on one port for both hostnames. It trusts the `Host` header to tell the public site from the admin panel, to check where a request came from, and to match the bot check to the site. It trusts `X-Forwarded-Proto` to know that a visitor uses HTTPS. It counts sign-in attempts, messages, comments and reactions per address in `X-Real-IP`. Without that header visitors can share one count, and ten messages in an hour would close the contact form for everyone. It ignores `X-Forwarded-Host`.

Nginx must therefore set these three headers itself, answer only for the known names, and be the only way in (assumed: check the current configuration):

```nginx
server {
    server_name fadialhazim.com www.fadialhazim.com admin.fadialhazim.com;
    # Images can be up to 8 MB. Nginx refuses more than 1 MB unless it is told otherwise.
    client_max_body_size 10m;
    # A renewed admin session and the security policy are together more than the default 4 kB of headers.
    proxy_buffer_size 16k;
    proxy_buffers 8 16k;
    proxy_busy_buffers_size 32k;
    location / {
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_pass http://127.0.0.1:<port>;
    }
}
```

- Give any other name a default server that closes the connection (`return 444;`).
- Keep the application's port closed to the internet, with the firewall or by adding `-H 127.0.0.1` to the start command.

The application sends its own security headers, including the content security policy (`proxy.ts`) and `Strict-Transport-Security` (`next.config.ts`). Remove any `add_header` line in Nginx that sets the same ones, because a browser that receives two policies applies both. `Strict-Transport-Security` makes browsers refuse plain HTTP for 30 days after a visit, so certificate renewal must keep working.

The host name only selects pages. Admin pages and APIs check the signed-in account and its authenticator every time.

## First release on Next.js

Production still runs the version built with vinext. This release changes how the site is built and started:

- The build is in `.next/` instead of `dist/`. Remove or change any Nginx rule that serves files from `dist/`.
- The start command is `npm run start -- -p <port> -H 127.0.0.1`. If the process manager starts vinext or a file in `dist/` directly, use the command in step 6 instead. Keep the old one for rollback.
- Signing in needs `SUPABASE_SERVICE_ROLE_KEY` and the migrations below. Without them, the sign-in page says that it is unavailable.
- In Supabase, under Authentication > URL Configuration, the redirect URLs must include `https://admin.fadialhazim.com/api/auth/callback`. Otherwise the link in a password reset mail leads to the wrong page.
- The Cloudflare Workers integration connected to this repository can no longer build it. It does not serve fadialhazim.com and can be disconnected.

## Release

Each release is built in its own folder next to the running one. The live site keeps running until the switch in step 6, and the previous folder stays ready for rollback.

The database commands run on any computer with this repository, Docker, and `npm ci` done. Link it once with `npx supabase link --project-ref <ref>`. **Keep `--remote` on every command.** Without it, this version of the Supabase CLI works on a local test database instead of production.

1. **Check.** The newest commit on `master` is the one to publish, and its checks passed.
2. **Back up the database.**

   ```sh
   npx supabase db dump --remote -f ../backup-schema.sql
   npx supabase db dump --remote --data-only --use-copy -f ../backup-data.sql
   ```

   The data file includes private messages and the sign-in accounts with their password hashes and authenticator secrets, so store it encrypted and never in the repository. The schema file covers `public` only. Uploaded media files are in neither.
3. **Note how the site runs now** (assumed: PM2). `pm2 list`, then `pm2 describe <name>`. Write down the folder (`exec cwd`), script, arguments and port.
4. **Build in a new folder** on the server (assumed: the running folder is a Git checkout, with Node 22.13 or newer). From the running folder:

   ```sh
   git fetch origin
   release=../site-$(git rev-parse --short origin/master)
   git worktree add --detach "$release" origin/master
   cp -p .env.local "$release/"   # assumed: values are in .env.local
   cd "$release"
   npm ci
   npm run build
   ```

   If anything fails here, stop. The live site has not changed. Each folder needs about 1 GB.
5. **Apply migrations.** Read the list first; it must match the table below.

   ```sh
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```
6. **Switch** straight after the migrations. A plain `pm2 restart` keeps using the old folder, so start the process again from the new one, with the script, arguments and port from step 3:

   ```sh
   pm2 delete <name>
   pm2 start npm --name <name> --cwd "$PWD" -- run start -- -p <port> -H 127.0.0.1   # assumed: started through npm
   pm2 save
   ```

   Run a single process, because each one keeps its own page cache. The site is down for the few seconds between the two commands.
7. **Verify.** Open the public pages, sign in to the admin panel, request a password reset and open its link in the same browser without changing the password, open a project under Content and its preview, open the contact page, and check `pm2 logs <name>` for errors.
8. **Move the keep-alive job**, if there is one, to the new folder by running the cron command in [supabase-keepalive.md](supabase-keepalive.md#cron) there.
9. **Record.** Run `scripts/db/schema-fingerprint.sql` in the Supabase SQL editor and update `supabase/production-schema.json`.

Keep the previous folder until the next release. Remove older ones with `git worktree remove <folder>`, but never the original checkout, which holds the Git data.

## Mail

The site sends its mail through Resend. Its free plan allows 100 mails a day, so the newsletter sends at most 70 a day and goes on the next day. With more readers than that, a letter takes several days. Raise `LETTERS_A_DAY` in `lib/server/newsletter-sending.ts` only together with the plan.

The application itself sends the weekly summary and the newsletter, and looks for sign-ins every five minutes. Nothing has to be set up on the server for that.

The place of a sign-in comes from a list in the package `dbip-city-lite`, by [DB-IP](https://db-ip.com). Update the package now and then, because addresses move. No address leaves the server.

## Signing in and recovering access

Signing in always takes the password and a code from the authenticator. Ten attempts from one address within 15 minutes are allowed, and a correct password starts the count again. IPv6 addresses count per /64 network.

**Forgotten password:** enter the username on the sign-in page and choose the reset link. The mail arrives at `ADMIN_AUTH_EMAIL`. Open it in the same browser, enter a code from the authenticator, then choose a new password. Three requests per hour are allowed.

**Locked out by the count:** wait, or run `delete from public.request_limits;` in the Supabase SQL editor.

**Lost authenticator:** the reset link does not replace it. Remove the factor from the account in Supabase, then sign in with the password and set up a new one.

## Pending migrations

Production has every migration up to `20261118123000`. These are waiting, in this order:

| Migration | Effect | Works with the previous application version |
| --- | --- | --- |
| `20261229100000_drop_unused_videos` | None, the table is already absent | Yes |
| `20261229101000_experiences_updated_at` | Career entries record when they change | Yes |
| `20261229110000_atomic_project_saves` | Adds two functions | Yes |
| `20261229120000_public_contact` | Contact page reads through a function | Yes, but its contact links are hidden until the new version runs |
| `20261229130000_request_limits` | Adds a table and a function that count sign-in attempts, messages, comments and reactions per address | Yes |
| `20261229140000_least_privilege` | Removes unused database permissions, limits uploads to 8 MB images | Yes, but likes and dislikes fail until the new version runs |
| `20261229150000_content_items` | Adds drafts, history, trash and address redirects. Existing rows are not changed, and every news post stays published | Yes |
| `20261229160000_journey_content_items` | Adds the same for journey stories, and hides home page activity about content that is no longer public. Existing rows are not changed | Yes |
| `20261229170000_media_library` | Adds a record of every uploaded image and a list of where each is used. Files are not moved or changed | Yes |
| `20261229180000_content_events` | Records when each item was first published. Existing items get the date they already show, projects the date they were created | Yes. Items published in the old version after this get their date when they are next published |
| `20261229190000_admin_settings` | Adds homepage and site settings, a stage for projects, and images with a focal point for the profile and career. The portrait keeps its position | Yes |
| `20261229200000_admin_content_care` | Adds deleting from the trash, renaming and sorting categories, earlier addresses of journey threads, and private notes | Yes |
| `20261229210000_scheduled_publishing` | Turns on the `pg_cron` extension with three jobs: publish what is due, every minute; delete what has been in the trash for 30 days, every night; shorten the job history. To stop them: `select cron.unschedule(jobname) from cron.job;` | Yes |
| `20261229220000_page_texts` | Adds a place for the owner's own texts on the public pages. It starts empty, so every page keeps its present text | Yes |
| `20261229230000_sharing_texts` | Adds an own title and description for search results and shared links to every item. They start empty | Yes |
| `20261229240000_content_templates` | Adds a table for templates, and counts the images in them as used | Yes |
| `20261229250000_activity_log` | Adds a log of what is changed, published and deleted in the admin. It starts empty and keeps one year, with one more nightly job | Yes |
| `20261229260000_comment_rules` | Adds rules for comments that wait for the owner. All of them start switched off, so comments are published as before | Yes |
| `20261230100000_project_releases` | Lets a dev log be a release with a version and a list of changes. Every present one stays a log | Yes |
| `20261230110000_public_updates` | A function that lists what is new on the site | Yes |
| `20261230120000_experience_order` | Lets the owner sort the experiences | Yes |
| `20261230130000_page_views` | Counts how often each public page is opened, per day. Stores nothing about the visitor | Yes |
| `20261230140000_site_menu` | Adds a place for the owner's order and names in the menu of the website. It starts empty, so the menu keeps its present look | Yes |
| `20261230150000_shared_blocks` | Adds a table for texts that several pages share, and counts the images in them as used. It starts empty | Yes |
| `20261230160000_owner_notifications` | Adds a private place for the owner's address and the weekly summary, which starts turned on | Yes |
| `20261230170000_admin_sign_ins` | Records sign-ins to the admin for 90 days, with a trigger on Supabase's own table `auth.sessions`. Who is signed in already is not reported. An error in the trigger never stops a sign-in. To remove it: `drop trigger admin_sign_ins_watch on auth.sessions;` | Yes |
| `20261230180000_newsletter` | Adds subscribers, letters and settings for the newsletter. It starts without subscribers | Yes |
| `20261230190000_feedback_on_pages` | Lets projects and Journey threads take likes, dislikes and comments. Every existing one is kept | Yes |
| `20261230200000_polls` | Adds polls and questions to visitors, with their answers. It starts without any | Yes |

The new application version needs all of them. `tests/db/upgrade.test.ts` applies them to a copy of production's schema, filled with invented content like that of the earlier editors, and checks that nothing stored or shown to visitors changes. Only the edit time of the profile moves.

## Rollback

**Application:** repeat step 6 from the previous folder, with the values noted in step 3. Nothing needs to be rebuilt. When going back to the vinext version, use its own start command. Then move the keep-alive job back.

**Database:** leave the migrations in place. They only add to what the previous version uses, apart from the contact links and reactions noted above. The two save functions can be removed once the previous version runs again, but keeping them is harmless. If a migration itself fails, it is not applied; fix it in the repository instead of editing the database by hand.

Articles that the new version published show as plain text without images in the vinext version.

**Data:** restore from the backup only when content was lost, and restore single rows rather than the whole file. The data file also holds old sessions and sign-in data.
