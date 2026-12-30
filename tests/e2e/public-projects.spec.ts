import { randomUUID } from 'node:crypto';
import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const projectId = randomUUID();
const slug = `robot-${projectId.slice(0, 8)}`;
const address = `${PUBLIC}/projects/${slug}`;
const LOGS = 24;
const LONG_WORD = 'Maskinvetenskapsakademin'.repeat(2);
const DAY = 24 * 60 * 60 * 1000;

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeAll(async () => {
  const db = serviceClient();
  const logs = Array.from({ length: LOGS }, (_, index) => ({
    id: randomUUID(),
    project_id: projectId,
    slug: `log-${index}`,
    title: `Log number ${index}`,
    entry_date: new Date(Date.UTC(2026, 0, 1 + index)).toISOString().slice(0, 10),
    summary: 'What happened.',
    status: 'published',
  }));
  const release = {
    ...logs[0],
    id: randomUUID(),
    slug: 'release-1',
    title: 'It walks',
    entry_date: '2026-02-01',
    kind: 'release',
    version: '1.0.0',
    share_title: 'The robot walks',
    share_description: 'The first release.',
    changes: [
      { type: 'added', text: 'Four legs' },
      { type: 'fixed', text: 'It no longer falls over' },
    ],
  };
  const draft = { ...logs[0], id: randomUUID(), slug: 'secret', title: 'Not ready', status: 'draft' };
  const project = {
    id: projectId,
    title: 'Walking robot',
    slug,
    destination: 'projects',
    status: 'published',
    description: 'It walks.',
    share_title: 'A robot on four legs',
    share_description: 'Follow how it is built.',
    project_stage: 'building',
    project_repository: 'owner/robot',
    tags: [LONG_WORD],
  };
  const results = [
    await db.from('threads').insert(project),
    await db.from('project_dev_logs').insert([...logs, draft].map(withKind)),
    await db.from('project_dev_logs').insert(release),
    await db.from('content_events').insert({
      kind: 'devlog',
      item_id: release.id,
      event: 'published',
      happened_at: new Date(Date.now() - DAY).toISOString(),
    }),
  ];
  for (const { error } of results) if (error) throw error;
});

const withKind = <T extends object>(entry: T) => ({ kind: 'log', version: null, changes: [], ...entry });

test.afterAll(async () => {
  const { error } = await serviceClient().from('threads').delete().eq('id', projectId);
  if (error) throw error;
});

const entries = (page: Page) => page.getByRole('list', { name: /^Dev logs and releases/ }).getByRole('article');

test('the overview shows the stage and what happened last', async ({ page }) => {
  await page.goto(`${PUBLIC}/projects`);
  const card = page.getByRole('article').filter({ hasText: 'Walking robot' });
  await expect(card).toContainText('Building');
  await card.getByRole('link', { name: /Released 1\.0\.0/ }).click();
  await expect(page).toHaveURL(`${address}/devlog/release-1`);
});

test('a long word in the technologies fits the smallest phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const url of [`${PUBLIC}/projects`, address]) {
    await page.goto(url);
    await expect(page.getByText(LONG_WORD).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBe(320);
  }
});

test('a project shows its releases and logs, newest first and a page at a time', async ({ page }) => {
  await page.goto(address);
  await expect(page.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    'https://github.com/owner/robot',
  );
  await expect(entries(page)).toHaveCount(20);
  await expect(entries(page).first()).toContainText('1.0.0');
  await expect(entries(page).first()).toContainText('Four legs');
  await expect(page.getByText('Not ready')).toHaveCount(0);

  await page.getByRole('link', { name: 'Older' }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await expect(entries(page).last()).toContainText('Log number 0');

  await page.getByRole('link', { name: 'Releases' }).click();
  await expect(entries(page)).toHaveCount(1);
});

test('shared links use the title and the description that the owner wrote for them', async ({ page }) => {
  const shared = (property: string) => page.locator(`meta[property="og:${property}"]`);
  await page.goto(address);
  await expect(shared('title')).toHaveAttribute('content', 'A robot on four legs');
  await expect(shared('description')).toHaveAttribute('content', 'Follow how it is built.');
  await page.goto(`${address}/devlog/release-1`);
  await expect(shared('title')).toHaveAttribute('content', 'The robot walks');
  await expect(shared('description')).toHaveAttribute('content', 'The first release.');
});

test('an entry leads to the ones around it', async ({ page }) => {
  await page.goto(`${address}/devlog/release-1`);
  await expect(page.getByRole('region', { name: 'What changed' })).toContainText('It no longer falls over');
  await page.getByRole('link', { name: `Older Log number ${LOGS - 1}` }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Log number ${LOGS - 1}`);
});

test('entries that came after the last visit are marked', async ({ page }) => {
  await page.goto(address);
  await expect(entries(page).first()).toBeVisible();
  await expect(page.getByText('new since your last visit')).toHaveCount(0);

  await page.evaluate(
    ([id, latest]) => localStorage.setItem('project-visits', JSON.stringify({ [id]: { previous: null, latest } })),
    [projectId, new Date(Date.now() - 2 * DAY).toISOString()],
  );
  await page.goto(address);
  await expect(page.getByText('1 new since your last visit')).toBeVisible();
  await expect(entries(page).first()).toContainText('New');

  // Still the same visit.
  await page.reload();
  await expect(page.getByText('1 new since your last visit')).toBeVisible();
});

test('addresses that lead nowhere are not found, and the earlier log page leads to the project', async ({ page }) => {
  for (const path of ['/devlog/secret', '/devlog/none', '?page=3', '?page=-1', '?page=x']) {
    expect((await page.goto(address + path))?.status(), path).toBe(404);
  }
  await page.goto(`${address}/devlog`);
  await expect(page).toHaveURL(address);
});
