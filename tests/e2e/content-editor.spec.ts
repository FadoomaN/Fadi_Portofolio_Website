import { expect, test, type Page, type Request } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const publicUrl = (path: string) => `http://127.0.0.1:3111${path}`;
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.use({ storageState: SESSION_FILE });

/** Removes what these tests created, so that they can run again on the same database. */
async function clean() {
  const db = serviceClient();
  for (const { error } of [
    await db.from('manual_news').delete().like('slug', 'e2e-%'),
    await db.from('project_dev_logs').delete().like('slug', 'e2e-%'),
    await db.from('threads').delete().like('slug', 'e2e-%'),
    await db.from('journey_categories').delete().like('slug', 'e2e-%'),
    await db.from('content_items').delete().like('draft->>title', 'E2E%'),
    await db.from('content_items').delete().is('draft', null),
  ])
    if (error) throw error;
}
test.beforeEach(clean);
test.afterAll(clean);

const title = (page: Page) => page.getByLabel('Title', { exact: true });
const text = (page: Page) => page.getByRole('textbox', { name: 'Article text' });
const saved = (page: Page) => expect(page.getByText('All changes saved')).toBeVisible();
const publish = async (page: Page, name = 'Publish') => {
  await page.getByRole('button', { name, exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Published.' })).toBeVisible();
};
const more = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'More ▾' }).click();
  await page.getByRole('button', { name, exact: true }).click();
};
const insert = async (page: Page, name: string) => {
  await page.getByRole('button', { name: 'Insert ▾' }).click();
  await page.getByRole('button', { name, exact: true }).click();
};

async function startNews(page: Page, name: string, body: string) {
  await page.goto('/content/news');
  await page.getByRole('button', { name: 'New news post' }).click();
  await title(page).fill(name);
  await text(page).click();
  await page.keyboard.type(body);
  await saved(page);
}

test('a post is written, reloaded, previewed, published, changed and moved to the trash', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const visit = async () => (await visitor.goto(publicUrl('/news/e2e-first-title')))?.status();

  await startNews(page, 'E2E first title', 'First body.');
  await expect(page.getByLabel(/^Address/)).toHaveValue('e2e-first-title');
  expect(await visit()).toBe(404);

  await page.reload();
  await expect(title(page)).toHaveValue('E2E first title');
  await expect(text(page)).toContainText('First body.');

  const [preview] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('button', { name: 'Preview' }).click(),
  ]);
  await expect(preview.getByRole('heading', { name: 'E2E first title' })).toBeVisible();
  await expect(preview.getByText('Only you can see this page.')).toBeVisible();
  await expect(preview.getByRole('article')).toContainText('First body.');
  await preview.close();

  await publish(page);
  expect(await visit()).toBe(200);
  await expect(visitor).toHaveTitle('E2E first title — News — Fadi Al Hazim');
  await expect(visitor.getByRole('article')).toContainText('First body.');

  // Changes stay private until they are published, and the address no longer follows the title.
  await title(page).fill('E2E second title');
  await saved(page);
  await expect(page.getByLabel(/^Address/)).toHaveValue('e2e-first-title');
  await visit();
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(/first title/i);
  await publish(page, 'Publish changes');
  await visit();
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText(/second title/i);

  await more(page, 'Move to trash');
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await expect(page.getByRole('heading', { name: /is in the trash/ })).toBeVisible();
  expect(await visit()).toBe(404);
  await page.getByRole('button', { name: 'Back to content' }).click();
  await expect(page.getByRole('link', { name: /E2E second title/ })).toHaveCount(0);
  await page.getByRole('link', { name: 'Trash' }).click();
  await page.getByRole('link', { name: /E2E second title/ }).click();
  await page.getByRole('button', { name: 'Take out of the trash' }).click();
  await expect(title(page)).toHaveValue('E2E second title');
});

test('only a change that is shared is listed as an update', async ({ page }) => {
  await startNews(page, 'E2E shared', 'First body.');
  const id = page.url().split('/').pop();
  const events = async () =>
    (await serviceClient().from('content_events').select('event').eq('item_id', id).order('happened_at')).data?.map(
      ({ event }) => event,
    );
  const share = page.getByRole('button', { name: 'Publish and share as an update' });

  await page.getByRole('button', { name: /^More/ }).click();
  await expect(share).toHaveCount(0);
  await page.keyboard.press('Escape');
  await publish(page);
  expect(await events()).toEqual(['published']);

  await title(page).fill('E2E shared, corrected');
  await saved(page);
  await publish(page, 'Publish changes');
  expect(await events()).toEqual(['published']);

  await title(page).fill('E2E shared, with news');
  await saved(page);
  await more(page, 'Publish and share as an update');
  await expect(page.getByText('Published, and shared as an update.')).toBeVisible();
  expect(await events()).toEqual(['published', 'updated']);
});

