import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  const { error } = await db.from('content_items').delete().like('draft->>title', 'E2E restored%');
  if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

const text = (words: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }],
});
const item = (kind: string, name: string, fields = {}) => ({
  kind,
  id: randomUUID() as string,
  isPublic: false,
  snapshot: {
    title: `E2E restored ${name}`,
    slug: `e2e-restored-${name}`,
    summary: '',
    cover: null,
    body: text(`About the ${name}`),
    fields,
  },
});
const openCopy = (page: Page, items: object[]) =>
  page.getByLabel(/^File/).setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ exportedAt: '2026-12-01T12:00:00Z', items })),
  });
const draftOf = async (id: string) =>
  (await db.from('content_items').select('draft').eq('id', id).maybeSingle()).data?.draft;

test('what is gone comes back from a copy, and a newer draft is kept in the history', async ({ page }) => {
  const project = { ...item('project', 'robot'), isPublic: true };
  const log = item('devlog', 'log', { projectId: project.id, entryDate: '2026-11-01' });
  const post = item('news', 'post');
  const items = [log, project, post];

  await page.goto('/status');
  await page.getByRole('link', { name: 'Restore from a copy' }).click();
  await openCopy(page, items);
  await page.getByRole('button', { name: 'Restore the 3 that are deleted' }).click();
  await expect(page.getByText('3 done, 0 not restored.')).toBeVisible();
  expect((await draftOf(log.id)).fields.projectId).toBe(project.id);

  await page.getByRole('link', { name: 'E2E restored post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E restored and rewritten');
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page.goto('/status/restore');
  await openCopy(page, items);
  await expect(page.getByRole('button', { name: /that (is|are) deleted/ })).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: 'E2E restored robot' })).toContainText('Was public.');
  await page.getByRole('button', { name: 'Restore E2E restored robot' }).click();
  await expect(page.getByText('Already the same as in the copy.')).toBeVisible();
  await page.getByRole('button', { name: 'Restore E2E restored post' }).click();
  await expect(page.getByText('Restored as a draft.')).toBeVisible();
  expect((await draftOf(post.id)).title).toBe('E2E restored post');
  const { data: history } = await db.from('content_revisions').select('snapshot').eq('item_id', post.id);
  expect(history?.map(({ snapshot }) => snapshot.title)).toEqual(['E2E restored and rewritten']);
});

test('a downloaded copy brings back an item that was deleted for good', async ({ page }) => {
  const { kind, id, snapshot } = item('project', 'amplifier');
  const { error } = await db.from('content_items').insert({ id, kind, draft: snapshot });
  if (error) throw error;

  await page.goto('/status');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download a copy' }).click(),
  ]);
  const file = await download.path();
  await clean();

  await page.goto('/status/restore');
  await page.getByLabel(/^File/).setInputFiles({
    name: 'copy.json',
    mimeType: 'application/json',
    buffer: await readFile(file),
  });
  await page.getByRole('button', { name: 'Restore E2E restored amplifier' }).click();
  await expect(page.getByText('1 done, 0 not restored.')).toBeVisible();
  expect(await draftOf(id)).toEqual(snapshot);
  await page.getByRole('link', { name: 'E2E restored amplifier' }).click();
  await expect(page.getByRole('textbox', { name: 'Article text' })).toContainText('About the amplifier');
});

test('an item in the trash is left out of the button for all, and comes back with its own', async ({ page }) => {
  const { kind, id, snapshot } = item('news', 'letter');
  const { error } = await db
    .from('content_items')
    .insert({ id, kind, draft: snapshot, trashed_at: new Date().toISOString() });
  if (error) throw error;

  await page.goto('/status/restore');
  await openCopy(page, [{ kind, id, isPublic: false, snapshot }]);
  await expect(page.getByText('In the trash.')).toBeVisible();
  await expect(page.getByRole('button', { name: /that (is|are) deleted/ })).toHaveCount(0);
  await page.getByRole('button', { name: 'Restore E2E restored letter' }).click();
  await expect(page.getByText('Restored as a draft.')).toBeVisible();
  const { data } = await db.from('content_items').select('trashed_at').eq('id', id).single();
  expect(data?.trashed_at).toBeNull();
});

test('a file that is not a copy is refused', async ({ page }) => {
  await page.goto('/status/restore');
  await page
    .getByLabel(/^File/)
    .setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(page.getByText(/This file is not a copy/)).toBeVisible();
});
