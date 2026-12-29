// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import AboutEditor from '@/app/admin/about-editor';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('an About image keeps both position values', async () => {
  const section = {
    id: 's1',
    label: 'Beginnings',
    heading: 'Heading',
    body: '',
    meta: '',
    image: { src: '/images/a.png', alt: '', focalX: 30, focalY: 50 },
    imageSide: 'left',
    imageShape: 'square',
  };
  vi.stubGlobal('fetch', async () =>
    Response.json({ intro: '', sections: [section], updatedAt: '2026-01-01T00:00:00Z' }),
  );
  render(<AboutEditor />);
  fireEvent.click(await screen.findByText('Heading'));
  const fromLeft = screen.getByLabelText<HTMLInputElement>(/^Focus point from the left/);
  const fromTop = screen.getByLabelText<HTMLInputElement>(/^Focus point from the top/);
  fireEvent.change(fromLeft, { target: { value: '80' } });
  expect([fromLeft.value, fromTop.value]).toEqual(['80', '50']);
  fireEvent.change(fromTop, { target: { value: '0' } });
  expect([fromLeft.value, fromTop.value]).toEqual(['80', '0']);
});
