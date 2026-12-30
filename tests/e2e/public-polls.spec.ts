import { randomUUID } from 'node:crypto';
import type { Poll } from '@/lib/polls';
import { rememberAsHuman } from './checked-visitor';
import { CHECK_TOKEN, passCheck } from './cloudflare-check';
import { expect, test, type Page } from './fixtures';
import { serviceClient } from './owner';

const PUBLIC = 'http://127.0.0.1:3111';
const mark = randomUUID().slice(0, 8);
const project = { id: randomUUID(), slug: `polls-${mark}` };
const log = { slug: `log-${mark}` };
const tea = { id: randomUUID(), label: 'Tea' };
const coffee = { id: randomUUID(), label: 'Coffee' };
const onHome = randomUUID();
const onProject = randomUUID();
const inLog = randomUUID();
const ended = randomUUID();
const polls = [onHome, onProject, inLog, ended];

test.use({ storageState: { cookies: [], origins: [] } });

test.beforeAll(async () => {
  const db = serviceClient();
  const choice = { kind: 'choice', choices: [tea, coffee], status: 'published' };
  const results = [
    await db.from('threads').insert({ ...project, title: 'E2E', destination: 'projects', status: 'published' }),
    await db.from('polls').insert(
      [
        { ...choice, id: onHome, question: `Home ${mark}?`, on_home: true },
        { ...choice, id: ended, question: `Ended ${mark}?`, ends_at: '2026-01-01T12:00:00Z', thread_id: project.id },
        { ...choice, id: inLog, question: `In a log ${mark}?` },
        { id: onProject, kind: 'question', question: `Words ${mark}?`, status: 'published', thread_id: project.id },
      ].map((poll) => ({ ends_at: null, thread_id: null, on_home: false, choices: [], ...poll })),
    ),
    await db.from('project_dev_logs').insert({
      ...log,
      project_id: project.id,
      title: 'E2E log',
      entry_date: '2026-01-01',
      status: 'published',
      document: { type: 'doc', content: [{ type: 'poll', attrs: { id: inLog } }] },
    }),
  ];
  for (const { error } of results) if (error) throw error;
});

test.afterAll(async () => {
  const db = serviceClient();
  const results = [
    await db.from('polls').delete().in('id', polls),
    await db.from('threads').delete().eq('id', project.id),
  ];
  for (const { error } of results) if (error) throw error;
});

const pollOn = (page: Page, question: string) => page.getByRole('region', { name: `${question} ${mark}?` });

/** Lets the visitor's browser count as one that has passed the check already. */
async function arriveAsHuman(page: Page) {
  const visitor = randomUUID();
  await rememberAsHuman(visitor);
  await page.context().addCookies([{ name: 'portfolio-visitor', value: visitor, url: PUBLIC }]);
}

test('a visitor votes on Home, sees the result, and finds it again', async ({ page }) => {
  await arriveAsHuman(page);
  await page.goto(PUBLIC);
  const poll = pollOn(page, 'Home');
  await expect(poll).not.toContainText('%');
  await poll.getByLabel('Coffee').check();
  await poll.getByRole('button', { name: 'Vote' }).click();
  await expect(poll.getByRole('listitem').filter({ hasText: 'Coffee' })).toContainText('100%');
  await expect(poll.getByText('Thank you for your vote.')).toBeFocused();

  await page.reload();
  await expect(poll.getByRole('listitem').filter({ hasText: 'Coffee' })).toContainText('Your vote');
  await expect(poll.getByRole('radio')).toHaveCount(0);
});

test('Cloudflare is asked only once somebody has voted, and the vote then counts', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await passCheck(page);
  // The server's side of the check needs Cloudflare. The page only has to act on its answers.
  const sent: { choice: string; turnstileToken?: string }[] = [];
  await page.route(`**/api/polls/${onHome}`, (route) => {
    const form = route.request().postDataJSON();
    sent.push(form);
    if (!form.turnstileToken) {
      return route.fulfill({ status: 403, json: { error: 'Please confirm.', code: 'check_needed' } });
    }
    const answered: Partial<Poll> = { hasAnswered: true, ownChoice: tea.id, total: 1, isOpen: true };
    const choices = [
      { ...tea, votes: 1 },
      { ...coffee, votes: 0 },
    ];
    return route.fulfill({
      json: { id: onHome, kind: 'choice', question: `Home ${mark}?`, answers: [], choices, ...answered },
    });
  });

  await page.goto(PUBLIC);
  const poll = pollOn(page, 'Home');
  await poll.getByLabel('Tea').check();
  expect(asked.some((address) => address.includes('cloudflare.com'))).toBe(false);
  await poll.getByRole('button', { name: 'Vote' }).click();
  await expect(poll.getByRole('listitem').filter({ hasText: 'Tea' })).toContainText('100%');
  expect(sent.map(({ choice, turnstileToken }) => [choice, turnstileToken])).toEqual([
    [tea.id, undefined],
    [tea.id, CHECK_TOKEN],
  ]);
});

test('a visitor answers in their own words, and it waits for the owner', async ({ page }) => {
  await arriveAsHuman(page);
  await page.goto(`${PUBLIC}/projects/${project.slug}`);
  const question = pollOn(page, 'Words');
  await question.getByLabel('Your answer').fill('A robot that walks');
  await question.getByRole('button', { name: 'Send answer' }).click();
  await expect(question).toContainText('once they have been read');
  await expect(question).not.toContainText('A robot that walks');
});

test('a poll that has ended shows its result to everybody', async ({ page }) => {
  await page.goto(`${PUBLIC}/projects/${project.slug}`);
  const poll = pollOn(page, 'Ended');
  await expect(poll).toContainText('Ended 1 Jan 2026');
  await expect(poll.getByRole('listitem')).toHaveCount(2);
  await expect(poll.getByRole('button')).toHaveCount(0);
});

test('a poll stands inside a dev log', async ({ page }) => {
  await page.goto(`${PUBLIC}/projects/${project.slug}/devlog/${log.slug}`);
  await expect(pollOn(page, 'In a log').getByRole('radio')).toHaveCount(2);
});
