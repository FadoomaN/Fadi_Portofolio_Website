import type { Page } from '@playwright/test';

export const CHECK_TOKEN = 'token-from-the-check';

/** Cloudflare's check cannot be passed by a test, so this one gives its answer at once. */
export async function passCheck(page: Page) {
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render: (element, options) => { options.callback('${CHECK_TOKEN}'); return 'check'; },
        remove: () => {},
        reset: () => {},
      };`,
    }),
  );
}
