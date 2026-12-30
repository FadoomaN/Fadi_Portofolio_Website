import { expect, test, type Page } from './fixtures';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const TOKEN = 'token-from-the-check';

/** Cloudflare's check cannot be passed by a test, so this one gives its answer at once. */
async function passCheck(page: Page) {
  await page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render: (element, options) => { options.callback('${TOKEN}'); return 'check'; },
        remove: () => {},
        reset: () => {},
      };`,
    }),
  );
}

async function writeMessage(page: Page) {
  await page.goto('/contact');
  await page.getByRole('link', { name: 'Contact form' }).click();
  await page.getByLabel('Name').fill('Ada');
  await page.getByLabel('Email').fill('ada@example.test');
  await page.getByLabel('Subject').fill('A sensor');
  await page.getByRole('textbox', { name: 'Message' }).fill('Can it measure the light in the workshop?');
}

test('search results and shared links say what the page says', async ({ page }) => {
  await page.goto('/contact');
  const introduction = 'Have a project, technical question, or professional opportunity in mind';
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', new RegExp(`^${introduction}`));
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Contact');
  await expect(page.getByText(introduction)).toBeVisible();
});

test('a message is sent with the answer of the check, and the form is emptied', async ({ page }) => {
  await passCheck(page);
  await page.route('**/api/contact', (route) => route.fulfill({ json: { ok: true } }));
  await writeMessage(page);
  const request = page.waitForRequest('**/api/contact');
  await page.getByRole('button', { name: 'Send message' }).click();
  expect((await request).postDataJSON()).toEqual({
    name: 'Ada',
    email: 'ada@example.test',
    subject: 'A sensor',
    message: 'Can it measure the light in the workshop?',
    website: '',
    turnstileToken: TOKEN,
  });
  await expect(page.getByRole('status').filter({ hasText: 'Your message was sent' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Message' })).toHaveValue('');
});

test('a message that was refused stays in the form', async ({ page }) => {
  await passCheck(page);
  await page.route('**/api/contact', (route) =>
    route.fulfill({ status: 429, json: { error: 'Please wait a while.' } }),
  );
  await writeMessage(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Please wait a while.' })).toBeVisible();
  await expect(page.getByLabel('Subject')).toHaveValue('A sensor');
});

const UNUSABLE_ANSWERS = [
  { name: 'a page instead of an answer', status: 502, says: 'The website did not answer as it should.' },
  { name: 'no connection', status: null, says: 'The website could not be reached.' },
];

for (const { name, status, says } of UNUSABLE_ANSWERS) {
  test(`${name} is explained in plain words`, async ({ page }) => {
    await passCheck(page);
    await page.route('**/api/contact', (route) =>
      status ? route.fulfill({ status, contentType: 'text/html', body: '<h1>Bad gateway</h1>' }) : route.abort(),
    );
    await writeMessage(page);
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByRole('alert').filter({ hasText: says })).toBeVisible();
    await expect(page.getByLabel('Subject')).toHaveValue('A sensor');
  });
}
