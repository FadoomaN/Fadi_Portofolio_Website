import { randomUUID } from 'node:crypto';
import type { APIRequestContext, Page } from '@playwright/test';
import { rememberAsHuman } from './checked-visitor';
import { expect, test } from './fixtures';
import { SESSION_FILE, serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const pollId = randomUUID();
const questionId = randomUUID();
const tea = { id: randomUUID(), label: 'Tea' };
const coffee = { id: randomUUID(), label: 'Coffee' };
const poll = {
  kind: 'choice',
  question: 'Tea or coffee?',
  note: '',
  choices: [tea, coffee],
  published: true,
  endsAt: null,
  onHome: false,
  threadId: null,
  updatedAt: null as string | null,
};

test.use({ storageState: SESSION_FILE });

test.afterAll(async () => {
  const { error } = await serviceClient().from('polls').delete().in('id', [pollId, questionId]);
  if (error) throw error;
});

/** Calls the admin's API with the rights of the owner, who has the page open. */
const call = (page: Page, method: string, path: string, body?: unknown) =>
  page.evaluate(
    async ({ method, path, body }) => {
      const response = await fetch(`/api/admin/polls${path}`, {
        method,
        body: body ? JSON.stringify(body) : undefined,
      });
      return { ...(await response.json()), status: response.status };
    },
    { method, path, body },
  );

/** Answers as a visitor whose browser has passed the check for people. */
async function answer(request: APIRequestContext, id: string, data: object, visitor = randomUUID()) {
  await rememberAsHuman(visitor);
  const headers = { Origin: PUBLIC, Cookie: `portfolio-visitor=${visitor}` };
  const response = await request.post(`${PUBLIC}/api/polls/${id}`, { headers, data });
  return { ...(await response.json()), status: response.status() };
}

const read = async (request: APIRequestContext, id: string) =>
  (await request.get(`${PUBLIC}/api/polls/${id}`, { headers: { Cookie: '' } })).json();

test('the owner asks, visitors vote, and the owner closes the poll', async ({ page, request }) => {
  await page.goto('/');
  const written = await call(page, 'PUT', `/${pollId}`, poll);
  expect(written).toMatchObject({ status: 200, state: 'open', answers: 0 });

  const visitor = randomUUID();
  expect(await answer(request, pollId, { choice: tea.id }, visitor)).toMatchObject({
    status: 200,
    ownChoice: tea.id,
    choices: [{ votes: 1 }, { votes: 0 }],
  });
  expect(await answer(request, pollId, { choice: coffee.id }, visitor)).toMatchObject({ ownChoice: tea.id, total: 1 });
  expect((await read(request, pollId)).choices).toMatchObject([{ votes: null }, { votes: null }]);

  const current = { ...poll, updatedAt: written.updatedAt };
  const withoutTea = { ...current, choices: [coffee, { id: randomUUID(), label: 'Water' }] };
  expect(await call(page, 'PUT', `/${pollId}`, withoutTea)).toMatchObject({ status: 400, field: 'choices' });
  const closed = await call(page, 'PUT', `/${pollId}`, { ...current, endsAt: new Date().toISOString() });
  expect(closed).toMatchObject({ status: 200, state: 'ended', choices: [{ votes: 1 }, { votes: 0 }] });
  expect((await call(page, 'PUT', `/${pollId}`, current)).status).toBe(409);

  expect(await answer(request, pollId, { choice: tea.id })).toMatchObject({ status: 409, code: 'ended' });
  expect(await read(request, pollId)).toMatchObject({ isOpen: false, choices: [{ votes: 1 }, { votes: 0 }] });
  expect((await call(page, 'DELETE', `/${pollId}`)).status).toBe(200);
  expect((await call(page, 'GET', `/${pollId}`)).status).toBe(404);
});

test('a written answer is shown once the owner lets it through', async ({ page, request }) => {
  await page.goto('/');
  const question = { ...poll, kind: 'question', question: 'What should I build next?', choices: [] };
  expect((await call(page, 'PUT', `/${questionId}`, question)).status).toBe(200);
  expect(await answer(request, questionId, { name: 'Sam', body: 'A robot' })).toMatchObject({
    status: 200,
    hasAnswered: true,
    answers: [],
  });

  const waiting = await call(page, 'GET', `/answers?poll=${questionId}&state=waiting`);
  expect(waiting.answers).toMatchObject([{ author: 'Sam', body: 'A robot', poll: { id: questionId } }]);
  const ids = waiting.answers.map(({ id }: { id: string }) => id);
  expect(await call(page, 'PATCH', '/answers', { ids, state: 'published' })).toMatchObject({
    answers: [{ state: 'published' }],
  });
  expect((await read(request, questionId)).answers).toMatchObject([{ author: 'Sam', body: 'A robot' }]);

  expect((await call(page, 'DELETE', '/answers', { ids })).status).toBe(200);
  expect(await read(request, questionId)).toMatchObject({ total: 0, answers: [] });
});

test('a visitor who has not passed the check is asked for it, and gets no cookie', async ({ page, request }) => {
  await page.goto('/');
  const stored = await call(page, 'GET', `/${questionId}`);
  expect(stored.state).toBe('open');
  const response = await request.post(`${PUBLIC}/api/polls/${questionId}`, {
    headers: { Origin: PUBLIC, Cookie: '' },
    data: { body: 'Hello' },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toMatchObject({ code: 'check_needed' });
  expect(response.headers()['set-cookie']).toBeUndefined();
});
