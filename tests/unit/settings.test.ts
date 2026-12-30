import { describe, expect, test } from 'vitest';
import { NORMAL_PLACEMENT } from '@/lib/logo';
import { readHome, readSite } from '@/lib/server/settings';

const id = '11111111-1111-4111-8111-111111111111';
const home = { now: '', pinned: [], sections: [] };
const without = (form: object, field: string) => ({ ...form, [field]: undefined });
const site = { title: '', description: '', image: null, announcement: null };

describe('homepage settings', () => {
  test('keep the order of the pinned items and the sections', () => {
    const value = {
      now: ' Building a board ',
      pinned: [
        { kind: 'project', id, extra: 1 },
        { kind: 'news', id: id.replace('1111', '2222') },
      ],
      sections: [
        { name: 'news', visible: false },
        { name: 'projects', visible: true },
      ],
    };
    expect(readHome(value)).toEqual({
      now: 'Building a board',
      sections: value.sections,
      pinned: [
        { kind: 'project', id },
        { kind: 'news', id: id.replace('1111', '2222') },
      ],
    });
  });

  test.each([
    ['text that is too long', { now: 'a'.repeat(281) }, 'The text can be up to 280 characters.'],
    ['an unknown kind', { pinned: [{ kind: 'secret', id }] }, 'A pinned item is invalid.'],
    [
      'the same item twice',
      {
        pinned: [
          { kind: 'project', id },
          { kind: 'project', id },
        ],
      },
      'An item can be pinned once.',
    ],
    ['too many items', { pinned: Array(13).fill({ kind: 'project', id }) }, 'Pin up to 12 items.'],
    ['a list that is not one', { sections: 'all' }, 'Use up to 20 sections.'],
    ['a bad section name', { sections: [{ name: 'A b', visible: true }] }, 'A section is invalid.'],
    [
      'the same section twice',
      {
        sections: [
          { name: 'a', visible: true },
          { name: 'a', visible: false },
        ],
      },
      'A section can be listed once.',
    ],
  ])('refuse %s', (_, change, message) => {
    expect(() => readHome({ ...home, ...change })).toThrow(message);
  });
});

test('the picture of the homepage can be set, removed or left as it is', () => {
  const image = { src: '/me.jpg', alt: 'Me', focalX: 40, focalY: 10 };
  expect(readHome({ ...home, image })).toMatchObject({ image });
  expect(readHome({ ...home, image: null })).toMatchObject({ image: null });
  expect(readHome(home)).not.toHaveProperty('image');
  expect(() => readHome({ ...home, image: { src: 'javascript:alert(1)' } })).toThrow('The picture needs');
});

test.each(['now', 'pinned', 'sections'])('homepage settings without %s are refused', (field) => {
  expect(() => readHome(without(home, field))).toThrow('The form is incomplete');
});
test.each(['title', 'description', 'image', 'announcement'])('site settings without %s are refused', (field) => {
  expect(() => readSite(without(site, field))).toThrow('The form is incomplete');
});

test('the logo can be set, removed or left as it is', () => {
  const logo = { src: '/logo.png', followsTheme: true };
  expect(readSite({ ...site, logo })).toMatchObject({ logo: { ...logo, ...NORMAL_PLACEMENT } });
  expect(readSite({ ...site, logo: null })).toMatchObject({ logo: null });
  expect(readSite(site)).not.toHaveProperty('logo');
  expect(() => readSite({ ...site, logo: { ...logo, src: 'javascript:alert(1)' } })).toThrow('The logo needs');
  expect(() => readSite({ ...site, logo: { src: '/logo.png' } })).toThrow('The logo is invalid.');
});

test('the size and position of the logo stay within their limits', () => {
  const logo = { src: '/logo.png', followsTheme: false };
  const placement = { headerSize: 120, processorSize: 40, processorX: -30, processorY: 12 };
  expect(readSite({ ...site, logo: { ...logo, ...placement } })).toMatchObject({ logo: { ...logo, ...placement } });
  for (const wrong of [{ headerSize: 141 }, { processorSize: 39 }, { processorX: 1.5 }, { processorY: '5' }]) {
    expect(() => readSite({ ...site, logo: { ...logo, ...wrong } })).toThrow('outside its limits');
  }
});

describe('site settings', () => {
  test('read an announcement with an end date', () => {
    const announcement = { text: ' Open day ', href: '/news/open-day', endsAt: '2027-01-01T12:00:00+01:00' };
    expect(readSite({ ...site, announcement }).announcement).toEqual({
      text: 'Open day',
      href: '/news/open-day',
      endsAt: '2027-01-01T11:00:00.000Z',
    });
  });

  test.each([
    ['a long title', { title: 'a'.repeat(71) }, 'Title can be up to 70 characters.'],
    [
      'an unsafe image',
      { image: { src: 'javascript:alert(1)' } },
      'The sharing image needs an https:// address or a local path.',
    ],
    ['an empty announcement', { announcement: { text: ' ' } }, 'Write the announcement, or remove it.'],
    [
      'an unsafe link',
      { announcement: { text: 'Hi', href: 'javascript:alert(1)' } },
      'The link needs an https:// address or a path on this site.',
    ],
    ['a bad end date', { announcement: { text: 'Hi', endsAt: 'soon' } }, 'The end date is invalid.'],
  ])('refuse %s', (_, change, message) => {
    expect(() => readSite({ ...site, ...change })).toThrow(message);
  });
});
