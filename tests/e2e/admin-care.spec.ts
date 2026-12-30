import { randomUUID } from 'node:crypto';
import { devices, type Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const mark = randomUUID().slice(0, 8);
const ids = {
  thread: randomUUID(),
  story: randomUUID(),
  entry: randomUUID(),
  note: randomUUID(),
  template: randomUUID(),
  project: randomUUID(),
  log: randomUUID(),
};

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

const must = async (query: PromiseLike<{ error: unknown }>) => {
  const { error } = await query;
  if (error) throw error;
};

test.beforeAll(async () => {
  const db = serviceClient();
  await must(
    db
      .from('threads')
      .insert({ id: ids.thread, title: 'Thread', slug: `care-${mark}`, destination: 'journey', status: 'published' }),
  );
  await must(
    db
      .from('thread_subthreads')
      .insert({ id: ids.story, thread_id: ids.thread, title: 'Story', slug: 'story', status: 'published' }),
  );
  await must(
    db.from('thread_entries').insert({
      id: ids.entry,
      thread_id: ids.thread,
      subthread_id: ids.story,
      title: 'Story',
      published_on: '2026-01-01',
      status: 'published',
    }),
  );
});

test.afterAll(async () => {
  const db = serviceClient();
  await must(db.from('threads').delete().in('id', [ids.thread, ids.project]));
  await must(db.from('content_items').delete().in('id', [ids.project, ids.log]));
  await must(db.from('contact_messages').delete().like('subject', `%${mark}%`));
  await must(db.from('journey_categories').delete().like('name', `%${mark}%`));
});

test.beforeEach(({ page }) => page.goto('/'));

test('comments are listed in pages, hidden, marked and deleted', async ({ page }) => {
  await must(
    serviceClient()
      .from('entry_comments')
      .insert(
        Array.from({ length: 52 }, (_, index) => ({
          entry_id: ids.entry,
          visitor_hash: mark,
          request_id: randomUUID(),
          author_name: `Reader ${mark}`,
          body: `Comment ${index}`,
          // Several share one moment, so the pages also depend on the ID.
          status: 'published',
          created_at: new Date(Date.UTC(2030, 0, 1, 0, Math.floor(index / 10))).toISOString(),
        })),
      ),
  );
  const first = await call(page, 'GET', 'comments');
  expect(first.comments).toHaveLength(50);
  expect(first.comments[0]).toMatchObject({
    state: 'published',
    seen: false,
    title: 'Story',
    path: `/journey/care-${mark}/story`,
  });
  expect(first.comments[0]).not.toHaveProperty('visitor_hash');
  const second = await call(page, 'GET', `comments?before=${encodeURIComponent(first.next)}`);
  const all = [...first.comments, ...second.comments].filter(({ author }) => author === `Reader ${mark}`);
  expect(new Set(all.map(({ id }) => id)).size).toBe(52);

  expect((await call(page, 'GET', `comments?before=2026-99-01T00:00:00Z_${ids.entry}`)).status).toBe(400);

  const { id } = first.comments[0];
  expect(await call(page, 'PATCH', 'comments', { ids: [id], state: 'hidden', seen: true })).toMatchObject({
    status: 200,
    comments: [{ id, state: 'hidden', seen: true }],
  });
  const hidden = await call(page, 'GET', 'comments?state=hidden');
  expect(hidden.comments.map((comment: { id: string }) => comment.id)).toContain(id);
  expect((await call(page, 'DELETE', 'comments', { ids: [id] })).status).toBe(200);
  expect((await call(page, 'GET', 'comments')).comments.map((comment: { id: string }) => comment.id)).not.toContain(id);
  for (const body of [{ ids: [] }, { ids: ['x'], seen: true }, { ids: [id] }])
    expect((await call(page, 'PATCH', 'comments', body)).status).toBe(400);
});

test('the owner chooses which comments wait, and lets a waiting one through', async ({ page }) => {
  const rules = await call(page, 'GET', 'comment-rules');
  expect(rules).toMatchObject({ status: 200, holdAll: false, holdLinks: false, words: [] });
  const choice = { holdAll: false, holdLinks: true, words: ['casino'] };
  const saved = await call(page, 'PUT', 'comment-rules', { ...choice, updatedAt: rules.updatedAt });
  expect(saved).toMatchObject({ status: 200, ...choice });
  expect((await call(page, 'PUT', 'comment-rules', { ...choice, updatedAt: rules.updatedAt })).status).toBe(409);
  const reset = { holdAll: false, holdLinks: false, words: [], updatedAt: saved.updatedAt };
  expect((await call(page, 'PUT', 'comment-rules', reset)).status).toBe(200);

  const id = randomUUID();
  await must(
    serviceClient().from('entry_comments').insert({
      id,
      entry_id: ids.entry,
      visitor_hash: mark,
      request_id: randomUUID(),
      author_name: 'Reader',
      body: 'Waiting',
      status: 'pending',
    }),
  );
  const held = await call(page, 'GET', 'comments?state=held');
  expect(held.comments).toEqual([expect.objectContaining({ id, state: 'held' })]);
  expect(await call(page, 'PATCH', 'comments', { ids: [id], state: 'published' })).toMatchObject({
    status: 200,
    comments: [{ id, state: 'published' }],
  });
});

test('messages can be searched, archived, brought back and marked as new', async ({ page }) => {
  const message = { name: 'Reader', email: 'reader@example.test', message: 'It says 100% "sure", (really)' };
  await must(
    serviceClient()
      .from('contact_messages')
      .insert([
        { ...message, subject: `First ${mark}` },
        { ...message, subject: `Second ${mark}`, message: 'Nothing special here' },
      ]),
  );
  const search = async (query: string, state = 'inbox') =>
    (await call(page, 'GET', `contact-messages?state=${state}&q=${encodeURIComponent(query)}`)).messages.map(
      ({ subject }: { subject: string }) => subject,
    );
  expect((await search(mark)).sort()).toEqual([`First ${mark}`, `Second ${mark}`]);
  expect(await search('100% "sure", (')).toEqual([`First ${mark}`]);
  for (const wildcard of ['1%sure', '1.*sure', '*']) expect(await search(wildcard)).toEqual([]);

  const {
    messages: [{ id }],
  } = await call(page, 'GET', `contact-messages?q=First%20${mark}`);
  await call(page, 'PATCH', 'contact-messages', { id, status: 'archived' });
  expect(await search(mark)).toEqual([`Second ${mark}`]);
  expect(await search(mark, 'archived')).toEqual([`First ${mark}`]);
  expect((await call(page, 'PATCH', 'contact-messages', { id, status: 'new' })).message).toMatchObject({
    status: 'new',
    read_at: null,
  });
  expect((await call(page, 'PATCH', 'contact-messages', { id: randomUUID(), status: 'read' })).status).toBe(404);
});

test('categories are renamed, sorted and deleted when unused', async ({ page }) => {
  const add = async (name: string) => (await call(page, 'POST', 'categories', { name })).category.id as string;
  const [used, unused] = [await add(`Used ${mark}`), await add(`Unused ${mark}`)];
  await must(
    serviceClient()
      .from('threads')
      .update({ category: `Used ${mark}` })
      .eq('id', ids.thread),
  );

  const { categories } = await call(page, 'PATCH', 'categories', { id: used, name: `Renamed ${mark}` });
  expect(categories).toContainEqual({ id: used, name: `Renamed ${mark}`, threads: 1 });
  expect((await call(page, 'PATCH', 'categories', { id: unused, name: `Renamed ${mark}` })).status).toBe(400);

  const before = categories.map(({ id }: { id: string }) => id);
  const sorted = await call(page, 'PUT', 'categories', { ids: [...before].reverse() });
  expect(sorted.categories.map(({ id }: { id: string }) => id)).toEqual([...before].reverse());
  await call(page, 'PUT', 'categories', { ids: before });
  expect(await call(page, 'PUT', 'categories', { ids: [used] })).toMatchObject({ status: 409, code: 'conflict' });

  expect(await call(page, 'DELETE', 'categories', { id: used })).toMatchObject({
    status: 409,
    code: 'in_use',
    current: { threads: 1 },
  });
  expect((await call(page, 'DELETE', 'categories', { id: unused })).status).toBe(200);
  expect((await call(page, 'DELETE', 'categories', { id: unused })).status).toBe(404);
});

test('the earlier address of a thread leads to the new one, also for its stories', async ({ browser }) => {
  const moveTo = (slug: string) => must(serviceClient().from('threads').update({ slug }).eq('id', ids.thread));
  await moveTo(`care-${mark}-moved`);
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  for (const rest of ['', '/story']) {
    await visitor.goto(`${PUBLIC}/journey/care-${mark}${rest}`);
    expect(new URL(visitor.url()).pathname).toBe(`/journey/care-${mark}-moved${rest}`);
  }
  expect((await visitor.goto(`${PUBLIC}/journey/never-${mark}`))?.status()).toBe(404);
  await moveTo(`care-${mark}`);
});

test('notes are saved, protected from an older tab, and deleted', async ({ page }) => {
  const path = `notes/${ids.note}`;
  const created = await call(page, 'PUT', path, { text: ' Buy solder ', pinned: true, updatedAt: null });
  expect(created).toMatchObject({ status: 200, text: 'Buy solder', pinned: true });
  const saved = await call(page, 'PUT', path, { text: 'Buy flux', pinned: false, updatedAt: created.updatedAt });
  expect(saved).toMatchObject({ status: 200, text: 'Buy flux' });
  for (const updatedAt of [created.updatedAt, null]) {
    expect(await call(page, 'PUT', path, { text: 'Old tab', pinned: false, updatedAt })).toMatchObject({
      status: 409,
      current: { text: 'Buy flux' },
    });
  }
  expect((await call(page, 'GET', 'notes')).notes).toContainEqual(
    expect.objectContaining({ id: ids.note, text: 'Buy flux' }),
  );
  expect((await call(page, 'DELETE', path)).status).toBe(200);
  expect((await call(page, 'PUT', path, { text: 'Gone', pinned: false, updatedAt: saved.updatedAt })).status).toBe(404);
});

test('a template keeps everything but the address, and is protected from an older tab', async ({ page }) => {
  const path = `templates/${ids.template}`;
  const body = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 } }] };
  const snapshot = { title: 'Week', slug: 'week', summary: 'What I built', cover: null, body, fields: {} };
  const template = { kind: 'news', name: ' Weekly news ', snapshot };

  const created = await call(page, 'PUT', path, { ...template, updatedAt: null });
  expect(created).toMatchObject({ status: 200, kind: 'news', name: 'Weekly news' });
  expect(created.snapshot).toMatchObject({ title: 'Week', slug: '', summary: 'What I built' });
  expect(await call(page, 'GET', path)).toEqual(created);
  const { templates } = await call(page, 'GET', 'templates');
  expect(templates).toContainEqual({
    id: ids.template,
    kind: 'news',
    name: 'Weekly news',
    updatedAt: created.updatedAt,
  });

  const unknownField = { ...snapshot, fields: { projectId: 'x' } };
  for (const change of [{ name: ' ' }, { kind: 'page' }, { snapshot: unknownField }]) {
    const refused = await call(page, 'PUT', path, { ...template, ...change, updatedAt: created.updatedAt });
    expect(refused, JSON.stringify(change)).toMatchObject({ status: 400, code: 'invalid' });
  }

  const renamed = await call(page, 'PUT', path, { ...template, name: 'Monthly', updatedAt: created.updatedAt });
  expect(renamed).toMatchObject({ status: 200, name: 'Monthly' });
  expect(await call(page, 'PUT', path, { ...template, updatedAt: created.updatedAt })).toMatchObject({
    status: 409,
    current: { name: 'Monthly' },
  });
  expect((await call(page, 'DELETE', path, {})).status).toBe(200);
  expect((await call(page, 'GET', path)).status).toBe(404);
});

