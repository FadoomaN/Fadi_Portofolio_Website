import { expect, test } from 'vitest';
import { contentSecurityPolicy } from '@/lib/content-security-policy';

const directive = (policy: string, name: string) => policy.split('; ').find((part) => part.startsWith(`${name} `));

test('scripts need the nonce of this response', () => {
  const scripts = directive(contentSecurityPolicy('abc', 'https://project.supabase.co'), 'script-src');
  expect(scripts).toContain("'nonce-abc'");
  expect(scripts).not.toContain('unsafe');
});

test('the browser may only talk to this site and its Supabase project', () => {
  expect(directive(contentSecurityPolicy('abc', 'https://project.supabase.co/path'), 'connect-src')).toBe(
    "connect-src 'self' https://project.supabase.co",
  );
});
