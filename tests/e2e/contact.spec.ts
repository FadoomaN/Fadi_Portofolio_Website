import { expect, test } from './fixtures';
import { SESSION_FILE } from './owner';

test.use({ storageState: SESSION_FILE });

test('the contact page follows the email and phone switches', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const email = visitor.getByRole('link', { name: 'hello@example.test' });
  const phone = visitor.getByRole('link', { name: '+46700000000' });

  await page.goto('/contact');
  const form = page.getByRole('form', { name: 'Contact details' });
  const [showEmail, showPhone] = [form.getByLabel('Show the email address'), form.getByLabel('Show the phone number')];
  await form.getByLabel('Email', { exact: true }).fill('hello@example.test');
  await form.getByLabel(/^Phone number/).fill('+46700000000');

  for (const [withEmail, withPhone] of [
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ]) {
    await showEmail.setChecked(withEmail);
    await showPhone.setChecked(withPhone);
    const saved = page.waitForResponse(
      (response) => response.url().endsWith('/api/admin/contact-details') && response.request().method() === 'PUT',
    );
    await form.getByRole('button', { name: 'Save contact details' }).click();
    expect((await saved).status()).toBe(200);
    await visitor.goto('http://127.0.0.1:3111/contact');
    await expect(email).toHaveCount(withEmail ? 1 : 0);
    await expect(phone).toHaveCount(withPhone ? 1 : 0);
    if (!withEmail) expect(await visitor.content()).not.toContain('hello@example.test');
    if (!withPhone) expect(await visitor.content()).not.toContain('46700000000');
  }
});
