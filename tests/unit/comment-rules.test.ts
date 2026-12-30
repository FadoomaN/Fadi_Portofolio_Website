import { describe, expect, test } from 'vitest';
import { readCommentRules, shouldHold } from '@/lib/server/comment-rules';

const none = { holdAll: false, holdLinks: false, words: [] };

describe('comments that wait for the owner', () => {
  test('are none without rules', () => {
    expect(shouldHold(none, 'Reader', 'See https://example.test')).toBe(false);
  });

  test('can be all of them', () => {
    expect(shouldHold({ ...none, holdAll: true }, 'Reader', 'Hello')).toBe(true);
  });

  test.each([
    ['https://example.test', true],
    ['www.example.test', true],
    ['cheap-shoes.shop', true],
    ['I used 3.3V. It worked', false],
    ['main.c did not compile', false],
  ])('can be those with a link: %s', (text, isHeld) => {
    expect(shouldHold({ ...none, holdLinks: true }, 'Reader', text)).toBe(isHeld);
  });

  test.each([
    ['You are an ASS', 'ass', true],
    ['A first class robot', 'ass', false],
    ['Köp nu, billigt!', 'köp nu', true],
    ['What is C++?', 'c++', true],
    ['ｆｒｅｅ money', 'free', true],
  ])('can be those with a chosen word: %s, %s', (text, word, isHeld) => {
    expect(shouldHold({ ...none, words: [word] }, 'Reader', text)).toBe(isHeld);
    expect(shouldHold({ ...none, words: [word] }, text, 'Hello')).toBe(isHeld);
  });
});

describe('the rules', () => {
  test('keep each word once, without spaces around it', () => {
    expect(readCommentRules({ ...none, words: [' Casino ', 'casino', ''] }).words).toHaveLength(1);
  });

  test.each([
    ['too many words', { words: Array.from({ length: 201 }, (_, index) => `word${index}`) }, 'words'],
    ['a word that is too long', { words: ['a'.repeat(61)] }, 'words'],
    ['something that is not a list', { words: 'casino' }, 'words'],
    ['a missing choice', { holdLinks: undefined }, 'holdLinks'],
  ])('refuse %s', (_, change, field) => {
    expect(() => readCommentRules({ ...none, ...change })).toThrow(expect.objectContaining({ field }));
  });
});
