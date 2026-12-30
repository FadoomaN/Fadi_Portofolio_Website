# Database

The schema lives in `supabase/migrations/`. Files run in name order, and together they build the whole database from empty.

## Rules

- Change the schema only through a new migration. Name it `YYYYMMDDHHMMSS_what_it_does.sql`.
- Never edit a migration that production has already run. The one exception was the repair described below.
- Add or update a test in `tests/db/` with every migration.
- Applying a migration to production needs the owner's approval.

## Test database

`npm run test:db` drops and rebuilds the database in `TEST_DATABASE_URL`, applies every migration, and runs `tests/db/`. It refuses any host that is not local and any database name without `test` in it.

```sh
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/portfolio_test npm run test:db
```

`scripts/db/bootstrap.sql` supplies the few parts of Supabase that the migrations use (roles, `auth`, `storage`). It is not a full Supabase server.

`tests/db/upgrade.test.ts` starts from the version that production runs, adds the content in `tests/db/earlier-content.sql`, and then applies the waiting migrations. When a migration changes what is stored on purpose, say so in that test.

## Comparing with production

`scripts/db/schema-fingerprint.sql` is one read-only query that returns a hash per kind of object: columns, constraints, indexes, policies, functions, triggers, grants and storage buckets. `supabase/production-schema.json` records the result from production, and a test checks that the migrations rebuild exactly that schema. After applying migrations to production, run the query there and update the file.

## Permissions

New tables and functions are closed to browsers. A migration that adds one must grant what `anon` (visitors) and `authenticated` (the owner) need, and still enable row-level security. `tests/db/access.test.ts` lists every table, `tests/db/permissions.test.ts` every function a browser can call.

## Drafts and publishing

Journey stories, projects, dev logs and news have three layers:

- `content_items` has one row per item, under the same ID as its live row. It holds the draft, the version and the trash date. An item from before this model has no row until its first draft.
- `content_revisions` keeps the newest 30 published versions, and 10 that were set aside in a conflict.
- The live tables hold only what was published. Their `document` column is the article text. When it is empty, the page shows the older blocks or body text, which are converted when the owner opens the item.

A journey story is a row in `thread_subthreads`. Its text, date and comment setting are in the one `thread_entries` row that belongs to it, because comments and reactions point there. An image at the start of the text is the story's lead image.

Likes, dislikes and comments are in `entry_reactions` and `entry_comments`. A row belongs to a story (`entry_id`) or to a project or Journey thread (`thread_id`), never both. The server writes through `save_reaction` and `save_comment`, and everybody reads through `page_feedback`. `checked_visitors` holds the browsers that passed the check for people in the last day. The functions with `entry_feedback` in their name belong to the version before 20261230190000.

`polls` holds polls with choices and open questions, and `poll_answers` one answer for each visitor. Visitors read through `read_poll` and `placed_polls` and never from the tables, so the votes stay hidden until they have answered or the poll has ended. A written answer waits as `pending` until the owner lets it through. An article shows a poll with a `poll` node at its top level, and `article_usage('poll')` finds those articles.

All writes go through the functions in `20261229150000_content_items.sql` and `20261229160000_journey_content_items.sql`. Each takes the version the writer started from and fails with `CV409` when somebody saved in between. `publish_content` updates the live row, the history and the redirect in one transaction. A draft is never written to a table that visitors can read. The columns of the earlier editors get the plain text of what is published, and what they held before goes into the history first.

`publish_content` calls `put_content_live`, which writes the item to its live table, and then stores its title and description for sharing. Call only `publish_content`.

`content_templates` holds items to start new ones from, without an address. `media_usage()` counts their images as used.

`shared_blocks` holds pieces of text that several articles show. An article only stores the ID of the block, and `lib/shared-blocks.ts` puts the text in when a page is read, so saving a block changes every page at once. A visitor can read a block only while a public page shows it. `shared_block_usage()` says where each one is used, and the route refuses to delete one that is. A new kind of article has to be added to that function and to the policy for visitors.

Triggers write `admin_activity`: what the owner created, changed, published or deleted, and when. A new table that the owner edits needs a trigger with `log_row_activity`. Comments, messages and private notes are left out, so that what is deleted there is gone.

`comment_rules` says which comments wait for the owner. A waiting comment has the status `pending`, and visitors do not see it.

