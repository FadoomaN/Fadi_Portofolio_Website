import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const reader = `reader-${randomUUID()}@example.test`;

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('newsletters').delete().like('subject', 'E2E%'),
    await db.from('newsletter_subscribers').delete().like('email', 'reader-%@example.test'),
  ]) {
    if (error) throw error;
  }
}
test.beforeEach(async () => {
  await clean();
  const { error } = await db
    .from('newsletter_subscribers')
    .insert({ email: reader, confirmed_at: new Date().toISOString() });
  if (error) throw error;
});
test.afterAll(clean);

/** Tells the page whether the server has a key for the mail service, whatever the test server was given. */
async function pretendMail(page: Page, canSend: boolean) {
  await page.addInitScript((canSend) => {
    const request = window.fetch;
    window.fetch = async (...given) => {
      const response = await request(...given);
      if (given[0] !== '/api/admin/newsletter' || !response.ok) return response;
      return Response.json({ ...(await response.json()), canSend });
    };
  }, canSend);
}

const subject = (page: Page) => page.getByLabel('Subject');
const letter = (page: Page) => page.getByLabel(/^Letter/).and(page.locator('textarea'));
// The note about the missing key is a status too, and says that everything can be saved.
const notice = (page: Page, text: string) => page.locator('.admin-save-notice').filter({ hasText: text });

async function writeLetter(page: Page, title: string, text: string) {
  await page.getByRole('button', { name: 'New letter' }).click();
  await subject(page).fill(title);
  await letter(page).fill(text);
  await page.getByRole('button', { name: 'Save letter' }).click();
  await expect(notice(page, 'Saved.')).toBeVisible();
}

test('a letter is written, changed and deleted', async ({ page }) => {
  await pretendMail(page, false);
  await page.goto('/newsletter');
  await expect(page.getByText('The server can’t send mail yet.')).toBeVisible();
  await writeLetter(page, 'E2E news', 'First words.');
  await expect(page.getByRole('button', { name: 'Send me a test' })).toBeDisabled();
  await letter(page).fill('Other words.');
  await page.getByRole('button', { name: 'Save letter' }).click();
  await expect(notice(page, 'Saved.')).toBeVisible();
  await page.reload();
  await page.getByRole('navigation', { name: 'Letters' }).getByRole('button', { name: 'E2E news' }).click();
  await expect(letter(page)).toHaveValue('Other words.');
  await page.getByRole('button', { name: 'Delete letter' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('navigation', { name: 'Letters' })).not.toContainText('E2E news');
});

test('a letter is sent only after a question, and is then closed', async ({ page }) => {
  await pretendMail(page, true);
  const sent: unknown[] = [];
  await page.route('**/letters/*/send', async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({
      json: { ...stored, status: 'sending', recipients: 1, sent: 0, refused: 0, isNews: false },
    });
  });
  await page.goto('/newsletter');
  await writeLetter(page, 'E2E important', 'Read this.');
  const { data } = await db.from('newsletters').select('id,subject,body').eq('subject', 'E2E important').single();
  const stored = { ...data, updatedAt: new Date().toISOString() };

  const send = page.getByRole('button', { name: /^Send to \d+ readers?$/ });
  await letter(page).fill('Not saved.');
  await expect(send).toBeDisabled();
  await page.getByRole('button', { name: 'Reset' }).click();

  await send.click();
  const question = page.getByRole('dialog', { name: 'Send this letter?' });
  await expect(question).toContainText('This can’t be undone');
  await question.getByRole('button', { name: 'Cancel' }).click();
  expect(sent).toEqual([]);

  await send.click();
  await question.getByRole('button', { name: 'Send now' }).click();
  await expect(notice(page, 'The letter is on its way.')).toBeVisible();
  expect(sent).toHaveLength(1);
  await expect(subject(page)).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'E2E important' })).toContainText('Sending, 0 of 1 reader');
});

test('a letter that another tab changed asks which version to keep', async ({ page }) => {
  await page.goto('/newsletter');
  await writeLetter(page, 'E2E twice', 'Mine.');
  const { error } = await db.from('newsletters').update({ body: 'Theirs.' }).eq('subject', 'E2E twice');
  if (error) throw error;
  await letter(page).fill('Mine, later.');
  await page.getByRole('button', { name: 'Save letter' }).click();
  await expect(page.getByText('This was changed somewhere else.')).toBeVisible();
  await expect(letter(page)).toHaveValue('Mine, later.');
  await page.getByRole('button', { name: 'Keep this version' }).click();
  await expect(notice(page, 'Saved.')).toBeVisible();
  const { data } = await db.from('newsletters').select('body').eq('subject', 'E2E twice').single();
  expect(data?.body).toBe('Mine, later.');
});

test('a text for a letter that was sent from another tab goes on in a new one', async ({ page }) => {
  await page.goto('/newsletter');
  await writeLetter(page, 'E2E gone', 'First words.');
  const { error } = await db.from('newsletters').update({ status: 'sent' }).eq('subject', 'E2E gone');
  if (error) throw error;
  await subject(page).fill('E2E again');
  await letter(page).fill('Words that nobody has read.');
  await page.getByRole('button', { name: 'Save letter' }).click();
  await expect(page.getByText('This letter was sent somewhere else')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Your unsaved text' })).toContainText('Words that nobody has read.');

  await page.getByRole('button', { name: 'Use it in a new letter' }).click();
  await expect(letter(page)).toHaveValue('Words that nobody has read.');
  await page.getByRole('button', { name: 'Save letter' }).click();
  await expect(notice(page, 'Saved.')).toBeVisible();
  const { data } = await db.from('newsletters').select('body,status').like('subject', 'E2E%').order('subject');
  expect(data).toEqual([
    { body: 'Words that nobody has read.', status: 'draft' },
    { body: 'First words.', status: 'sent' },
  ]);
});

test('a reader is found and removed, and news can be turned off', async ({ page }) => {
  await page.goto('/newsletter/readers');
  await page.getByLabel('Search readers').fill(reader.toUpperCase());
  const entry = page.getByRole('listitem').filter({ hasText: reader });
  await entry.getByRole('button', { name: 'Delete reader' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(notice(page, `${reader} gets no more letters.`)).toBeVisible();
  await expect(entry).toHaveCount(0);

  try {
    await page.getByLabel('Send it').selectOption('off');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(notice(page, 'Saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Send it')).toHaveValue('off');
  } finally {
    await db.from('newsletter_settings').update({ frequency: 'weekly' }).eq('id', 1);
  }
});
