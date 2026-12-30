import { randomUUID } from 'node:crypto';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const PAGES = ['settings/home', 'settings/site', 'settings/pages', 'settings/menu', 'profile', 'about'];

test.use({ storageState: SESSION_FILE });

/** Calls the API from the page, with the owner's session. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/admin/${path}`, { method, body: body ? JSON.stringify(body) : undefined });
      return { ...(await response.json()), status: response.status };
    },
    { method, path, body },
  );

/** Saves a change, and puts back what was stored when the test ends. */
async function change(page: Page, path: string, values: object) {
  const { status, ...before } = await call(page, 'GET', path);
  expect(status).toBe(200);
  const saved = await call(page, 'PUT', path, { ...before, ...values });
  return {
    before,
    saved,
    restore: async () => {
      const { updatedAt } = await call(page, 'GET', path);
      expect((await call(page, 'PUT', path, { ...before, updatedAt })).status).toBe(200);
    },
  };
}

const HEADED_PAGES = ['journey', 'projects', 'experiences', 'about', 'contact'];

/** Gives every page a heading that starts with the same word, and the footer its closing words. */
async function changePageTexts(page: Page, firstWord: string) {
  const stored = await call(page, 'GET', 'settings/pages');
  const headings = HEADED_PAGES.map((name) => [name, { ...stored[name], heading: `${firstWord} ${name}` }]);
  const footer = { ...stored.footer, closing: 'My closing words' };
  const { saved, restore } = await change(page, 'settings/pages', { ...Object.fromEntries(headings), footer });
  expect(saved.status).toBe(200);
  return restore;
}

test('visitors cannot read or save through the admin routes', async ({ page, browser }) => {
  await page.goto('/');
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(new URL('/', page.url()).href);
  for (const path of [...PAGES, 'overview', 'experiences']) expect((await call(visitor, 'GET', path)).status).toBe(401);
  for (const path of PAGES) expect((await call(visitor, 'PUT', path, {})).status).toBe(401);
});

test('a save from an older page is refused with what is stored now', async ({ page }) => {
  await page.goto('/');
  for (const path of PAGES) {
    const { before, saved, restore } = await change(page, path, {});
    expect(saved, path).toMatchObject({ status: 200 });
    expect(await call(page, 'PUT', path, before), path).toMatchObject({
      status: 409,
      code: 'conflict',
      current: { updatedAt: saved.updatedAt },
    });
    await restore();
  }
});

test('the menu of the website has the order and names that the owner chose', async ({ page, browser }) => {
  await page.goto('/');
  const items = [
    { page: 'contact', label: 'Say hello', visible: true },
    { page: 'about', label: '', visible: false },
  ];
  const { saved, restore } = await change(page, 'settings/menu', { items });
  expect(saved.items).toHaveLength(7);
  expect(saved.items.slice(0, 2)).toEqual(items);
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  const links = visitor.getByRole('navigation', { name: 'Main' }).getByRole('link');
  try {
    await visitor.goto(PUBLIC);
    await expect(links).toHaveText(['Say hello', 'Home', 'Journey', 'Projects', 'Experience']);
    expect((await visitor.goto(`${PUBLIC}/about`))?.status()).toBe(200);
    await expect(async () => {
      await visitor.getByRole('button', { name: 'Search' }).click({ timeout: 1_000 });
      await expect(visitor.getByRole('option', { name: 'About' })).toBeVisible({ timeout: 1_000 });
    }).toPass();
  } finally {
    await restore();
  }
  await visitor.goto(PUBLIC);
  await expect(links.first()).toHaveText('Home');
});

