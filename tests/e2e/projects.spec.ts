import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const slug = 'e2e-project';
const publicPage = `http://127.0.0.1:3111/projects/${slug}`;

test.use({ storageState: SESSION_FILE });

test.beforeEach(async () => {
  const { error } = await serviceClient().from('threads').delete().eq('slug', slug);
  if (error) throw error;
});

test('a project and its dev log survive editing and reach visitors', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const essentials = page.locator('.project-admin-essentials');
  const field = (name: string) => essentials.getByLabel(name, { exact: true });
  const saved = page.getByRole('status').filter({ hasText: /^Saved/ });

  await page.goto('/threads');
  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  await page.getByRole('button', { name: '+ NEW PROJECT' }).click();
  await field('Title').fill('Test robot');
  await field('Slug').fill(slug);
  await page.getByRole('button', { name: '+ DIVIDER' }).click();
  // The save button stays in view, also at the top of a long project.
  await expect(page.getByRole('button', { name: 'Save project' })).toBeInViewport();
  await page.getByRole('button', { name: 'Save project' }).click();
  await expect(saved).toBeVisible();
  expect((await visitor.goto(publicPage))?.status()).toBe(404);

  // Details that the editor does not show must outlive an edit.
  const service = serviceClient();
  const hidden = {
    project_license: 'MIT', project_team: 'Two people', project_milestone: 'First walk',
    live_url: 'https://example.test/', featured: true, sort_order: 7,
  };
  const stored = await service.from('threads').update(hidden).eq('slug', slug).select('id').single();
  if (stored.error) throw stored.error;

  await essentials.locator('label', { hasText: /^Visibility/ }).locator('select').selectOption('published');
  await page.getByRole('button', { name: 'Publish project' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Not published yet' })).toBeVisible();

  await field('Description').fill('It walks on two legs.');
  await field('Version').fill('1.0');
  await field('Domain').fill('Robotics');
  await field('Started').fill('2026-01-31');
  await field('Stack').fill('C, STM32');
  await page.getByRole('button', { name: 'Publish project' }).click();
  await expect(saved).toBeVisible();

  await page.getByRole('button', { name: '+ NEW DEV LOG' }).click();
  const log = page.locator('.project-admin-log-form');
  await log.getByLabel('Title', { exact: true }).first().fill('First steps');
  await log.getByLabel('Slug', { exact: true }).fill('first-steps');
  await log.getByLabel('Summary').fill('Balanced for ten seconds.');
  await log.getByLabel('Visibility').selectOption('published');
  await log.getByRole('button', { name: 'Save dev log' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Dev log saved' })).toBeVisible();

  const after = await service.from('threads')
    .select('project_license,project_team,project_milestone,live_url,featured,sort_order').eq('slug', slug).single();
  expect(after.data).toEqual(hidden);
  const blocks = await service.from('project_blocks').select('type').eq('project_id', stored.data.id);
  expect(blocks.data).toEqual([{ type: 'divider' }]);

  expect((await visitor.goto(publicPage))?.status()).toBe(200);
  await expect(visitor).toHaveTitle('Test robot — Projects — Fadi Al Hazim');
  await expect(visitor.getByRole('heading', { name: 'Test robot' }).first()).toBeVisible();
  expect((await visitor.goto(`${publicPage}/devlog/first-steps`))?.status()).toBe(200);
  await expect(visitor.getByRole('heading', { name: 'First steps' }).first()).toBeVisible();

  await page.getByRole('button', { name: 'Delete project' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete this project?' });
  const confirm = dialog.getByRole('button', { name: 'Delete permanently' });
  await expect(confirm).toBeDisabled();
  await dialog.getByLabel('Type the title to confirm').fill('Test robot');
  await confirm.click();
  await expect(page.getByRole('status').filter({ hasText: 'were deleted' })).toBeVisible();
  expect((await visitor.goto(publicPage))?.status()).toBe(404);
});
