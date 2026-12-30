import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;
const text = (value: string) =>
  JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }] });

/** The editing area holds the editor that it belongs to. */
type WithEditor = HTMLElement & { editor: { state: { selection: { head: number } } } };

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
  // The editor learns about a moved cursor from an event that follows the key press. Typing before that
  // event puts the text where the cursor was, so wait until the editor knows the new place.
  const cursor = () => editor.evaluate((element: WithEditor) => element.editor.state.selection.head);
  const move = async (key: string, place: number) => {
    await page.keyboard.press(key);
    await expect.poll(cursor).toBe(place);
  };
  await move('Home', 1);
  for (let step = 1; step <= 5; step += 1) await move('ArrowRight', 1 + step);
  await page.keyboard.type(', brave new', { delay: 20 });
  await expect(editor).toHaveText('Hello, brave new world');
  await move('End', 1 + 'Hello, brave new world'.length);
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
