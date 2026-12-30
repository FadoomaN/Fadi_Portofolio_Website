import { expect, test } from 'vitest';
import { findPlace } from '@/lib/server/find-place';

// Addresses of the Royal Institute of Technology and the Swedish University Network.
test('finds the city and country of an address, in the list on this computer', async () => {
  expect(await findPlace('130.237.28.40')).toMatch(/^Stockholm.*, Sweden$/);
  expect(await findPlace('2001:6b0:1::1')).toMatch(/, Sweden$/);
});

test('says nothing about an address without a place', async () => {
  expect(await findPlace('192.168.1.1')).toBeNull();
  expect(await findPlace('unknown')).toBeNull();
  expect(await findPlace(null)).toBeNull();
});
