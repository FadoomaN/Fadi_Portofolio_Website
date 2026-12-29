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
  // The contact panel also loads the message inbox.
  request.mockImplementation(() => respond({ messages: [] }));
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const experience = {
  id: 'e1', organization: 'Lab', role: 'Engineer', employment_type: '', location: '', summary: '', start_date: '2025-01-01',
  end_date: null, is_current: true, status: 'draft', sort_order: 0, updated_at: '',
};
function openPanel(path: string, changes: Partial<Parameters<typeof AdminWorkspace>[0]> = {}) {
  pathname = path;
  const props = {
    experiences: [experience, { ...experience, id: 'e2', organization: 'Factory' }], threads: [], categories: [], threadCount: 0,
    about: null, aboutSections: [], publicContact: { id: 1, email: 'old@example.com' }, experienceCount: 2, profile: null,
    footer: null,
  } as unknown as Parameters<typeof AdminWorkspace>[0];
  return render(<AdminWorkspace {...props} {...changes} />);
}

const retype = (from: string, to: string) => fireEvent.change(screen.getByDisplayValue(from), { target: { value: to } });

test('leaving an unchanged editor does not ask anything', () => {
  openPanel('/contact');
  fireEvent.click(screen.getAllByRole('button', { name: /Content/ })[0]);
  expect(confirm).not.toHaveBeenCalled();
  expect(router.push).toHaveBeenCalledWith('/content');
});

test('another panel does not open until unsaved contact details are dealt with', () => {
  openPanel('/contact');
  retype('old@example.com', 'new@example.com');
  const contentButton = screen.getAllByRole('button', { name: /Content/ })[0];
  fireEvent.click(contentButton);
  expect(router.push).not.toHaveBeenCalled();
  expect(screen.getByDisplayValue('new@example.com')).toBeTruthy();
  confirm.mockReturnValue(true);
  fireEvent.click(contentButton);
  expect(router.push).toHaveBeenCalledWith('/content');
});

test('choosing another career entry keeps unsaved text', () => {
  openPanel('/career');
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
  const back = () => !navigation.dispatchEvent(Object.assign(new Event('navigate', { cancelable: true }), {
    navigationType: 'traverse', destination: { sameDocument: true },
  }));
  expect([close(), back()]).toEqual([false, false]);
  retype('old@example.com', 'new@example.com');
  expect([close(), back()]).toEqual([true, true]);
  confirm.mockReturnValue(true);
  expect(back()).toBe(false);
});

test.each([
  ['the server refuses', () => respond({ error: 'Enter a valid public email address.' }, 400), 'Enter a valid public email address.'],
  ['the connection drops', () => Promise.reject(new TypeError('Failed to fetch')), /changes were not saved/],
])('contact settings show an error when %s', async (_, answer, message) => {
  request.mockImplementation((url) => String(url).endsWith('/content') ? answer() : respond({ messages: [] }));
  openPanel('/contact');
  retype('old@example.com', 'new@example.com');
  fireEvent.click(screen.getByText('Save Contact'));
  const alert = await screen.findByText(message);
  expect(alert.getAttribute('role')).toBe('alert');
  expect(screen.queryByText('Public contact settings saved.')).toBeNull();
  expect(screen.getByDisplayValue('new@example.com')).toBeTruthy();
});

test.each(['/about', '/career'])('clicking inside the text on %s does not press a toolbar button', (path) => {
  const { container } = openPanel(path);
  const pressed = vi.fn();
  for (const button of container.querySelectorAll('.rich-text-toolbar button')) button.addEventListener('click', pressed);
  const text = container.querySelector('.tiptap');
  expect(text).not.toBeNull();
  fireEvent.click(text!);
  expect(pressed).not.toHaveBeenCalled();
});

test('an editor whose content could not be loaded stays closed', () => {
  openPanel('/contact', { publicContact: null, unavailable: ['contact'] });
  expect(screen.getByRole('alert').textContent).toContain('Contact could not be loaded');
  expect(screen.queryByText('Save Contact')).toBeNull();
});