test('the activity log shows the newest first, one page at a time', async ({ page }) => {
  const newest = await call(page, 'GET', 'activity');
  expect(newest.status).toBe(200);
  expect(newest.activity[0]).toMatchObject({ action: 'deleted', kind: 'template', itemId: ids.template });
  const older = await call(page, 'GET', `activity?before=${newest.activity[0].id}`);
  expect(older.activity[0].id).toBe(newest.activity[1].id);
  expect((await call(page, 'GET', 'activity?before=x')).status).toBe(400);
});

test('a visit to a public page is counted, and a made-up address is not', async ({ page, browser }) => {
  const viewsOf = async (path: string) => {
    const { pages } = await call(page, 'GET', 'page-views?days=7');
    return pages.find((viewed: { path: string }) => viewed.path === path);
  };
  const story = `/journey/care-${mark}/story`;
  // The browser of the tests calls itself headless, and those are not counted.
  const { userAgent } = devices['Desktop Chrome'];
  const visitor = await (await browser.newContext({ storageState: undefined, userAgent })).newPage();
  await visitor.goto(PUBLIC + story);
  await expect.poll(() => viewsOf(story)).toEqual({ path: story, title: 'Story', views: 1 });
  await visitor.goto(`${PUBLIC}/no-such-page`);
  await visitor.goto(PUBLIC + story);
  await expect.poll(() => viewsOf(story)).toMatchObject({ views: 2 });
  expect(await viewsOf('/no-such-page')).toBeUndefined();
  expect((await visitor.context().cookies()).map(({ name }) => name)).toEqual([]);

  const summary = await call(page, 'GET', 'page-views?days=7');
  expect(summary.days).toHaveLength(7);
  expect(summary.days.at(-1).views).toBe(summary.total);
  expect((await call(page, 'GET', 'page-views?days=8')).status).toBe(400);
});

