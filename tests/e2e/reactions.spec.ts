import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { serviceClient } from './owner';
import { localSupabase } from './supabase';

const threadId = randomUUID();
const storyId = randomUUID();
const entryId = randomUUID();

test.beforeAll(async () => {
  const db = serviceClient();
  const results = [
    await db
      .from('threads')
      .insert({ id: threadId, title: 'E2E', slug: `e2e-${threadId}`, destination: 'journey', status: 'published' }),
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
  const { error } = await serviceClient().from('threads').delete().eq('id', threadId);
  if (error) throw error;
});

test('a visitor can like a story and take it back', async ({ request }) => {
  const react = async (value: number) => {
    const response = await request.post('http://127.0.0.1:3111/api/feedback', {
      headers: { Origin: 'http://127.0.0.1:3111' },
      data: { entry: entryId, action: 'reaction', value },
    });
    return { status: response.status(), ...(await response.json()) };
  };
  expect(await react(1)).toMatchObject({ status: 200, likes: 1, vote: 1 });
  expect(await react(0)).toMatchObject({ status: 200, likes: 0, vote: 0 });
});

test('reactions are only accepted through the website', async () => {
  const { url, publishableKey } = localSupabase();
  const { error } = await createClient(url, publishableKey).rpc('submit_entry_feedback', {
    p_entry: entryId,
    p_visitor: randomUUID(),
    p_action: 'reaction',
    p_value: 1,
  });
  expect(error?.code).toBe('42501');
});