test('the longest names in the menu do not cover the rest of the header', async ({ page, browser }) => {
  await page.goto('/');
  const names = ['home', 'about', 'journey', 'projects', 'experiences', 'news', 'contact'];
  const items = names.map((name) => ({ page: name, label: 'M'.repeat(16), visible: true }));
  const { saved, restore } = await change(page, 'settings/menu', { items });
  expect(saved.status).toBe(200);
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  try {
    for (const width of [390, 961, 1131, 1440]) {
      await visitor.setViewportSize({ width, height: 800 });
      await visitor.goto(PUBLIC);
      expect(await visitor.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBe(width);
      // On a phone the menu is closed until it is asked for.
      if (width < 961) continue;
      const menu = await visitor.getByRole('navigation', { name: 'Main' }).boundingBox();
      const logo = await visitor.getByRole('link', { name: 'Fadi Al Hazim, home' }).boundingBox();
      const tools = await visitor.getByRole('button', { name: 'Switch between light and dark' }).boundingBox();
      expect(menu!.x, `${width}`).toBeGreaterThanOrEqual(logo!.x + logo!.width);
      expect(menu!.x + menu!.width, `${width}`).toBeLessThanOrEqual(tools!.x);
    }
  } finally {
    await restore();
  }
});

test('site title, description and image reach the public pages', async ({ page, browser }) => {
  await page.goto('/');
  const image = { src: '/portrait.jpg', alt: 'A portrait', focalX: 50, focalY: 50 };
  const { saved, restore } = await change(page, 'settings/site', { title: 'My title', description: 'My words', image });
  expect(saved).toMatchObject({ status: 200, title: 'My title', image });
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  try {
    await visitor.goto(PUBLIC);
    await expect(visitor).toHaveTitle('My title');
    await expect(visitor.locator('meta[name=description]')).toHaveAttribute('content', 'My words');
    await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute('content', /portrait\.jpg$/);
  } finally {
    await restore();
  }
  await visitor.goto(PUBLIC);
  await expect(visitor).toHaveTitle('Fadi Al Hazim — Portfolio');
  await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute('content', /og\.png$/);
});

test('texts written by the owner replace those of the site', async ({ page, browser }) => {
  await page.goto('/');
  const restore = await changePageTexts(page, 'My');
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  try {
    for (const name of HEADED_PAGES) {
      await visitor.goto(`${PUBLIC}/${name}`);
      await expect(visitor.getByRole('heading', { level: 1 })).toContainText(`My ${name}`);
      await expect(visitor.getByRole('contentinfo')).toContainText('My closing words');
      // This text was left empty.
      await expect(visitor.getByRole('contentinfo')).toContainText('Computer Engineer / Creative Developer');
    }
  } finally {
    await restore();
  }
  await visitor.goto(`${PUBLIC}/journey`);
  await expect(visitor.getByRole('heading', { level: 1 })).toHaveText('How I got here.');
});

test('a heading with a long word fits on a small phone', async ({ page, browser }) => {
  await page.goto('/');
  const restore = await changePageTexts(page, 'Maskinvetenskapen');
  const phone = { viewport: { width: 320, height: 640 }, storageState: undefined };
  const visitor = await (await browser.newContext(phone)).newPage();
  try {
    for (const name of HEADED_PAGES) {
      await visitor.goto(`${PUBLIC}/${name}`);
      const heading = visitor.getByRole('heading', { level: 1 });
      await expect(heading).toContainText(`Maskinvetenskapen ${name}`);
      const widthOfText = await heading.evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        return text.getBoundingClientRect().right;
      });
      expect(widthOfText, name).toBeLessThanOrEqual(320);
      expect(await visitor.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(320);
    }
  } finally {
    await restore();
  }
});

test('the profile reaches the homepage, and its portrait reaches About', async ({ page, browser }) => {
  await page.goto('/');
  const portrait = { src: '/portrait.jpg', alt: 'Test portrait', focalX: 30, focalY: 80 };
  const { saved, restore } = await change(page, 'profile', {
    firstName: 'Ada',
    lastName: 'Test',
    role: 'Engineer',
    kicker: 'Hello',
    portrait,
  });
  expect(saved).toMatchObject({ status: 200, firstName: 'Ada', portrait });
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  try {
    await visitor.goto(PUBLIC);
    await expect(visitor.getByRole('heading', { name: 'Ada Test' })).toBeVisible();
    await expect(visitor.locator('#content')).toContainText('Hello');
    await expect(visitor.locator('#content')).toContainText('Engineer');
    await visitor.goto(`${PUBLIC}/about#faith`);
    await expect(visitor.getByRole('img', { name: 'Test portrait' })).toHaveCSS('object-position', '30% 80%');
  } finally {
    await restore();
  }
});

test('About saves its sections, and refuses an incomplete one', async ({ page }) => {
  await page.goto('/');
  const section = {
    id: randomUUID(),
    label: 'Test',
    heading: 'A section',
    body: 'Words',
    meta: '',
    image: { src: '/portrait.jpg', alt: 'Me', focalX: 10, focalY: 20 },
    imageSide: 'left',
    imageShape: 'square',
  };
  const { before, saved, restore } = await change(page, 'about', { intro: 'Intro', sections: [section] });
  try {
    expect(saved).toMatchObject({ status: 200, intro: 'Intro', sections: [section] });
    const bad = { ...before, sections: [{ ...section, heading: '' }], updatedAt: saved.updatedAt };
    expect((await call(page, 'PUT', 'about', bad)).status).toBe(400);
    expect(await call(page, 'GET', 'about')).toMatchObject({ intro: 'Intro', sections: [section] });
  } finally {
    await restore();
  }
});

test('an incomplete form is refused and clears nothing', async ({ page }) => {
  await page.goto('/');
  for (const path of PAGES) {
    const { status, updatedAt, ...before } = await call(page, 'GET', path);
    expect(status).toBe(200);
    // Forms from before these could be chosen leave them as they are. The next test covers that.
    const isNewer = (field: string) =>
      (path === 'settings/home' && field === 'image') || (path === 'settings/site' && field === 'logo');
    const required = Object.keys(before).filter((field) => !isNewer(field));
    for (const field of required) {
      expect(
        (await call(page, 'PUT', path, { ...before, [field]: undefined, updatedAt })).status,
        `${path} without ${field}`,
      ).toBe(400);
    }
    expect(await call(page, 'GET', path)).toMatchObject({ ...before, updatedAt });
  }
});

