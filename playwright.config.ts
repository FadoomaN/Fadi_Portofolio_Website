import { defineConfig, devices } from '@playwright/test';
import { OWNER } from './tests/e2e/owner';
import { localSupabase } from './tests/e2e/supabase';

const PORT = 3111;
const ADMIN_HOST = 'admin.fadialhazim.com';
const { url, publishableKey, secretKey } = localSupabase();

export default defineConfig({
  testDir: './tests/e2e',
  // One database and one owner account are shared, so tests take turns.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://${ADMIN_HOST}:${PORT}`,
    launchOptions: { args: [`--host-resolver-rules=MAP ${ADMIN_HOST} 127.0.0.1`, '--no-proxy-server'] },
  },
  projects: [
    { name: 'setup', testMatch: 'owner.setup.ts' },
    { name: 'chromium', testMatch: '*.spec.ts', dependencies: ['setup'] },
  ],
  webServer: {
    command: `npm run build && npm run start -- -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/login`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishableKey,
      SUPABASE_SERVICE_ROLE_KEY: secretKey,
      // Cloudflare's public key for tests. Without a key, the forms say that they are not configured.
      NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
      // Its pair. Cloudflare then says yes to every check, but not for this site, so forms are still refused.
      TURNSTILE_SECRET_KEY: '1x0000000000000000000000000000000AA',
      // The newsletter form is shown only with a key. Nothing listens at the address, so no mail is sent.
      RESEND_API_KEY: 'not-a-key',
      MAIL_SERVICE_URL: 'http://127.0.0.1:9',
      ADMIN_LOGIN_USERNAME: OWNER.username,
      ADMIN_AUTH_EMAIL: OWNER.email,
    },
  },
});
