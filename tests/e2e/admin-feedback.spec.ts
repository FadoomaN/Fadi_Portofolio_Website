import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

test.use({ storageState: SESSION_FILE });

test('a save after the sign-in has ended keeps the text and says how to continue', async ({ page, context }) => {
  const { error } = await serviceClient().from('public_contact_settings').update({ github_url: null }).eq('id', 1);
  if (error) throw error;
  await page.goto('/contact');
  const github = page.getByLabel('GitHub', { exact: true });
  await github.fill('https://github.com/example');
  const cookies = await context.cookies();
  await context.clearCookies();
  await page.getByRole('button', { name: 'Save contact details' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Your sign-in has ended.' })).toBeVisible();
  await expect(github).toHaveValue('https://github.com/example');

  await context.addCookies(cookies);
  await page.getByRole('button', { name: 'Save contact details' }).click();
  await expect(page.getByText('Contact details saved.')).toBeVisible();
});

test('a new message is marked as read when opened, and can be archived', async ({ page }) => {
  const service = serviceClient();
  await service.from('contact_messages').delete().like('subject', 'E2E %');
  const message = { name: 'Visitor', email: 'visitor@example.test', message: 'Hello from the test.' };
  const { error } = await service.from('contact_messages').insert([
    { ...message, subject: 'E2E first', created_at: '2026-01-01T10:00:00Z' },
    { ...message, subject: 'E2E second', created_at: '2026-01-01T09:00:00Z' },
  ]);
  if (error) throw error;
  const status = async () =>
    (await service.from('contact_messages').select('status').eq('subject', 'E2E second').single()).data?.status;

  await page.goto('/messages');
  await page.getByRole('button', { name: /E2E second/ }).click();
  await expect(page.locator('.admin-message-text')).toHaveText('Hello from the test.');
  await expect.poll(status).toBe('read');
  await expect(page.getByRole('link', { name: 'Reply by email' })).toHaveAttribute(
    'href',
    /^mailto:[^@?&]+%40example\.test\?subject=Re%3A%20E2E%20second$/,
  );
  await page.getByRole('article').getByRole('button', { name: 'Archive' }).click();
  await expect(page.getByRole('button', { name: /E2E second/ })).toHaveCount(0);
  await expect.poll(status).toBe('archived');
});
