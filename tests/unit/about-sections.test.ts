import { describe, expect, test } from 'vitest';
import { prepareAboutSections } from '@/lib/about';

const id = '11111111-1111-4111-8111-111111111111';
const section = {
  id: `new-${id}`,
  label: ' Profile ',
  heading: ' Heading ',
  body: ' Body ',
  media_reference: '/portrait.jpg',
  media_alt: 'Portrait',
  media_position: 'left',
  media_shape: 'portrait',
  meta: 'Engineer',
};

describe('About sections', () => {
  test('keep the ID that the editor chose, and their image and order', () => {
    const [prepared] = prepareAboutSections([section]);
    expect(prepared).toMatchObject({
      id,
      label: 'Profile',
      heading: 'Heading',
      body: 'Body',
      media_reference: '/portrait.jpg',
      sort_order: 0,
    });
  });

  test.each([
    ['the same section twice', [section, section]],
    ['something that is not a section', [null]],
    ['an image address that runs code', [{ ...section, media_reference: 'javascript:alert(1)' }]],
  ])('refuse %s', (_, sections) => {
    expect(() => prepareAboutSections(sections)).toThrow();
  });
});
