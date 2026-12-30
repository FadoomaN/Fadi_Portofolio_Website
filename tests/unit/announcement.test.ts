import { expect, test } from 'vitest';
import { currentAnnouncement, type SiteDetails } from '@/lib/site-settings';

const NOW = Date.parse('2027-01-05T12:00:00Z');
const announcing = (endsAt: string | null): SiteDetails => ({
  title: '',
  description: '',
  image: null,
  announcement: { text: 'New release', href: null, endsAt },
});

test('an announcement is shown until its end', () => {
  expect(currentAnnouncement(announcing(null), NOW)?.text).toBe('New release');
  expect(currentAnnouncement(announcing('2027-01-06T00:00:00Z'), NOW)?.text).toBe('New release');
  expect(currentAnnouncement(announcing('2027-01-05T12:00:00Z'), NOW)).toBeNull();
});

test('nothing is announced without settings', () => {
  expect(currentAnnouncement(null, NOW)).toBeNull();
});
