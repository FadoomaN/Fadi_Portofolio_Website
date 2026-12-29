// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import AboutEditor from '@/app/admin/about-editor';
import ProjectBlockEditor from '@/app/admin/project-block-editor';
import type { AboutSectionRecord } from '@/lib/about';
import type { ProjectBlock } from '@/lib/projects';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function Blocks() {
  const [blocks, setBlocks] = useState<ProjectBlock[]>([
    { type: 'image', sort_order: 0, data: { mediaReference: '/images/a.png', alt: '', caption: '', positionX: 50, positionY: 50 } },
  ]);
  return <ProjectBlockEditor blocks={blocks} onChange={setBlocks} types={['image']} />;
}

test('a dev log image keeps both position values', () => {
  render(<Blocks />);
  fireEvent.click(screen.getByLabelText('TOP LEFT'));
  expect(screen.getByText('0% / 0%')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('RIGHT'));
  expect(screen.getByText('100% / 50%')).toBeTruthy();
});

test('a failed dev log image upload shows an error', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ error: 'The file is too large.' }), { status: 400 })));
  render(<Blocks />);
  fireEvent.change(screen.getByLabelText('UPLOAD IMAGE'), { target: { files: [new File(['x'], 'a.png', { type: 'image/png' })] } });
  expect((await screen.findByText('The file is too large.')).getAttribute('role')).toBe('alert');
});

test('an About image keeps both position values', () => {
  const section: AboutSectionRecord = {
    id: 's1', about_id: 1, label: 'Beginnings', heading: 'Heading', body: '', media_reference: '/images/a.png', media_alt: '',
    media_position: 'left', media_shape: 'square', media_position_x: 30, media_position_y: 50, meta: '', sort_order: 0, updated_at: '',
  };
  render(<AboutEditor about={null} sections={[section]} />);
  fireEvent.click(screen.getByText('Heading'));
  fireEvent.change(screen.getByLabelText('Horizontal'), { target: { value: '80' } });
  expect(screen.getByText('80% / 50%')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Vertical'), { target: { value: '0' } });
  expect(screen.getByText('80% / 0%')).toBeTruthy();
});
