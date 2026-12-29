import { expect, test } from 'vitest';
import { highlightCode } from '@/lib/prism';
import { PROJECT_CODE_LANGUAGES } from '@/lib/projects';

const languages = PROJECT_CODE_LANGUAGES.filter((language) => language !== 'other');

test.each(languages)('%s is highlighted', (language) => {
  const sample = '<a href="x"></a> #include "x" { "a": 1, color: red; } if return mov eax, 1 select';
  expect(highlightCode(sample, language)).toContain('class="token');
});

test('an unknown language is shown as escaped text', () => {
  expect(highlightCode('<script>a & b</script>', 'other')).toBe('&lt;script>a &amp; b&lt;/script>');
});