test('a project and its dev log reach visitors with every part of the article', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await page.goto('/content');
  await page.getByRole('button', { name: 'New ▾' }).click();
  await page.getByRole('button', { name: 'Project', exact: true }).click();
  await title(page).fill('E2E robot');
  await text(page).click();
  await page.keyboard.type('It walks.');
  await insert(page, 'Divider');
  await page.getByLabel('Text on the divider').fill('Hardware');
  await insert(page, 'Code');
  await page.locator('.document-section .cm-content').click();
  await page.keyboard.type('int legs = 2;');
  await page.getByLabel('File name').fill('legs.c');
  await page.getByLabel('Image to insert').setInputFiles({ name: 'board.png', mimeType: 'image/png', buffer: PNG });
  const image = page.locator('.document-section', { hasText: 'Image' });
  await image.getByLabel('Description for screen readers').fill('The control board');
  await saved(page);

  // Publishing says what is missing, at the field itself.
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'add a summary, an area and at least one technology.' }),
  ).toBeVisible();
  await expect(page.locator('.has-problem')).toContainText('Summary');
  await page.getByLabel(/^Summary/).fill('It walks on two legs.');
  await page.getByLabel(/^Area/).fill('Robotics');
  await page.getByLabel(/^Version/).fill('1.0');
  await page.getByLabel(/^Technologies/).fill('C, STM32');
  await publish(page);
  await expect(page.getByRole('link', { name: 'See the page' })).toHaveAttribute('href', /\/projects\/e2e-robot$/);

  expect((await visitor.goto(publicUrl('/projects/e2e-robot')))?.status()).toBe(200);
  await expect(visitor).toHaveTitle('E2E robot — Projects — Fadi Al Hazim');
  await expect(visitor.getByRole('list', { name: 'Made with' })).toHaveText(/C.*STM32/);
  await expect(visitor.getByText('It walks.')).toBeVisible();
  await expect(visitor.getByRole('separator')).toContainText('Hardware');
  await expect(visitor.locator('pre code')).toHaveText('int legs = 2;');
  await expect(visitor.getByAltText('The control board')).toBeVisible();

  await page.getByRole('button', { name: '← Project' }).click();
  await page.getByRole('button', { name: 'New log' }).click();
  await title(page).fill('E2E first steps');
  await expect(page.getByLabel(/^Project/).locator('option:checked')).toHaveText('E2E robot');
  await text(page).click();
  await page.keyboard.type('Balanced for ten seconds.');
  await publish(page);
  await expect(page.getByRole('link', { name: 'See the page' })).toHaveAttribute(
    'href',
    /\/projects\/e2e-robot\/devlog\/e2e-first-steps$/,
  );
  expect((await visitor.goto(publicUrl('/projects/e2e-robot/devlog/e2e-first-steps')))?.status()).toBe(200);
  await expect(visitor.getByText('Balanced for ten seconds.')).toBeVisible();
});

