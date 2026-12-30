import { expect, test, vi } from 'vitest';
import { sharingMetadata } from '@/lib/sharing-metadata';

const { loadSiteDetails } = vi.hoisted(() => ({ loadSiteDetails: vi.fn() }));
vi.mock('@/lib/site-settings', () => ({ loadSiteDetails }));

const story = { title: 'Black belt', within: ['Karate', 'Journey'], description: 'How I got it', path: '/journey/a/b' };

test('a shared link shows the page itself', async () => {
  loadSiteDetails.mockResolvedValue(null);
  const metadata = await sharingMetadata({ ...story, image: { src: '/belt.jpg' } });
  expect(metadata).toMatchObject({
    title: 'Black belt — Karate — Journey — Fadi Al Hazim',
    description: 'How I got it',
    openGraph: { title: 'Black belt', url: '/journey/a/b', images: [{ url: '/belt.jpg', alt: 'Black belt' }] },
  });
});

test('a page without a description or image uses those of the site', async () => {
  const image = { src: '/site.jpg', alt: 'The site' };
  loadSiteDetails.mockResolvedValue({ description: 'My site', image });
  const shared = { description: 'My site', images: [{ url: '/site.jpg', alt: 'The site' }] };
  expect(await sharingMetadata({ ...story, description: '' })).toMatchObject({
    description: 'My site',
    openGraph: shared,
    twitter: shared,
  });
});

test('a page still has a description when the site has none', async () => {
  loadSiteDetails.mockResolvedValue(null);
  expect((await sharingMetadata({ ...story, description: '' })).description).toBe('Creative developer in Sweden.');
});
