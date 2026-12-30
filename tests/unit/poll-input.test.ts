import { expect, test } from 'vitest';
import { readPollInput } from '@/lib/server/poll-input';

const tea = { id: '11111111-1111-4111-8111-111111111111', label: ' Tea ' };
const coffee = { id: '22222222-2222-4222-8222-222222222222', label: 'Coffee' };
const poll = {
  kind: 'choice',
  question: 'Tea or coffee?',
  note: '',
  choices: [tea, coffee],
  published: true,
  endsAt: '2027-01-31T20:00:00+01:00',
  onHome: true,
  threadId: null,
};

test('a poll is read to its columns', () => {
  expect(readPollInput(poll)).toEqual({
    kind: 'choice',
    question: 'Tea or coffee?',
    note: '',
    choices: [{ ...tea, label: 'Tea' }, coffee],
    status: 'published',
    ends_at: '2027-01-31T19:00:00.000Z',
    on_home: true,
    thread_id: null,
  });
});

test('an open question has no choices', () => {
  expect(readPollInput({ ...poll, kind: 'question', endsAt: null })).toMatchObject({ choices: [], ends_at: null });
});

test.each([
  ['kind', { kind: 'quiz' }],
  ['question', { question: '  ' }],
  ['choices', { choices: [tea] }],
  ['choices', { choices: [tea, { ...coffee, label: 'tea' }] }],
  ['choices', { choices: [tea, { ...coffee, label: '' }] }],
  ['choices', { choices: [tea, { ...tea, label: 'Coffee' }] }],
  ['published', { published: 'yes' }],
  ['endsAt', { endsAt: 'soon' }],
  ['threadId', { threadId: 'lamp' }],
  ['note', { note: undefined }],
])('a mistake names its field: %s', (field, change) => {
  expect(() => readPollInput({ ...poll, ...change })).toThrow(expect.objectContaining({ field }));
});