test('a journey thread and its story reach visitors', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const visit = async (path: string) => (await visitor.goto(publicUrl(path)))?.status();
  const save = async (name: string, notice: string) => {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('status').filter({ hasText: notice })).toBeVisible();
  };
  await page.goto('/threads');
  await page.getByRole('button', { name: 'New thread' }).click();
  await title(page).fill('E2E travels');
  await expect(page.getByLabel(/^Address/)).toHaveValue('e2e-travels');
  await page.getByLabel(/^Description/).fill('Places and people.');
  await page.getByRole('button', { name: 'New category' }).click();
  await page.getByLabel('Name of the new category').fill('E2E trips');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Category')).toHaveValue('E2E trips');
  const isRefresh = (request: Request) => request.headers().rsc === '1';
  const refreshed = page.waitForResponse((response) => isRefresh(response.request()));
  await page.route('**/*', async (route) => {
    if (isRefresh(route.request())) await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.fallback();
  });
  await save('Create thread', 'Only you can see this thread.');
  await expect(page).toHaveURL(/\/threads\/[0-9a-f-]{36}$/);
  // The answer to the refresh must not replace the form while the owner types on.
  await page.getByLabel(/^Description/).fill('Places, people and food.');
  await refreshed;
  await page.unrouteAll();
  await page.waitForTimeout(300);
  await expect(page.getByLabel(/^Description/)).toHaveValue('Places, people and food.');
  await page.getByLabel(/^Description/).fill('Places and people.');
  await save('Save thread', 'Only you can see this thread.');
  expect(await visit('/journey/e2e-travels')).toBe(404);

  await page.getByRole('button', { name: 'New story' }).click();
  await expect(title(page)).toHaveValue('');
  await title(page).fill('E2E first day');
  await expect(page.getByLabel(/^Thread/)).toHaveValue(/[0-9a-f-]{36}/);
  await expect(page.getByText('This thread is not public')).toBeVisible();
  await page.getByLabel('Image to insert').setInputFiles({ name: 'day.png', mimeType: 'image/png', buffer: PNG });
  await page
    .locator('.document-section', { hasText: 'Image' })
    .getByLabel('Description for screen readers')
    .fill('The harbour');
  await saved(page);
  const [preview] = await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('button', { name: 'Preview' }).click(),
  ]);
  await expect(preview.getByRole('heading', { name: 'E2E first day' })).toBeVisible();
  await expect(preview.locator('article').getByAltText('The harbour')).toBeVisible();
  await preview.close();
  await publish(page);
  await expect(page.getByLabel(/^Thread/)).toBeDisabled();
  expect(await visit('/journey/e2e-travels/e2e-first-day')).toBe(404);

  await page.goBack();
  await expect(page.getByRole('link', { name: /E2E first day/ })).toContainText('Public');
  await expect(page.getByText('move its stories to the trash first')).toBeVisible();
  await page.getByLabel(/^Visibility/).selectOption('published');
  await save('Save thread', 'Visitors see this version.');
  expect(await visit('/journey/e2e-travels/e2e-first-day')).toBe(200);
  await expect(visitor.locator('article').getByAltText('The harbour')).toBeVisible();
  await visit('/journey/e2e-travels');
  await expect(visitor.getByText('Places and people.')).toBeVisible();

  await page.getByRole('link', { name: /E2E first day/ }).click();
  await more(page, 'Move to trash');
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await expect(page.getByRole('heading', { name: /is in the trash/ })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: 'Delete thread' }).click();
  await page.getByRole('button', { name: 'Delete permanently' }).click();
  await expect(page.getByRole('heading', { name: 'Journey threads' })).toBeVisible();
  await expect(page.getByRole('link', { name: /E2E travels/ })).toHaveCount(0);
  expect(await visit('/journey/e2e-travels')).toBe(404);
});

test('a thread that was changed in another tab is not overwritten', async ({ page, context }) => {
  const db = serviceClient();
  const { data, error } = await db
    .from('threads')
    .insert({ title: 'E2E thread', slug: 'e2e-thread', destination: 'journey' })
    .select('id')
    .single();
  if (error) throw error;
  await page.goto(`/threads/${data.id}`);
  const other = await context.newPage();
  await other.goto(page.url());
  await other.getByLabel(/^Description/).fill('From the other tab.');
  await other.getByRole('button', { name: 'Save thread' }).click();
  await expect(other.getByRole('status').filter({ hasText: 'Saved.' })).toBeVisible();

  await page.getByLabel(/^Description/).fill('From this tab.');
  await page.getByRole('button', { name: 'Save thread' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'changed somewhere else' })).toBeVisible();
  await expect(page.getByLabel(/^Description/)).toHaveValue('From this tab.');
  const stored = await db.from('threads').select('description').eq('id', data.id).single();
  expect(stored.data?.description).toBe('From the other tab.');
});

test('details that the project page already had survive an edit, and an archived project stays archived', async ({
  page,
}) => {
  const db = serviceClient();
  const kept = {
    status: 'archived',
    category: 'Robotics',
    project_license: 'MIT',
    project_team: 'Two people',
    project_milestone: 'First walk',
    live_url: 'https://example.test/',
    featured: true,
    sort_order: 7,
  };
  const { data, error } = await db
    .from('threads')
    .insert({ ...kept, title: 'E2E old robot', slug: 'e2e-old', destination: 'projects' })
    .select('id')
    .single();
  if (error) throw error;
  await page.goto(`/content/project/${data.id}`);
  await title(page).fill('E2E old robot 2');
  await saved(page);
  const row = await db
    .from('threads')
    .select(['title', ...Object.keys(kept)].join(','))
    .eq('id', data.id)
    .single();
  expect(row.data).toEqual({ ...kept, title: 'E2E old robot' });
  const item = await db.from('content_items').select('draft').eq('id', data.id).single();
  expect(item.data?.draft.fields).toMatchObject({
    license: 'MIT',
    team: 'Two people',
    milestone: 'First walk',
    liveUrl: 'https://example.test/',
    featured: true,
    sortOrder: 7,
  });
});

