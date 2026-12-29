import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;
const text = (value: string) =>
  JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }] });

test.use({ storageState: SESSION_FILE });

test('About keeps text typed mid-sentence and a code block, in the editor and in public', async ({ page, browser }) => {
  const { error } = await serviceClient()
    .from('about_content')
    .update({ intro: text('Hello world') })
    .eq('id', 1);
  if (error) throw error;
  await page.goto('/about');
  const editor = page.getByRole('region', { name: 'Introduction' }).locator('.tiptap');
  await editor.click();
  // The editor learns about a moved cursor from an event that follows the key press, so press at the
  // speed of a held key. Faster presses overtake that event and the cursor falls back.
  const move = async (key: string) => {
    await page.keyboard.press(key);
    await page.waitForTimeout(30);
  };
  await move('Home');
  for (let step = 0; step < 5; step += 1) await move('ArrowRight');
  await page.keyboard.type(', brave new', { delay: 20 });
  await expect(editor).toHaveText('Hello, brave new world');
  await move('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('``` ');
  await page.keyboard.type('int main() {}');
  await expect(editor.locator('pre')).toHaveText('int main() {}');
  await page.getByRole('button', { name: /^save/i }).first().click();
  await expect(page.getByRole('status').filter({ hasText: /saved/i }).first()).toBeVisible();

  await page.reload();
  await expect(editor.locator('p').first()).toHaveText('Hello, brave new world');
  await expect(editor.locator('pre')).toHaveText('int main() {}');
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(publicUrl('/about'));
  await expect(visitor.getByText('Hello, brave new world')).toBeVisible();
  await expect(visitor.locator('pre.rich-text-code')).toHaveText('int main() {}');
});

test('a Career summary can be edited and saved', async ({ page }) => {
  const { error } = await serviceClient()
    .from('experiences')
    .update({ summary: 'Before' })
    .like('summary', '%Built sensor boards.%');
  if (error) throw error;
  await page.goto('/career');
  const editor = page.getByRole('group', { name: 'Summary' }).locator('.tiptap');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Built sensor boards.');
  await page.getByRole('button', { name: /^save/i }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();
  const { data } = await serviceClient().from('experiences').select('id').like('summary', '%Built sensor boards.%');
  expect(data).toHaveLength(1);
});
