// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import AboutEditor from '@/app/admin/about-editor';
import type { AboutSectionRecord } from '@/lib/about';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => { cleanup(); });

test('an About image keeps both position values', () => {
  const section: AboutSectionRecord = {
    id: 's1', about_id: 1, label: 'Beginnings', heading: 'Heading', body: '', media_reference: '/images/a.png', media_alt: '',
    media_position: 'left', media_shape: 'square', media_position_x: 30, media_position_y: 50, meta: '', sort_order: 0, updated_at: '',
  };
  render(<AboutEditor about={null} sections={[section]} />);
  fireEvent.click(screen.getByText('Heading'));
  const fromLeft = screen.getByLabelText<HTMLInputElement>(/^Focus point from the left/);
  const fromTop = screen.getByLabelText<HTMLInputElement>(/^Focus point from the top/);
  fireEvent.change(fromLeft, { target: { value: '80' } });
  expect([fromLeft.value, fromTop.value]).toEqual(['80', '50']);
  fireEvent.change(fromTop, { target: { value: '0' } });
  expect([fromLeft.value, fromTop.value]).toEqual(['80', '0']);
});
