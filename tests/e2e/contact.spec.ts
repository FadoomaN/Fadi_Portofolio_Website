import { expect, test } from './fixtures';
import { SESSION_FILE } from './owner';

test.use({ storageState: SESSION_FILE });

test('the contact page follows the email and phone switches', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const email = visitor.getByRole('link', { name: 'hello@example.test' });
  const phone = visitor.getByRole('link', { name: '+46700000000' });

  await page.goto('/contact');
  const form = page.locator('.admin-contact-settings');
  const [showEmail, showPhone] = [form.getByRole('checkbox').nth(0), form.getByRole('checkbox').nth(1)];
  await form.locator('input[type=email], input').first().fill('hello@example.test');
  await form.getByLabel(/phone number/i).first().fill('+46700000000');

  for (const [withEmail, withPhone] of [[true, true], [true, false], [false, true], [false, false]]) {
    await showEmail.setChecked(withEmail, { force: true });
    await showPhone.setChecked(withPhone, { force: true });
    const saved = page.waitForResponse((response) => response.url().endsWith('/api/admin/content') && response.request().method() === 'POST');
    await form.getByRole('button', { name: 'Save Contact' }).click();
    expect((await saved).status()).toBe(200);
    await visitor.goto('http://127.0.0.1:3111/contact');
    await expect(email).toHaveCount(withEmail ? 1 : 0);
    await expect(phone).toHaveCount(withPhone ? 1 : 0);
    if (!withEmail) expect(await visitor.content()).not.toContain('hello@example.test');
    if (!withPhone) expect(await visitor.content()).not.toContain('46700000000');
  }
});
