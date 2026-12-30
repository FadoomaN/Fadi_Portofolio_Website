import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { rememberAsHuman } from './checked-visitor';
import { serviceClient } from './owner';
import { localSupabase } from './supabase';

const threadId = randomUUID();
const storyId = randomUUID();
const entryId = randomUUID();
const projectId = randomUUID();

test.beforeAll(async () => {
  const db = serviceClient();
  const results = [
    await db
      .from('threads')
      .insert({ id: threadId, title: 'E2E', slug: `e2e-${threadId}`, destination: 'journey', status: 'published' }),
    await db.from('threads').insert({
      id: projectId,
      title: 'E2E',
      slug: `e2e-${projectId}`,
      destination: 'projects',
      status: 'published',
    }),
    await db
      .from('thread_subthreads')
      .insert({ id: storyId, thread_id: threadId, title: 'E2E', slug: `e2e-${storyId}`, status: 'published' }),
    await db.from('thread_entries').insert({
      id: entryId,
      thread_id: threadId,
      subthread_id: storyId,
      title: 'E2E',
      published_on: '2026-01-01',
      status: 'published',
    }),
  ];
  for (const { error } of results) if (error) throw error;
});

test.afterAll(async () => {
  const { error } = await serviceClient().from('threads').delete().in('id', [threadId, projectId]);
  if (error) throw error;
});

const PAGES = [
  { on: 'story', id: entryId, path: `/journey/e2e-${threadId}/e2e-${storyId}` },
  { on: 'thread', id: threadId, path: `/journey/e2e-${threadId}` },
  { on: 'project', id: projectId, path: `/projects/e2e-${projectId}` },
];

for (const { on, id } of PAGES) {
  test(`a visitor can like a ${on} and take it back`, async ({ request }) => {
    const visitor = randomUUID();
    const react = async (value: number) => {
      const response = await request.post('http://127.0.0.1:3111/api/feedback', {
        headers: { Origin: 'http://127.0.0.1:3111', Cookie: `portfolio-visitor=${visitor}` },
        data: { on, id, action: 'reaction', value },
      });
      return { status: response.status(), ...(await response.json()) };
    };
    expect(await react(1)).toMatchObject({ status: 403, code: 'check_needed' });

    await rememberAsHuman(visitor);
    expect(await react(1)).toMatchObject({ status: 200, likes: 1, dislikes: 0, vote: 1 });
    expect(await react(-1)).toMatchObject({ status: 200, likes: 0, dislikes: 1, vote: -1 });
    expect(await react(0)).toMatchObject({ status: 200, likes: 0, dislikes: 0, vote: 0 });
  });
}

for (const { on, path } of PAGES) {
  test(`the first reaction on a ${on} asks for the check, and counts once it is passed`, async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: `window.turnstile = {
        render: (element, { callback }) => (setTimeout(() => callback('token'), 50), 'widget'),
        remove() {}, reset() {},
      }`,
      }),
    );
    // The server's side of the check needs Cloudflare. The page only has to act on its answers.
    const sent: { value: number; turnstileToken?: string }[] = [];
    await page.route('**/api/feedback', async (route) => {
      const form = route.request().postDataJSON();
      sent.push(form);
      if (!form.turnstileToken) {
        return route.fulfill({
          status: 403,
          json: { error: 'Please confirm that you are human.', code: 'check_needed' },
        });
      }
      return route.fulfill({ json: { likes: 1, dislikes: 0, vote: 1 } });
    });

    await page.goto(`http://127.0.0.1:3111${path}`);
    const like = page.getByRole('button', { name: /^Like/ });
    await like.click();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(like).toContainText('1');
    await expect(page.getByText('One quick check')).toBeHidden();
    expect(sent.map(({ value, turnstileToken }) => [value, turnstileToken])).toEqual([
      [1, undefined],
      [1, 'token'],
    ]);
  });
}

test('reactions are only accepted through the website', async () => {
  const { url, publishableKey } = localSupabase();
  const visitor = createClient(url, publishableKey);
  const reaction = { p_kind: 'story', p_id: entryId, p_visitor: randomUUID(), p_value: 1 };
  expect((await visitor.rpc('save_reaction', reaction)).error?.code).toBe('42501');
  const check = { p_visitor: randomUUID() };
  expect((await visitor.rpc('remember_checked_visitor', check)).error?.code).toBe('42501');
});
