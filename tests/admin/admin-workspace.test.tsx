// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import AdminWorkspace, { type PanelId } from '@/app/admin/admin-workspace';

vi.mock('next/navigation', () => ({
  usePathname: () => '/contact',
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));
vi.mock('@/app/admin/contact-inbox', () => ({ default: () => null }));

afterEach(cleanup);

const contact = {
  id: 1, email: 'old@example.test', phone_number: '', show_email: true, show_phone: false,
  github_url: null, linkedin_url: null, cv_url: null, updated_at: '2026-01-01T00:00:00Z',
};
const workspace = (unavailable: PanelId[] = []) => (
  <AdminWorkspace
    experiences={[]} experienceCount={0} threads={[]} threadCount={0} categories={[]} about={null} aboutSections={[]}
    profile={null} news={[]} projects={[]} footer={null}
    publicContact={unavailable.length ? null : contact} unavailable={unavailable}
  />
);
const email = () => screen.getByDisplayValue(/@example\.test$/);

test('an open editor keeps its unsaved text when a refresh fails', () => {
  const { rerender } = render(workspace());
  fireEvent.change(email(), { target: { value: 'new@example.test' } });

  rerender(workspace(['contact']));
  expect(screen.queryByText('Contact could not be loaded')).toBeNull();
  expect(email()).toHaveProperty('value', 'new@example.test');

  rerender(workspace());
  expect(email()).toHaveProperty('value', 'new@example.test');
});

test('an editor whose content never loaded stays closed until it has', () => {
  const { rerender } = render(workspace(['contact']));
  expect(screen.getByText('Contact could not be loaded')).toBeTruthy();
  expect(screen.queryByDisplayValue(/@/)).toBeNull();

  rerender(workspace());
  expect(email()).toHaveProperty('value', 'old@example.test');
});
