import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('content_items').delete().like('draft->>title', 'E2E%'),
    await db.from('content_items').delete().like('draft->>title', 'Version 9.%'),
    await db.from('project_dev_logs').delete().like('slug', 'version-9-%'),
    await db.from('threads').delete().like('slug', 'e2e-workshop%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

const saved = (page: Page) => expect(page.getByText('All changes saved')).toBeVisible();

test('a project is made, gets a log and a release, and says where it stands', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/projects');
  await page.getByRole('button', { name: 'New project' }).click();
  await expect(page.locator('.admin-topbar')).toContainText('Projects');
  await expect(page.getByRole('button', { name: '← Projects' })).toBeVisible();
  await page.getByLabel('Title', { exact: true }).fill('E2E workshop');
  await page.getByRole('button', { name: 'Details' }).click();
  await page.getByLabel(/^Summary/).fill('A project for the test.');
  await page.getByLabel(/^Area/).fill('Testing');
  await page.getByLabel(/^Technologies/).fill('TypeScript');
  await page.getByLabel(/^GitHub repository/).fill('https://github.com/example/workshop/');
  await expect(page.getByLabel(/^GitHub repository/)).toHaveValue('example/workshop');
  await saved(page);
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published.')).toBeVisible();
  await page.getByRole('button', { name: '← Project' }).click();
  await expect(page.getByRole('heading', { name: 'E2E workshop' })).toBeVisible();

  await page.getByLabel('Stage').selectOption('Being built');
  await page.getByLabel(/^What comes next/).fill('A first version');
  await page.route('**/publish', (route) => route.abort(), { times: 1 });
  await page.getByRole('button', { name: 'Save and publish' }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await page.getByRole('button', { name: 'Save and publish' }).click();
  await expect(page.getByRole('button', { name: 'Save and publish' })).toBeDisabled();
  await expect(page.getByText('Saved. Visitors see it now.')).toBeVisible();
  const { data } = await db.from('threads').select('project_stage,project_milestone').eq('slug', 'e2e-workshop');
  expect(data).toEqual([{ project_stage: 'building', project_milestone: 'A first version' }]);

  await page.getByRole('button', { name: 'New log' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E first log');
  await saved(page);
  await page.getByRole('button', { name: '← Project' }).click();
  const entries = page.getByRole('region', { name: 'Logs and releases' });
  await expect(entries.getByRole('link', { name: /E2E first log/ })).toContainText('Draft');

  await page.getByRole('button', { name: 'New release' }).click();
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByRole('alert').first()).toBeVisible();
  await page.getByLabel(/^Version/).fill('9.1.0');
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('Version 9.1.0');
  await page.getByLabel('Change 1', { exact: true }).fill('A timer that keeps counting');
  await page.getByLabel('Change 1', { exact: true }).press('Enter');
  await page.keyboard.type('A bell');
  await page.getByLabel('Kind of change 2').selectOption('Fixed');
  await expect(page.getByLabel('Change 2', { exact: true })).toHaveValue('A bell');
  await saved(page);
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(page.getByText('Published.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Change 2', { exact: true })).toHaveValue('A bell');

  await page.getByRole('button', { name: '← Project' }).click();
  await expect(entries.getByRole('link', { name: /Version 9\.1\.0/ })).toContainText('Release');
  await expect(page.getByRole('definition').filter({ hasText: '9.1.0' })).toBeVisible();
  await entries.getByRole('button', { name: 'Logs' }).click();
  await expect(entries.getByRole('link')).toHaveCount(1);
});
