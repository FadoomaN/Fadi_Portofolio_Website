import { randomUUID } from 'node:crypto';
import { CHECK_TOKEN, passCheck } from './cloudflare-check';
import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

const form = (page: Page) => page.getByRole('region', { name: 'News by email' });

for (const path of ['/', '/news']) {
  test(`a visitor subscribes on ${path}`, async ({ page }) => {
    await passCheck(page);
    await page.route('**/api/newsletter', (route) => route.fulfill({ json: { ok: true } }));
    await page.goto(path);
    await form(page).getByLabel('Email').fill('ada@example.test');
    const request = page.waitForRequest('**/api/newsletter');
    await form(page).getByRole('button', { name: 'Subscribe' }).click();
    expect((await request).postDataJSON()).toEqual({
      email: 'ada@example.test',
      website: '',
      turnstileToken: CHECK_TOKEN,
    });
    await expect(form(page).getByRole('status')).toHaveText('Check your mail and open the link to confirm.');
    await expect(form(page).getByLabel('Email')).toHaveValue('');
  });
}

test('Cloudflare is not asked before somebody uses the form', async ({ page }) => {
  let isAsked = false;
  await passCheck(page);
  page.on('request', (request) => {
    if (request.url().startsWith('https://challenges.cloudflare.com')) isAsked = true;
  });
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(isAsked).toBe(false);
  await form(page).getByLabel('Email').focus();
  await expect.poll(() => isAsked).toBe(true);
});

test('an address that was refused stays in the form', async ({ page }) => {
  await passCheck(page);
  await page.route('**/api/newsletter', (route) =>
    route.fulfill({ status: 429, json: { error: 'Too many attempts.' } }),
  );
  await page.goto('/');
  await form(page).getByLabel('Email').fill('ada@example.test');
  await form(page).getByRole('button', { name: 'Subscribe' }).click();
  await expect(form(page).getByRole('alert')).toHaveText('Too many attempts.');
  await expect(form(page).getByLabel('Email')).toHaveValue('ada@example.test');
});

test('the links in the mails work only when the reader presses the button', async ({ page }) => {
  const db = serviceClient();
  const email = `reader-${randomUUID()}@example.test`;
  const { data: token } = await db.rpc('request_subscription', { p_email: email, p_daily_limit: 1000 });
  const readers = async () =>
    (await db.from('newsletter_subscribers').select('confirmed_at').eq('email', email)).data?.map(({ confirmed_at }) =>
      confirmed_at ? 'confirmed' : 'waiting',
    );

  await page.goto(`/newsletter/confirm?token=${token}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('meta[name="referrer"]')).toHaveAttribute('content', 'same-origin');
  expect(await readers()).toEqual(['waiting']);
  await page.getByRole('button', { name: 'Yes, send me the newsletter' }).click();
  await expect(page.getByText('You are subscribed.')).toBeVisible();
  expect(await readers()).toEqual(['confirmed']);

  await page.goto(`/newsletter/leave?token=${token}`);
  expect(await readers()).toEqual(['confirmed']);
  await page.getByRole('button', { name: 'Leave the newsletter' }).click();
  await expect(page.getByText('You have left the newsletter')).toBeVisible();
  expect(await readers()).toEqual([]);
});

test('a link that no longer works says what to do', async ({ page }) => {
  await page.goto(`/newsletter/confirm?token=${randomUUID()}`);
  await page.getByRole('button', { name: 'Yes, send me the newsletter' }).click();
  await expect(page.getByText('This link no longer works. Subscribe again to get a new one.')).toBeVisible();
  await page.goto('/newsletter/leave');
  await expect(page.getByText('The address is incomplete.')).toBeVisible();
});