test('a page from the earlier editors can go to the trash without an edit first', async ({ page }) => {
  const db = serviceClient();
  const { data, error } = await db
    .from('manual_news')
    .insert({ title: 'E2E old post', slug: 'e2e-old-post' })
    .select('id')
    .single();
  if (error) throw error;
  await page.goto(`/content/news/${data.id}`);
  await expect(page.getByText('Nothing written yet')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Preview' })).toBeEnabled();
  await more(page, 'Move to trash');
  await page.getByRole('button', { name: 'Move to trash' }).click();
  await expect(page.getByRole('heading', { name: /is in the trash/ })).toBeVisible();
});

test('text typed without a connection is kept and saved later', async ({ page, context }) => {
  await startNews(page, 'E2E offline', 'Before.');
  await context.setOffline(true);
  await page.keyboard.type(' Without a connection.');
  await expect(page.getByRole('alert').filter({ hasText: 'Your text is kept on this device.' })).toBeVisible();
  await expect(page.getByText('All changes saved')).toHaveCount(0);
  await context.setOffline(false);
  await saved(page);
  await page.reload();
  await expect(text(page)).toContainText('Before. Without a connection.');
});

test('text that never reached the server is there when the item is opened again', async ({ page }) => {
  await startNews(page, 'E2E crash', 'Before.');
  await page.route('**/draft', (route) => route.abort());
  await page.keyboard.type(' Typed just before a crash.');
  await expect(page.getByText('Not saved', { exact: true })).toBeVisible();
  page.on('dialog', (dialog) => dialog.accept());
  await page.unroute('**/draft');
  await page.reload();
  await expect(text(page)).toContainText('Before. Typed just before a crash.');
  await saved(page);
});

test('two tabs with different text lead to a choice, and both versions are kept', async ({ page, context }) => {
  await startNews(page, 'E2E tabs', 'Start.');
  const other = await context.newPage();
  await other.goto(page.url());
  await title(other).fill('E2E other tab');
  await saved(other);

  await title(page).fill('E2E this tab');
  await expect(page.getByText('This was changed somewhere else.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
  await page.route('**/set-aside', (route) => route.abort());
  await page.getByRole('button', { name: 'Continue with this text' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'The other version could not be kept.' })).toBeVisible();
  await page.unroute('**/set-aside');
  // While the chosen version loads, there is no older editor to click or type in.
  await page.route(/\/api\/admin\/items\/news\/[^/]+$/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.getByRole('button', { name: 'Continue with this text' }).click();
  await saved(page);
  await expect(title(page)).toHaveValue('E2E this tab');

  await page.getByRole('button', { name: 'History' }).click();
  const earlier = page.locator('.content-history li').filter({ hasText: 'E2E other tab' });
  await earlier.getByRole('button', { name: 'Restore as draft' }).click();
  await expect(title(page)).toHaveValue('E2E other tab');
  await saved(page);
  await expect(page.locator('.content-history li').filter({ hasText: 'E2E this tab' })).toBeVisible();
});

test('leaving right after typing keeps the text, and Back returns to the list', async ({ page }) => {
  await startNews(page, 'E2E quick', 'Start.');
  await page.keyboard.type(' Last words.');
  await page.getByRole('button', { name: '← Content' }).click();
  await page.getByRole('link', { name: /E2E quick/ }).click();
  await expect(text(page)).toContainText('Start. Last words.');
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Content', level: 1 })).toBeVisible();
});

test('the addresses of the earlier editors lead to the new list', async ({ page }) => {
  await page.goto('/news');
  await expect(page).toHaveURL(/\/content\/news$/);
  await page.goto('/threads/projects');
  await expect(page).toHaveURL(/\/content\/project$/);
  await page.goto('/content/news/11111111-1111-4111-8111-111111111111');
  await expect(page.getByText('This item no longer exists')).toBeVisible();
});
