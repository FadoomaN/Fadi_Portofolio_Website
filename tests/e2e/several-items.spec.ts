import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E several%'),
    await db.from('manual_news').delete().like('title', 'E2E several%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

test('several items are published, archived and moved to the trash, and one that can’t be says why', async ({
  page,
}) => {
  await page.goto('/content');
  for (const [kind, name] of [
    ['news', 'one'],
    ['news', 'two'],
    ['devlog', 'log'],
  ]) {
    const snapshot = {
      title: `E2E several ${name}`,
      slug: `e2e-several-${name}`,
      summary: '',
      cover: null,
      body: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Text' }] }] },
      fields: {},
    };
    const status = await page.evaluate(
      async ([path, body]) => (await fetch(path, { method: 'PUT', body })).status,
      [`/api/admin/items/${kind}/${randomUUID()}/draft`, JSON.stringify({ snapshot, baseVersion: 0 })],
    );
    expect(status).toBe(200);
  }

  await page.reload();
  await page.getByLabel('Search titles').fill('E2E several');
  await expect(page.getByRole('link', { name: /E2E several/ })).toHaveCount(3);
  await page.getByRole('button', { name: 'Choose several' }).click();
  await page.getByRole('button', { name: 'Choose all' }).click();
  await page.getByRole('button', { name: 'Publish (3)' }).click();
  await expect(page.getByText('2 published.')).toBeVisible();
  await expect(page.getByText('E2E several log stays as it is: Choose the project')).toBeVisible();
  await expect(page.getByLabel('Choose E2E several log')).toBeChecked();
  await expect(page.getByRole('link', { name: /E2E several one/ })).toContainText('Public');

  await page.getByLabel('Choose E2E several one').check();
  await page.getByRole('button', { name: 'Archive (1)' }).click();
  await expect(page.getByText('1 archived.')).toBeVisible();
  await page.getByRole('button', { name: 'Choose all' }).click();
  await page.getByRole('button', { name: 'Move to the trash (3)' }).click();
  await expect(page.getByText('3 moved to the trash.')).toBeVisible();
  await expect(page.getByRole('link', { name: /E2E several/ })).toHaveCount(0);

  await page.getByRole('link', { name: 'Trash' }).click();
  await page.getByLabel('Choose E2E several two').check();
  await page.getByRole('button', { name: 'Take out of the trash (1)' }).click();
  await expect(page.getByText('1 taken out of the trash.')).toBeVisible();
  await expect(page.getByRole('link', { name: /E2E several/ })).toHaveCount(2);
});