test('a project is deleted for good only from the trash, and after its dev logs', async ({ page }) => {
  const { project, log } = ids;
  const body = { type: 'doc', content: [{ type: 'paragraph' }] };
  const snapshot = (title: string, fields = {}) => ({
    title,
    slug: `${title.toLowerCase()}-${mark}`,
    summary: '',
    cover: null,
    body,
    fields,
  });
  await call(page, 'PUT', `items/project/${project}/draft`, { baseVersion: 0, snapshot: snapshot('Robot') });
  await call(page, 'PUT', `items/devlog/${log}/draft`, {
    baseVersion: 0,
    snapshot: snapshot('Log', { projectId: project }),
  });
  expect(await call(page, 'DELETE', `items/project/${project}`, { baseVersion: 1 })).toMatchObject({ status: 400 });
  await call(page, 'POST', `items/project/${project}/trash`, { baseVersion: 1 });
  expect(await call(page, 'DELETE', `items/project/${project}`, { baseVersion: 2 })).toMatchObject({
    status: 409,
    code: 'in_use',
    current: [{ id: log, title: 'Log' }],
  });
  await call(page, 'POST', `items/devlog/${log}/trash`, { baseVersion: 1 });
  expect((await call(page, 'DELETE', `items/project/${project}`, { baseVersion: 2 })).status).toBe(200);
  expect((await call(page, 'GET', `items/project/${project}`)).status).toBe(404);
  expect((await call(page, 'GET', `items/devlog/${log}`)).status).toBe(404);
});

