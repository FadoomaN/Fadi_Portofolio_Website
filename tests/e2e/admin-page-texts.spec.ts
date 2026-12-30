import { SITE_TEXTS } from '../../lib/page-texts';
import { expect, test } from './fixtures';
import { SESSION_FILE } from './owner';

test.use({ storageState: SESSION_FILE });

test('a page keeps its own words until the owner writes others', async ({ page }) => {
  const journey = page.getByRole('region', { name: 'Journey' });
  const heading = journey.getByLabel('Heading', { exact: true });
  const save = async () => {
    await page.getByRole('button', { name: 'Save texts' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  };
  const publicHeading = async () => {
    await page.goto('http://127.0.0.1:3111/journey');
    return page.getByRole('heading', { level: 1 });
  };

  await page.goto('/texts');
  await expect(heading).toHaveAttribute('placeholder', SITE_TEXTS.journey.heading);
  await heading.fill('E2E my way');
  await save();
  await page.reload();
  await expect(heading).toHaveValue('E2E my way');
  await expect(await publicHeading()).toHaveText('E2E my way.');

  await page.goto('/texts');
  await heading.fill('');
  await save();
  await expect(await publicHeading()).toHaveText(`${SITE_TEXTS.journey.heading}.`);
});