`owner_notifications` has the address that the site writes to. It is a table of its own, because everyone can read `site_settings`. A trigger keeps the earlier address after a change, and until it has been told, warnings go to both. `weekly_summary_due()` counts likes and comments up to the latest Monday at 08:00 Swedish time, and `lib/server/weekly-summary.ts` moves `summarized_until` forward once the mail is sent.

`admin_sign_ins` has one row for each session of the admin, first with the password and then with the code. A trigger on `auth.sessions` writes it at once and catches its own errors, because it must never stop a sign-in. The website then adds the address and browser, since Supabase only sees the server. `find_sign_ins()` adds what was missed. A row without `mailed_at` still has to be reported, and `lib/server/sign-ins.ts` does that.

`newsletters` has the letters, and `newsletter_deliveries` one row for each reader of a letter, so that sending can stop and go on. Someone gets letters only after opening the link in the first mail. Leaving deletes the row in `newsletter_subscribers`. `newsletter_settings` says how often news goes out by itself, and what counts as news is what `public_updates` shows a visitor.

`page_views` counts how often each public page is opened, per day in Swedish time. The browser sends the address of the page (`app/view-counter.tsx`), and `count_page_view` counts it only when `public_page_title` knows the page. A new kind of public page has to be added there.
A project is a thread of entries in `project_dev_logs`. `kind` says if one is a log or a release, and a release has a version and `changes`. Both are items of the kind `devlog`, so they share drafts, history, schedule and trash. The public pages read them through `lib/project-entries.ts`, and what is new on the site through `lib/public-updates.ts`. Their database functions run with the rights of the visitor and also filter on `published`, because the owner may read drafts.

The routes are under `app/api/admin/items`. `lib/server/content-snapshot.ts` converts between the editor's shape and the columns, and `lib/content-document.ts` checks and converts the article text.

`delete_content` removes an item in the trash with its history, and cannot be undone. A project stays until all its dev logs are in the trash. Items keep their earlier addresses in `content_redirects`, and journey threads in `thread_redirects`, which a trigger on `threads` fills.

## Scheduled publishing

`schedule_content` stores what will be published and tests it at once, by publishing and taking it back. The item cannot change until its time or until the owner cancels. A job in the database calls `publish_due_content` every minute. It publishes in the name of the user who chose the time, and `is_admin()` still checks that user. No API role may call it. A failure is kept in `content_schedule.failure`, and the owner can edit the item again.

`purge_trash` deletes items for good after 30 days in the trash. The diagnostics route says when the publishing job last ran.

A new table with content belongs in `EXPORTED` in `lib/server/export.ts`. A test fails when a table is in neither of its two lists. The export also has `items`: every story, project, dev log and news post in the shape of the editor. Restoring one saves it as a draft through the ordinary route, so nothing public changes until the owner publishes.

## What is new

`content_events` has one `published` event per item, with the date it first went public. Publishing again never moves it. An edit gets an `updated` event only when the owner shares it, which the publish route accepts as `announce: true`. Order a list of news by `happened_at`, not by `updated_at`, and read titles and addresses from the item. The home page still uses `journey_activity` and `manual_news`.

## Settings

`site_settings` has one row per screen of settings: `home`, `site` and `pages`, the texts on the public pages. `lib/server/settings.ts` checks the content of `value`. Everyone can read these rows, so nothing private belongs there. Empty text means that the site uses its own words.

## Media library

`media_assets` has one row per file in the `media` bucket. Content names an image by its address, so nothing breaks for an image without a row, such as one on another site. `media_usage()` searches whole rows of every table that can name a file and says whether it is live, in a draft or only in the history. A file that is live or in a draft cannot be deleted through `app/api/admin/media/[id]`.

`lib/server/image-file.ts` checks an upload by its content, removes hidden photo details such as the location, and reduces images above 3,840 pixels.

## Repair of December 2026

The migrations could not build a database from empty: `experiences` was created by a file outside the migrations folder, and one migration expected a row that only existed in production. Three files were corrected so that they describe what production already has. Their version numbers are unchanged, so production's migration history still matches and nothing needs to be re-run there:

- `20260913_experiences_seed.sql` now creates `experiences`.
- `20260917_about_sections_seed.sql` now creates the single `about_content` row when it is missing.
- `20260920100000_projects_workspace.sql` now allows the `dev_log` block type, as production does.

`supabase/legacy-migrations/` was removed because its contents are either in the migrations above or were never used.