test('a release is published as an entry of its project, and gives the project its version', async ({ page }) => {
  const project = randomUUID();
  const release = randomUUID();
  const body = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'It walks.' }] }] };
  const base = { summary: 'Walks', cover: null, body };
  const save = (kind: string, id: string, snapshot: object) =>
    call(page, 'PUT', `items/${kind}/${id}/draft`, { baseVersion: 0, snapshot: { ...base, ...snapshot } });
  await save('project', project, {
    title: 'Walker',
    slug: `walker-${mark}`,
    fields: { domain: 'Robots', startedOn: '2026-01-01', tags: ['C'], stage: 'building' },
  });
  const changes = [
    { type: 'added', text: 'Two legs' },
    { type: 'fixed', text: '' },
  ];
  await save('devlog', release, {
    title: 'First steps',
    slug: 'first-steps',
    fields: { projectId: project, kind: 'release', entryDate: '2026-02-01', changes },
  });
  const publish = (kind: string, id: string, baseVersion: number) =>
    call(page, 'POST', `items/${kind}/${id}/publish`, { baseVersion });
  expect(await publish('project', project, 1)).toMatchObject({ status: 200 });
  expect(await publish('devlog', release, 1)).toMatchObject({ status: 400, field: 'version' });

  const { draft } = await call(page, 'GET', `items/devlog/${release}`);
  const snapshot = { ...draft, fields: { ...draft.fields, version: '0.2.0' } };
  await call(page, 'PUT', `items/devlog/${release}/draft`, { baseVersion: 1, snapshot });
  expect(await publish('devlog', release, 2)).toMatchObject({ status: 200 });
  expect((await call(page, 'GET', `items/devlog/${release}`)).live.fields).toMatchObject({
    kind: 'release',
    version: '0.2.0',
    changes: [changes[0]],
  });

  const listed = async (kind: string, id: string) =>
    (await call(page, 'GET', `items?kind=${kind}`)).items.find((item: { id: string }) => item.id === id);
  expect(await listed('devlog', release)).toMatchObject({
    logKind: 'release',
    version: '0.2.0',
    entryDate: '2026-02-01',
  });
  expect(await listed('project', project)).toMatchObject({ stage: 'building', version: '0.2.0' });

  const visitor = await (await page.context().browser()!.newContext({ storageState: undefined })).newPage();
  await visitor.goto(`${PUBLIC}/projects/walker-${mark}/devlog/first-steps`);
  await expect(visitor.getByText('It walks.')).toBeVisible();

  for (const [kind, id, version] of [
    ['devlog', release, 3],
    ['project', project, 2],
  ] as const) {
    await call(page, 'POST', `items/${kind}/${id}/trash`, { baseVersion: version });
    expect(await call(page, 'DELETE', `items/${kind}/${id}`, { baseVersion: version + 1 })).toMatchObject({
      status: 200,
    });
  }
});

