import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const db = serviceClient();
const ids = { thread: randomUUID(), story: randomUUID(), entry: randomUUID() };

test.use({ storageState: SESSION_FILE });

async function clean() {
  for (const { error } of [
    await db.from('threads').delete().like('slug', 'e2e-upkeep%'),
    await db.from('journey_categories').delete().like('name', 'E2E%'),
    await db.from('contact_messages').delete().like('subject', 'E2E%'),
    await db.from('admin_notes').delete().like('text', 'E2E%'),
    await db.from('content_items').delete().like('draft->>title', 'E2E%'),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

const must = async (query: PromiseLike<{ error: unknown }>) => {
  const { error } = await query;
  if (error) throw error;
};
/** Holds back the answers to changes, so that the page can be used before they arrive. */
const slowChanges = (page: Page, path: string) =>
  page.route(`**${path}*`, async (route) => {
    if (route.request().method() === 'PATCH') await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
const notice = (page: Page, text: string) => expect(page.getByRole('status').filter({ hasText: text })).toBeVisible();

/** Publishes a story with one comment, as if a visitor had written it. */
async function addComment(body: string, status: 'published' | 'pending') {
  await must(
    db
      .from('threads')
      .insert({ id: ids.thread, title: 'E2E thread', slug: 'e2e-upkeep', destination: 'journey', status: 'published' }),
  );
  await must(
    db
      .from('thread_subthreads')
      .insert({ id: ids.story, thread_id: ids.thread, title: 'E2E story', slug: 'story', status: 'published' }),
  );
  await must(
    db.from('thread_entries').insert({
      id: ids.entry,
      thread_id: ids.thread,
      subthread_id: ids.story,
      title: 'E2E story',
      published_on: '2026-01-01',
      status: 'published',
    }),
  );
  await must(
    db.from('entry_comments').insert({
      entry_id: ids.entry,
      request_id: randomUUID(),
      author_name: 'E2E visitor',
      body,
      status,
      visitor_hash: 'e'.repeat(64),
    }),
  );
}
const storedComments = async () =>
  (await db.from('entry_comments').select('status,seen_at').eq('entry_id', ids.entry)).data;

test('a new comment is on the overview, and can be hidden and deleted', async ({ page }) => {
  await addComment('What a story', 'published');
  await page.goto('/');
  await page.getByRole('link', { name: /E2E visitor on E2E story: What a story/ }).click();
  const comment = page.getByRole('listitem').filter({ hasText: 'What a story' });
  await expect(comment.getByText('New', { exact: true })).toBeVisible();
  await expect.poll(async () => (await storedComments())?.[0].seen_at).not.toBeNull();
  await slowChanges(page, '/api/admin/comments');
  await page.route('**/api/admin/comments?state=hidden*', async (route) => {
    await hidden;
    await route.continue();
  });
  const hidden = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await comment.getByRole('button', { name: 'Hide' }).click();
  await page.getByRole('button', { name: 'Hidden', exact: true }).click();
  await hidden;
  await notice(page, 'Hidden.');
  expect((await storedComments())?.[0].status).toBe('rejected');
  await page.getByRole('button', { name: 'Visible', exact: true }).click();
  await expect(comment).toHaveCount(0);
  await page.getByRole('button', { name: 'Hidden', exact: true }).click();
  await comment.getByRole('button', { name: 'Delete comment' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await notice(page, 'Deleted.');
  expect(await storedComments()).toEqual([]);
});

test('a waiting comment is let through', async ({ page }) => {
  await addComment('Look at my shop', 'pending');
  await page.goto('/comments');
  await page.getByRole('button', { name: 'Waiting', exact: true }).click();
  const comment = page.getByRole('listitem').filter({ hasText: 'Look at my shop' });
  await expect(comment.getByText('Waits for you')).toBeVisible();
  await comment.getByRole('button', { name: 'Let it through' }).click();
  await notice(page, 'Visitors see the comment.');
  await expect(comment.getByText('Waits for you')).toHaveCount(0);
  await expect(comment.getByRole('button', { name: 'Hide' })).toBeVisible();
  expect((await storedComments())?.[0].status).toBe('published');
});

test('the rules for comments are saved, and the change is in the activity list', async ({ page }) => {
  await must(db.from('comment_rules').update({ hold_all: false, hold_links: false, words: [] }).eq('id', 1));
  await page.goto('/comments');
  await page.getByRole('button', { name: 'Rules' }).click();
  const words = page.getByLabel(/^Comments with one of these words/);
  await words.fill('typed by mistake');
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(words).toHaveValue('');
  await words.pressSequentially('casino\nfree money\n');
  await expect(words).toHaveValue('casino\nfree money\n');
  await page.getByLabel('Comments with a link').check();
  await page.getByRole('button', { name: 'Save rules' }).click();
  await notice(page, 'Saved.');
  await page.reload();
  await expect(words).toHaveValue('casino\nfree money');
  await expect(page.getByLabel('Comments with a link')).toBeChecked();
  await page.getByLabel('Every comment').check();
  await expect(words).toHaveCount(0);

  page.on('dialog', (dialog) => dialog.accept());
  await page.goto('/status');
  await page.getByRole('link', { name: 'Activity' }).click();
  await expect(page.getByRole('heading', { name: 'Activity' })).toBeVisible();
  await page.getByRole('listitem').getByRole('link', { name: 'Rules for comments' }).first().click();
  await expect(page.getByRole('heading', { name: 'Rules for comments' })).toBeVisible();
  await must(db.from('comment_rules').update({ hold_all: false, hold_links: false, words: [] }).eq('id', 1));
});

test('messages are found, archived and brought back', async ({ page }) => {
  const message = { name: 'Visitor', email: 'visitor@example.test', message: 'Hello from the upkeep test.' };
  await must(
    db.from('contact_messages').insert([
      { ...message, subject: 'E2E apple' },
      { ...message, subject: 'E2E pear' },
    ]),
  );
  await page.goto('/messages');
  const apple = page.getByRole('button', { name: /E2E apple/ });
  const pear = page.getByRole('button', { name: /E2E pear/ });
  await expect(pear).toBeVisible();
  await page.getByLabel('Search messages').fill('apple');
  await expect(pear).toHaveCount(0);
  await apple.click();
  await page.getByRole('button', { name: 'Archive', exact: true }).last().click();
  await expect(apple).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Which messages' }).getByRole('button', { name: 'Archive' }).click();
  await apple.click();
  await page.getByRole('button', { name: 'Move to the inbox' }).click();
  await page.getByRole('button', { name: 'Inbox', exact: true }).click();
  await apple.click();
  await page.getByRole('button', { name: 'Mark as unread' }).click();
  await expect(apple).toHaveAccessibleName(/Unread/);
});

test('a message that is marked as read while the archive opens leaves the archive as it is', async ({ page }) => {
  const message = { name: 'Visitor', email: 'visitor@example.test', message: 'Hello from the upkeep test.' };
  await must(
    db.from('contact_messages').insert([
      { ...message, subject: 'E2E unread', status: 'new' },
      { ...message, subject: 'E2E old', status: 'archived' },
    ]),
  );
  await page.goto('/messages');
  await slowChanges(page, '/api/admin/contact-messages');
  // The archive is held back as well, so that the answer arrives while there is no list.
  await page.route('**/api/admin/contact-messages?state=archived*', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });
  const read = page.waitForResponse((response) => response.request().method() === 'PATCH');
  await page.getByRole('button', { name: /E2E unread/ }).click();
  await page.getByRole('navigation', { name: 'Which messages' }).getByRole('button', { name: 'Archive' }).click();
  await read;
  await expect(page.getByRole('button', { name: /E2E old/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /E2E unread/ })).toHaveCount(0);
});

test('a note is written, pinned, kept from an older tab, and deleted', async ({ page, context }) => {
  await page.goto('/notes');
  await page.getByRole('button', { name: 'New note' }).click();
  await page.getByRole('textbox', { name: 'New note' }).fill('E2E buy a servo');
  await page.getByLabel('Keep at the top').check();
  await page.getByRole('button', { name: 'Save note' }).click();
  await notice(page, 'Saved.');

  const other = await context.newPage();
  await other.goto('/notes');
  await other.getByRole('textbox', { name: 'Note', exact: true }).fill('E2E buy two servos');
  await other.getByRole('button', { name: 'Save note' }).click();
  await notice(other, 'Saved.');

  await page.getByRole('textbox', { name: 'Note', exact: true }).fill('E2E buy three servos');
  await page.getByRole('button', { name: 'Save note' }).click();
  await page.getByRole('button', { name: 'Use the other version' }).click();
  await expect(page.getByRole('textbox', { name: 'Note', exact: true })).toHaveValue('E2E buy two servos');

  await must(db.from('admin_notes').delete().like('text', 'E2E%'));
  await page.getByRole('textbox', { name: 'Note', exact: true }).fill('E2E buy four servos');
  await page.getByRole('button', { name: 'Save note' }).click();
  await expect(page.getByText('This note was deleted somewhere else.')).toBeVisible();
  await page.getByRole('button', { name: 'Save note' }).click();
  await notice(page, 'Saved.');
  await page.getByRole('button', { name: 'Delete note' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await notice(page, 'Deleted.');
  expect((await db.from('admin_notes').select('id').like('text', 'E2E%')).data).toEqual([]);
});

test('a category is added, renamed with its threads, sorted and deleted', async ({ page }) => {
  await must(
    db.from('threads').insert({ title: 'E2E thread', slug: 'e2e-upkeep', destination: 'journey', status: 'draft' }),
  );
  await page.goto('/threads');
  await page.getByRole('button', { name: 'Categories' }).click();
  for (const name of ['E2E robots', 'E2E spare']) {
    await page.getByLabel('New category').fill(name);
    await page.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(page.getByRole('button', { name: `Rename ${name}` })).toBeVisible();
  }
  await must(db.from('threads').update({ category: 'E2E robots' }).eq('slug', 'e2e-upkeep'));
  await page.reload();
  await expect(page.getByText('E2E robots 1 thread', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Rename E2E robots' }).click();
  await page.getByLabel('New name for E2E robots').fill('E2E machines');
  await page.getByRole('button', { name: 'Rename', exact: true }).click();
  await notice(page, 'Renamed, also in its threads.');
  await page.getByRole('button', { name: 'Move E2E spare up' }).click();
  await expect(async () => {
    const { data } = await db.from('journey_categories').select('name').order('sort_order').like('name', 'E2E%');
    expect(data?.map(({ name }) => name)).toEqual(['E2E spare', 'E2E machines']);
  }).toPass();
  const spare = page.getByRole('listitem').filter({ hasText: 'E2E spare' });
  await spare.getByRole('button', { name: 'Delete category' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(spare).toHaveCount(0);
  await page.getByRole('button', { name: 'Back to threads' }).click();
  await expect(page.getByRole('link', { name: /E2E thread/ })).toContainText('E2E machines');
});

test('a post is scheduled, cancelled, and deleted for good from the trash', async ({ page }) => {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await page.getByLabel('Title', { exact: true }).fill('E2E later');
  await page.getByRole('textbox', { name: 'Article text' }).click();
  await page.keyboard.type('Soon.');
  await expect(page.getByText('All changes saved')).toBeVisible();
  const id = page.url().split('/').pop()!;
  await page.getByRole('button', { name: 'More ▾' }).click();
  await page.getByRole('button', { name: 'Publish later' }).click();
  await page.getByLabel(/^Date and time/).fill('2030-05-01T12:30');
  await page.getByRole('button', { name: 'Schedule', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'E2E later is scheduled' })).toBeVisible();
  await expect(page.getByText(/becomes public on 1 May 2030, 12:30/)).toBeVisible();
  await page.getByRole('button', { name: 'Back to content' }).click();
  await expect(page.getByRole('link', { name: /E2E later/ })).toContainText('Public on 1 May 2030');
  await page.getByRole('link', { name: /E2E later/ }).click();
  await page.getByRole('button', { name: 'Cancel to edit' }).click();
  await expect(page.getByLabel('Title', { exact: true })).toHaveValue('E2E later');

  await page.getByRole('button', { name: 'More ▾' }).click();
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await page.getByRole('button', { name: 'Delete item' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page).toHaveURL(/\/content\/trash$/);
  expect((await db.from('content_items').select('id').eq('id', id)).data).toEqual([]);
});

test('system status answers, and the copy can be downloaded', async ({ page }) => {
  await page.goto('/status');
  await expect(page.getByText(/^Works, answered in \d+ ms$/)).toHaveCount(2);
  await expect(page.getByRole('region', { name: 'Services' })).toContainText('Scheduled publishing');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download a copy' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^fadialhazim-.*\.json$/);
});
