import { randomUUID } from 'node:crypto';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const mark = randomUUID().slice(0, 8);
const project = { id: randomUUID(), title: `Walker ${mark}`, slug: `walker-${mark}`, destination: 'projects' };
const thread = { id: randomUUID(), title: `Training ${mark}`, slug: `training-${mark}`, destination: 'journey' };
const reactions = (thread_id: string, value: number, count: number) =>
  Array.from({ length: count }, () => ({ thread_id, value, visitor_hash: randomUUID() }));
const comment = (thread_id: string, status: string) => ({
  thread_id,
  status,
  visitor_hash: mark,
  request_id: randomUUID(),
  author_name: 'Reader',
  body: `Words about ${mark}`,
});

test.use({ storageState: SESSION_FILE });

test.beforeAll(async () => {
  const added = [
    await db.from('threads').insert([project, thread].map((page) => ({ ...page, status: 'published' }))),
    await db.from('entry_reactions').insert([...reactions(project.id, 1, 2), ...reactions(thread.id, 1, 3)]),
    await db.from('entry_reactions').insert(reactions(project.id, -1, 1)),
    await db.from('entry_comments').insert([comment(project.id, 'published'), comment(project.id, 'pending')]),
  ];
  for (const { error } of added) if (error) throw error;
});
test.afterAll(async () => {
  const { error } = await db.from('threads').delete().in('id', [project.id, thread.id]);
  if (error) throw error;
});

test('every comment names its page, and the pages can be compared', async ({ page }) => {
  await page.goto('/comments');
  const written = page.getByRole('listitem').filter({ hasText: `Words about ${mark}` });
  await expect(written).toHaveCount(2);
  await expect(written.first()).toContainText(`Project: ${project.title}`);
  await expect(written.first().getByRole('link', { name: project.title })).toHaveAttribute(
    'href',
    `https://fadialhazim.com/projects/${project.slug}`,
  );

  await page.getByRole('button', { name: 'Likes and comments by page' }).click();
  const rowOf = (title: string) => page.getByRole('row').filter({ hasText: title });
  await expect(rowOf(project.title).getByRole('cell')).toHaveText(['2', '1', '1+ 1 waiting']);
  await expect(rowOf(thread.title).getByRole('cell')).toHaveText(['3', '0', '0']);
  await page.getByRole('button', { name: 'Likes', exact: true }).click();
  await expect(page.getByRole('columnheader', { name: 'Likes', exact: true })).toHaveAttribute(
    'aria-sort',
    'descending',
  );
  const ours = page.getByRole('rowheader').filter({ hasText: mark });
  await expect(ours).toContainText([thread.title, project.title]);

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('comments on a thread are closed and opened', async ({ page }) => {
  const isOpen = async () =>
    (await db.from('threads').select('comments_enabled').eq('id', thread.id).single()).data?.comments_enabled;
  await page.goto(`/threads/${thread.id}`);
  const allow = page.getByLabel('Allow comments');
  await expect(allow).toBeChecked();
  await allow.uncheck();
  await page.getByRole('button', { name: 'Save thread' }).click();
  await expect(page.locator('.admin-save-notice')).toContainText('Saved.');
  expect(await isOpen()).toBe(false);
  await page.reload();
  await expect(allow).not.toBeChecked();
});

test('comments on a project are closed when it is published', async ({ page }) => {
  await page.goto(`/content/project/${project.id}`);
  await page.getByLabel(/^Summary/).fill('A robot that walks.');
  await page.getByLabel(/^Area/).fill('Robotics');
  await page.getByLabel(/^Started/).fill('2026-01-01');
  await page.getByLabel(/^Technologies/).fill('C');
  await page.getByLabel('Allow comments').uncheck();
  await expect(page.getByText('All changes saved')).toBeVisible();
  await page
    .getByRole('button', { name: /^Publish/ })
    .first()
    .click();
  await expect
    .poll(async () => (await db.from('threads').select('comments_enabled').eq('id', project.id).single()).data)
    .toEqual({ comments_enabled: false });
});