test('the experiences are kept in the order of the owner', async ({ page }) => {
  const formOf = (role: string) => ({
    organization: `Lab ${mark}`,
    role,
    employmentType: 'other',
    startDate: '2020-01-01',
    status: 'draft',
  });
  const add = async (role: string) => (await call(page, 'POST', 'experiences', formOf(role))).experience.id as string;
  const added = [await add('First'), await add('Second')];
  const idsOf = ({ experiences }: { experiences: { id: string }[] }) => experiences.map(({ id }) => id);
  const before = idsOf(await call(page, 'GET', 'experiences'));
  const chosen = [added[1], ...before.filter((id) => id !== added[1])];
  expect(idsOf(await call(page, 'PUT', 'experiences', { ids: chosen }))).toEqual(chosen);
  expect(idsOf(await call(page, 'GET', 'experiences'))).toEqual(chosen);
  expect(await call(page, 'PUT', 'experiences', { ids: added })).toMatchObject({ status: 409, code: 'conflict' });

  // Saving one leaves the order alone, and a new one comes first.
  await call(page, 'POST', 'experiences', { ...formOf('Changed'), id: added[1] });
  expect(idsOf(await call(page, 'GET', 'experiences'))).toEqual(chosen);
  added.push(await add('Third'));
  expect(idsOf(await call(page, 'GET', 'experiences'))).toEqual([added[2], ...chosen]);
  for (const id of added) await call(page, 'DELETE', 'experiences', { id });
});

test('visitors cannot use these routes', async ({ page, browser }) => {
  const visitor = await (await browser.newContext({ storageState: undefined })).newPage();
  await visitor.goto(new URL('/', page.url()).href);
  const reads = [
    'comments',
    'contact-messages',
    'categories',
    'notes',
    'templates',
    'activity',
    'comment-rules',
    'page-views',
  ];
  for (const path of reads) expect((await call(visitor, 'GET', path)).status).toBe(401);
  for (const [method, path] of [
    ['PATCH', 'comments'],
    ['DELETE', 'comments'],
    ['PUT', 'categories'],
    ['PUT', 'experiences'],
    ['PUT', 'comment-rules'],
    ['PUT', `notes/${ids.note}`],
    ['PUT', `templates/${ids.template}`],
    ['DELETE', `templates/${ids.template}`],
    ['DELETE', `blocks/${ids.template}`],
    ['DELETE', `items/project/${ids.project}`],
  ]) {
    expect((await call(visitor, method, path, {})).status, `${method} ${path}`).toBe(401);
  }
});
