import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';
import { pretendMail } from './pretend-mail';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

test('the owner chooses an address and turns the weekly summary off', async ({ page }) => {
  await pretendMail(page, '/api/admin/notifications', false);
  try {
    await page.goto('/notifications');
    const email = page.getByLabel(/^Email/);
    await email.fill('wrong');
    await page.getByRole('button', { name: 'Save notifications' }).click();
    await expect(page.getByText('Check the address.').first()).toBeVisible();
    await email.fill('owner@example.test');
    await page.getByLabel('Send me the weekly summary').uncheck();
    await page.getByRole('button', { name: 'Save notifications' }).click();
    await expect(page.locator('.admin-save-notice').filter({ hasText: 'Saved.' })).toBeVisible();
    await page.reload();
    await expect(email).toHaveValue('owner@example.test');
    await expect(page.getByLabel('Send me the weekly summary')).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Send a test to the saved address' })).toBeDisabled();
  } finally {
    await db.from('owner_notifications').update({ email: null, weekly_summary: true }).eq('id', 1);
  }
});

test('Security lists the latest sign-ins and marks one without a code', async ({ page }) => {
  const stopped = randomUUID();
  const { error } = await db.from('admin_sign_ins').insert({
    session_id: stopped,
    signed_in_at: new Date(Date.now() + 60_000).toISOString(),
    has_code: false,
    address: '203.0.113.7',
    place: 'Oslo, Norway',
    mailed_at: new Date().toISOString(),
  });
  if (error) throw error;
  try {
    await page.goto('/security');
    const list = page.getByRole('region', { name: 'Latest sign-ins' });
    await expect(list.getByRole('listitem').first()).toContainText('no code was entered.');
    await expect(list.getByRole('listitem').first()).toContainText('203.0.113.7, Oslo, Norway');
    await expect(list.getByRole('listitem').filter({ hasText: 'Chrome on Windows' }).first()).toBeVisible();
    await expect(list.getByRole('link', { name: 'IP geolocation by DB-IP' })).toBeVisible();
  } finally {
    await db.from('admin_sign_ins').delete().eq('session_id', stopped);
  }
});
