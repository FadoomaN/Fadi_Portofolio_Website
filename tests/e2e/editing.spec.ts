import { expect, test, type Page } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;
const text = (value: string) => JSON.stringify({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: value }] }] });

test.use({ storageState: SESSION_FILE });

function answerDialogs(page: Page, accept: boolean) {
  const messages: string[] = [];
  page.removeAllListeners('dialog');
  page.on('dialog', (dialog) => { messages.push(dialog.message()); return accept ? dialog.accept() : dialog.dismiss(); });
  return messages;
}

test('About keeps text typed mid-sentence and a code block, in the editor and in public', async ({ page, browser }) => {
  const { error } = await serviceClient().from('about_content').update({ intro: text('Hello world') }).eq('id', 1);
  if (error) throw error;
  await page.goto('/about');
  const editor = page.locator('.about-settings-field .tiptap');
  await editor.click();
  // The editor learns about a moved cursor from an event that follows the key press, so press at the
  // speed of a held key. Faster presses overtake that event and the cursor falls back.
  const move = async (key: string) => { await page.keyboard.press(key); await page.waitForTimeout(30); };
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

test('unsaved News text survives another panel, Back and closing', async ({ page }) => {
  await page.goto('/profile');
  await page.getByRole('button', { name: /news/i }).first().click();
  await expect(page).toHaveURL(/\/news$/);
  await page.getByRole('button', { name: '+ New post' }).click();
  const title = page.getByLabel('Title');
  await title.fill('Not saved yet');

  const messages = answerDialogs(page, false);
  await page.getByRole('button', { name: /career/i }).first().click();
  await expect.poll(() => messages.length).toBe(1);
  await page.evaluate(() => history.back());
  await expect.poll(() => messages.length).toBe(2);
  await expect(page).toHaveURL(/\/news$/);
  await expect(title).toHaveValue('Not saved yet');

  answerDialogs(page, true);
  await page.getByRole('button', { name: /career/i }).first().click();
  await expect(page).toHaveURL(/\/career$/);
});

test('an archived project stays archived after an edit', async ({ page }) => {
  const service = serviceClient();
  await service.from('threads').delete().eq('slug', 'e2e-archived');
  const { error } = await service.from('threads')
    .insert({ title: 'Archived robot', slug: 'e2e-archived', destination: 'projects', status: 'archived' });
  if (error) throw error;
  await page.goto('/threads/projects');
  await page.getByText('Archived robot').click();
  await page.locator('.project-admin-essentials').getByLabel('Title', { exact: true }).fill('Archived robot 2');
  await page.getByRole('button', { name: 'SAVE PROJECT' }).click();
  await expect(page.getByRole('status').filter({ hasText: /^SAVED$/ })).toBeVisible();
  const { data } = await service.from('threads').select('title,status').eq('slug', 'e2e-archived').single();
  expect(data).toEqual({ title: 'Archived robot 2', status: 'archived' });
});

test('a Career summary can be edited and saved', async ({ page }) => {
  const { error } = await serviceClient().from('experiences').update({ summary: 'Before' }).like('summary', '%Built sensor boards.%');
  if (error) throw error;
  await page.goto('/career');
  const editor = page.locator('.admin-experience-summary .tiptap');
  await editor.click();
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.type('Built sensor boards.');
  await page.getByRole('button', { name: /^save/i }).first().click();
  await expect(page.getByRole('status').filter({ hasText: 'visible on the Experience page' })).toBeVisible();
  const { data } = await serviceClient().from('experiences').select('id').like('summary', '%Built sensor boards.%');
  expect(data).toHaveLength(1);
});
