import { expect, test } from 'vitest';
import { entryPath, outsideLink, repositoryLink } from '@/lib/project-links';

test('an entry has an address under its project', () => {
  expect(entryPath('robot', 'first-steps')).toBe('/projects/robot/devlog/first-steps');
});

test('only https addresses lead out of the site', () => {
  expect(outsideLink('https://example.test/app')).toBe('https://example.test/app');
  for (const address of ['http://example.test', 'javascript:alert(1)', '/projects', 'https://a b', '', null]) {
    expect(outsideLink(address), String(address)).toBeUndefined();
  }
});

test('the repository name wins over the address that was typed', () => {
  const typed = 'https://github.com/other/place';
  expect(repositoryLink({ project_repository: 'owner/robot', github_url: typed })).toBe(
    'https://github.com/owner/robot',
  );
  expect(repositoryLink({ project_repository: 'owner/..', github_url: typed })).toBe(typed);
  expect(repositoryLink({ project_repository: null, github_url: 'javascript:alert(1)' })).toBeUndefined();
});