test('the picture of the home page is kept by a form that does not know it', async ({ page }) => {
  await page.goto('/');
  const image = { src: '/og.png', alt: 'A board', focalX: 40, focalY: 10 };
  const { saved, restore } = await change(page, 'settings/home', { image });
  try {
    expect(saved).toMatchObject({ status: 200, image });
    const form = { ...saved, now: 'Building', image: undefined };
    expect(await call(page, 'PUT', 'settings/home', form)).toMatchObject({ status: 200, now: 'Building', image });
    const { saved: removed } = await change(page, 'settings/home', { image: null });
    expect(removed).toMatchObject({ status: 200, image: null });
  } finally {
    await restore();
  }
});

test('the logo is kept by a form that does not know it', async ({ page }) => {
  await page.goto('/');
  const logo = { src: '/og.png', followsTheme: true };
  const { saved, restore } = await change(page, 'settings/site', { logo });
  try {
    expect(saved).toMatchObject({ status: 200, logo });
    const form = { ...saved, title: 'E2E title', logo: undefined };
    expect(await call(page, 'PUT', 'settings/site', form)).toMatchObject({ status: 200, title: 'E2E title', logo });
  } finally {
    await restore();
  }
});

test('only published content of the right kind can be pinned', async ({ page }) => {
  await page.goto('/');
  const id = randomUUID();
  const threads = serviceClient().from('threads');
  await threads
    .insert({ id, title: 'Thread', slug: `e2e-pin-${id.slice(0, 8)}`, destination: 'journey', status: 'published' })
    .throwOnError();
  const { saved: thread } = await change(page, 'settings/home', { pinned: [{ kind: 'project', id }] });
  await serviceClient().from('threads').delete().eq('id', id).throwOnError();
  expect(thread).toMatchObject({ status: 400, field: 'pinned' });
  const { saved } = await change(page, 'settings/home', { pinned: [{ kind: 'project', id: randomUUID() }] });
  expect(saved).toMatchObject({ status: 400, field: 'pinned' });
});

test('the overview shows new messages, new comments and unpublished changes', async ({ page }) => {
  await page.goto('/');
  const db = serviceClient();
  const [thread, story, entry, draft] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const name = `Reader ${thread.slice(0, 8)}`;
  const slug = `e2e-overview-${thread.slice(0, 8)}`;
  const must = async (query: PromiseLike<{ error: unknown }>) => {
    const { error } = await query;
    if (error) throw error;
  };
  try {
    await must(
      db.from('threads').insert({ id: thread, title: 'Thread', slug, destination: 'journey', status: 'published' }),
    );
    await must(
      db
        .from('thread_subthreads')
        .insert({ id: story, thread_id: thread, title: 'Story', slug: 'story', status: 'published' }),
    );
    await must(
      db.from('thread_entries').insert({
        id: entry,
        thread_id: thread,
        subthread_id: story,
        title: 'Story',
        published_on: '2026-01-01',
        status: 'published',
      }),
    );
    await must(
      db.from('entry_comments').insert({
        entry_id: entry,
        visitor_hash: 'e2e',
        request_id: randomUUID(),
        author_name: name,
        body: 'Nice',
        status: 'published',
      }),
    );
    await must(
      db
        .from('contact_messages')
        .insert({ name, email: 'reader@example.test', subject: 'Hello', message: 'A message long enough to store.' }),
    );
    await call(page, 'PUT', `items/news/${draft}/draft`, {
      baseVersion: 0,
      snapshot: {
        title: 'Unfinished',
        slug,
        summary: '',
        cover: null,
        fields: {},
        body: { type: 'doc', content: [{ type: 'paragraph' }] },
      },
    });
    const overview = await call(page, 'GET', 'overview');
    expect(overview.status).toBe(200);
    expect(overview.comments.latest).toContainEqual(
      expect.objectContaining({ author: name, title: 'Story', path: `/journey/${slug}/story` }),
    );
    expect(overview.comments.unseen).toBeGreaterThan(0);
    expect(overview.messages.latest).toContainEqual(expect.objectContaining({ name, subject: 'Hello' }));
    expect(overview.messages.latest[0]).not.toHaveProperty('email');
    expect(overview.changes).toContainEqual(expect.objectContaining({ id: draft, title: 'Unfinished' }));
  } finally {
    await must(db.from('threads').delete().eq('id', thread));
    await must(db.from('contact_messages').delete().eq('name', name));
    await must(db.from('content_items').delete().eq('id', draft));
  }
});

for (const path of ['/website', '/profile']) {
  test(`${path} says that its picture is not the one on Home, and leads there`, async ({ page }) => {
    await page.goto(path);
    const note = page.getByText('The picture on Home is chosen under');
    await expect(note).toBeVisible();
    await note.getByRole('link', { name: 'Home page' }).click();
    await expect(page.getByRole('group', { name: 'Picture' })).toBeVisible();
  });
}
