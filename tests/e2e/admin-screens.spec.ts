import { expect, test } from './fixtures';
import { OWNER, SESSION_FILE, serviceClient, signIn } from './owner';
import { totp } from './totp';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;

test.describe('signed in', () => {
  test.use({ storageState: SESSION_FILE });

  test('the overview shows a draft and an unread message, and leads to both', async ({ page }) => {
    const db = serviceClient();
    await db.from('contact_messages').delete().like('subject', 'E2E %');
    const { error } = await db.from('contact_messages').insert({ name: 'Visitor', email: 'visitor@example.test', subject: 'E2E overview', message: 'Hello from the overview test.' });
    if (error) throw error;
    await page.goto('/');
    await page.getByRole('button', { name: 'News post' }).click();
    await page.getByLabel('Title', { exact: true }).fill('E2E unfinished');
    await expect(page.getByText('All changes saved')).toBeVisible();
    const duplicate = page.getByRole('button', { name: 'Duplicate' });
    await page.getByRole('button', { name: 'More ▾' }).click();
    await expect(duplicate).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(duplicate).toHaveCount(0);

    await page.getByRole('link', { name: 'Overview' }).click();
    await expect(page.getByRole('region', { name: 'Unfinished' }).getByRole('link', { name: /E2E unfinished/ })).toBeVisible();
    await page.getByRole('link', { name: 'E2E overview from Visitor' }).click();
    await expect(page).toHaveURL(/\/messages$/);
    await expect(page.getByRole('button', { name: /E2E overview/ })).toBeVisible();
    await db.from('contact_messages').delete().like('subject', 'E2E %');
    await db.from('content_items').delete().like('draft->>title', 'E2E%');
  });

  test('the focus point of an About image is set with a click or the keyboard, and reaches visitors', async ({ page, browser }) => {
    const db = serviceClient();
    const { data, error } = await db.from('about_sections').insert({
      about_id: 1, label: 'E2E', heading: 'E2E picture', body: '', media_reference: '/fadi-gray-suit.jpg', media_alt: 'E2E portrait',
      media_position: 'left', media_shape: 'landscape', sort_order: 99,
    }).select('id').single();
    if (error) throw error;
    try {
      await page.goto('/about');
      await page.getByRole('button', { name: 'E2E picture', exact: true }).click();
      const image = page.locator('.image-focus-whole');
      const { width, height } = (await image.boundingBox())!;
      await image.click({ position: { x: width * 0.25, y: height * 0.1 } });
      const fromLeft = page.getByLabel(/^Focus point from the left/);
      await expect(fromLeft).toHaveValue('25');
      await fromLeft.focus();
      await page.keyboard.press('ArrowRight');
      await page.getByRole('button', { name: 'Save About' }).click();
      await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();

      const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
      await visitor.goto(publicUrl('/about'));
      await expect(visitor.getByAltText('E2E portrait')).toHaveCSS('object-position', '26% 10%');
    } finally {
      await db.from('about_sections').delete().eq('id', data.id);
    }
  });

  test('on a phone the menu opens, leads to a page and closes', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const link = page.getByRole('link', { name: 'Career' });
    await expect(link).toBeHidden();
    await page.getByRole('button', { name: 'Menu' }).click();
    await link.click();
    await expect(page.getByRole('heading', { name: 'Career', level: 1 })).toBeVisible();
    await expect(link).toBeHidden();
  });
});

test('a second authenticator can be added, and a wrong code is refused', async ({ page }) => {
  await signIn(page);
  await page.goto('/security');
  const section = page.getByRole('region', { name: 'Authenticator apps' });
  const add = section.getByRole('button', { name: 'Add an authenticator' });
  const qr = section.getByRole('img', { name: 'QR code' });
  // Neither one that was cancelled nor one that a reload cut off is in the way of the next.
  await add.click();
  await section.getByRole('button', { name: 'Cancel' }).click();
  await add.click();
  await expect(qr).toBeVisible();
  await page.reload();
  await add.click();
  const secret = (await section.locator('code').textContent())!;
  const code = section.getByLabel('Code from the app');
  try {
    await code.fill(totp(secret, 0));
    await section.getByRole('button', { name: 'Confirm' }).click();
    await expect(section.getByRole('alert')).not.toBeEmpty();
    await code.fill(totp(secret));
    await section.getByRole('button', { name: 'Confirm' }).click();
    await expect(section.getByRole('status')).toHaveText('The authenticator works from now on.');
    await expect(section.getByRole('listitem')).toHaveCount(2);
  } finally {
    const { auth } = serviceClient();
    const owner = (await auth.admin.listUsers()).data.users.find(({ email }) => email === OWNER.email)!;
    const { data } = await auth.admin.mfa.listFactors({ userId: owner.id });
    for (const { id } of data?.factors.filter(({ friendly_name: name }) => name?.startsWith('Portfolio admin')) ?? []) await auth.admin.mfa.deleteFactor({ id, userId: owner.id });
  }
});
