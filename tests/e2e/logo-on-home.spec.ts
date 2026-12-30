import { expect, test } from './fixtures';
import { serviceClient } from './owner';

test.use({ baseURL: 'http://127.0.0.1:3111' });

test('a chosen logo lies on the large processor in place of the letters', async ({ page }) => {
  const settings = () => serviceClient().from('site_settings');
  const picture = page.locator('section[aria-labelledby="hero-name"] img');
  const { data } = await settings().select('value').eq('name', 'site').single();
  await page.goto('/');
  await expect(picture).toHaveCount(1);
  await expect(picture).not.toHaveAttribute('src', /processor-blank/);
  try {
    const logo = { src: '/favicon.svg', followsTheme: false };
    const { error } = await settings()
      .update({ value: { ...data!.value, logo } })
      .eq('name', 'site');
    expect(error).toBeNull();
    await page.goto('/');
    await expect(picture).toHaveCount(2);
    await expect(picture.first()).toHaveAttribute('src', /processor-blank/);
    await expect(picture.last()).toHaveAttribute('src', '/favicon.svg');
  } finally {
    await settings().update({ value: data!.value }).eq('name', 'site');
  }
});
