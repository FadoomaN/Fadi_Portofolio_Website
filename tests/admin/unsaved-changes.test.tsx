// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import AdminWorkspace from '@/app/admin/admin-workspace';

const router = { push: vi.fn(), refresh: vi.fn() };
let pathname = '/';
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname: () => pathname }));

const confirm = vi.fn(() => false);
const respond = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));
const request = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubGlobal('confirm', confirm);
  vi.stubGlobal('fetch', request);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const experience = {
  id: 'e1',
  organization: 'Lab',
  role: 'Engineer',
  employment_type: '',
  location: '',
  summary: '',
  start_date: '2025-01-01',
  end_date: null,
  is_current: true,
  status: 'draft',
  sort_order: 0,
  image: null,
  updated_at: '',
};
const STORED: Record<string, unknown> = {
  '/api/admin/experiences': { experiences: [experience, { ...experience, id: 'e2', organization: 'Factory' }] },
  '/api/admin/about': { intro: '', sections: [], updatedAt: '2026-01-01T00:00:00Z' },
};
function openPanel(path: string, changes: Partial<Parameters<typeof AdminWorkspace>[0]> = {}) {
  pathname = path;
  const props = {
    threads: [],
    categories: [],
    publicContact: { id: 1, email: 'old@example.com' },
    footer: null,
  } as unknown as Parameters<typeof AdminWorkspace>[0];
  return render(<AdminWorkspace {...props} {...changes} />);
}

const retype = (from: string, to: string) =>
  fireEvent.change(screen.getByDisplayValue(from), { target: { value: to } });

test('leaving an unchanged editor does not ask anything', () => {
  openPanel('/contact');
  fireEvent.click(screen.getByRole('link', { name: 'Content' }));
  expect(confirm).not.toHaveBeenCalled();
  expect(router.push).toHaveBeenCalledWith('/content');
});

test('another panel does not open until unsaved contact details are dealt with', () => {
  openPanel('/contact');
  retype('old@example.com', 'new@example.com');
  const contentButton = screen.getByRole('link', { name: 'Content' });
  fireEvent.click(contentButton);
  expect(router.push).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('new@example.com')).toBeTruthy();
  confirm.mockReturnValue(true);
  fireEvent.click(contentButton);
  expect(router.push).toHaveBeenCalledWith('/content');
});

test('choosing another career entry keeps unsaved text', async () => {
  request.mockImplementation((path) => respond(STORED[String(path)]));
  openPanel('/career');
  await screen.findByDisplayValue('Lab');
  retype('Lab', 'Laboratory');
  fireEvent.click(screen.getByText('Factory'));
  expect(confirm).toHaveBeenCalledOnce();
  expect(screen.getByDisplayValue('Laboratory')).toBeTruthy();
});

test('closing the tab and pressing Back are guarded', () => {
  const navigation = new EventTarget();
  vi.stubGlobal('navigation', navigation);
  openPanel('/contact');
  const close = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
  const back = () =>
    !navigation.dispatchEvent(
      Object.assign(new Event('navigate', { cancelable: true }), {
        navigationType: 'traverse',
        destination: { sameDocument: true },
      }),
    );
  expect([close(), back()]).toEqual([false, false]);
  retype('old@example.com', 'new@example.com');
  expect([close(), back()]).toEqual([true, true]);
  confirm.mockReturnValue(true);
  expect(back()).toBe(false);
});

test.each([
  [
    'the server refuses',
    () => respond({ error: 'Enter a valid public email address.' }, 400),
    'Enter a valid public email address.',
  ],
  ['the connection drops', () => Promise.reject(new TypeError('Failed to fetch')), /changes were not saved/],
])('contact settings show an error when %s', async (_, answer, message) => {
  request.mockImplementation(answer);
  openPanel('/contact');
  retype('old@example.com', 'new@example.com');
  fireEvent.click(screen.getByText('Save contact details'));
  const alert = await screen.findByText(message);
  expect(alert.getAttribute('role')).toBe('alert');
  expect(screen.queryByText('Contact details saved.')).toBeNull();
  expect(screen.getByDisplayValue('new@example.com')).toBeTruthy();
});

test.each(['/about', '/career'])('clicking inside the text on %s does not press a toolbar button', async (path) => {
  request.mockImplementation((address) => respond(STORED[String(address)]));
  const { container } = openPanel(path);
  await vi.waitFor(() => expect(container.querySelector('.tiptap')).not.toBeNull());
  const pressed = vi.fn();
  for (const button of container.querySelectorAll('.rich-text-toolbar button'))
    button.addEventListener('click', pressed);
  fireEvent.click(container.querySelector('.tiptap')!);
  expect(pressed).not.toHaveBeenCalled();
});

test('an editor whose content could not be loaded stays closed', () => {
  openPanel('/contact', { publicContact: null, unavailable: ['contact'] });
  expect(screen.getByRole('alert').textContent).toContain('Contact could not be loaded');
  expect(screen.queryByText('Save contact details')).toBeNull();
});
