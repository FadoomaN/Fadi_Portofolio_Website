# Keeping the Supabase project awake

Supabase pauses a free project that has too little activity over seven days. Its documentation says that
[a few user requests to the database each day](https://supabase.com/docs/guides/platform/free-project-pausing)
are typically enough, without a guarantee. Supabase sends a mail about a week before it pauses a project. Opening the
project in the dashboard then helps, and a paused project can be resumed there with its data.

The application takes care of this itself. `instrumentation.ts` starts `lib/server/keep-database-awake.ts`
when the site starts. It reads one ID from a table through the API at once and then every two hours, also
when nobody visits. There is nothing to set up, nothing public to see and no secret involved. A failure is written
to the log of the application.

A job inside the database, such as `pg_cron`, is not a user request, so do not rely on one for this.

## From outside, as an extra

The timer stops when the application does. A cron job on the server can ask as well, through
`GET /api/internal/supabase-keepalive` with `Authorization: Bearer <KEEPALIVE_SECRET>`.
It makes the same read and returns only `{ "ok": true }` or `{ "ok": false }`, with caching disabled.
Missing or wrong authentication returns 401; missing server configuration or a failed query returns 503.
The job is optional.

## Application setup

Run these in the **actual VPS repository directory**, with the deployment user:

```sh
# Generate without printing the value; keep the same value for app and cron.
umask 077
touch .env.local
if ! grep -q '^KEEPALIVE_SECRET=.' .env.local; then
  sed -i '/^KEEPALIVE_SECRET=/d' .env.local
  printf '\nKEEPALIVE_SECRET=%s\n' "$(openssl rand -hex 32)" >> .env.local
fi
chmod 600 .env.local
npm run build
```

The exact variable is `KEEPALIVE_SECRET=<generated value>`. Never use a
`NEXT_PUBLIC_` prefix. Keep the unquoted hex value in this file for the cron helper.
If the production process receives environment variables from systemd, PM2,
Docker, or a hosting dashboard, securely copy this same value into that
environment and restart/recreate the app using the existing deployment process.
The repository does not specify the VPS service name or process manager.
Do not source the entire `.env.local` as a shell script: other values may contain spaces.

## Cron

First verify the deployed endpoint and helper:

```sh
/bin/sh scripts/supabase-keepalive.sh
```

Install the job from the repository directory (this expands the correct absolute
path, preserves existing jobs, and avoids duplicate keep-alive entries):

```sh
repo_dir=$(pwd -P)
(crontab -l 2>/dev/null | grep -v '/scripts/supabase-keepalive.sh'; \
 printf '15 */6 * * * /bin/sh "%s/scripts/supabase-keepalive.sh"\n' "$repo_dir") | crontab -
crontab -l
```

It runs every six hours. Three times a week, as an earlier version of this page said, is less than Supabase asks for.

`KEEPALIVE_ENV_FILE` and `KEEPALIVE_URL` can override the helper's defaults when
deployment keeps its environment elsewhere or uses another hostname. Normal
success is quiet; curl failures go to cron's error output. The helper passes
the bearer header through stdin, keeping the secret out of process arguments.
