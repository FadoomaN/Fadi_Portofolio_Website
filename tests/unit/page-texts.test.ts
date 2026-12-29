import { describe, expect, test } from 'vitest';
import { shownTexts, SITE_TEXTS, writtenTexts } from '@/lib/page-texts';
import { readPageTexts } from '@/lib/server/page-text-input';

const empty = writtenTexts({});
const withHeading = (heading: unknown) => ({ ...empty, journey: { ...empty.journey, heading } });

describe('texts on the public pages', () => {
  test("are the site's own until the owner writes something", () => {
    expect(shownTexts({})).toEqual(SITE_TEXTS);
    expect(shownTexts(null)).toEqual(SITE_TEXTS);
    expect(shownTexts(withHeading('My road'))).toEqual({
      ...SITE_TEXTS,
      journey: { ...SITE_TEXTS.journey, heading: 'My road' },
    });
  });

  test('ignore stored values that the site does not know', () => {
    expect(writtenTexts({ journey: { heading: 5, colour: 'red' }, shop: { heading: 'Shop' } })).toEqual(empty);
  });

  test('are saved without spaces around them, and can be emptied', () => {
    expect(readPageTexts(withHeading(' My road ')).journey.heading).toBe('My road');
    expect(readPageTexts(empty)).toEqual(empty);
  });

  test.each([
    ['a text that is too long', withHeading('a'.repeat(81))],
    ['a missing text, so nothing stored is cleared', withHeading(undefined)],
    ['something that is not text', withHeading(5)],
  ])('refuse %s and name the text', (_, body) => {
    expect(() => readPageTexts(body)).toThrow(expect.objectContaining({ field: 'journey.heading' }));
  });

  test('refuse a form without a page', () => {
    expect(() => readPageTexts({ ...empty, footer: null })).toThrow('The form is incomplete');
  });
});
