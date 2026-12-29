import { describe, expect, test } from 'vitest';
import { readContactDetails } from '@/lib/server/contact-details';

const form = {
  email: ' Hello@Example.test ',
  phoneNumber: '+46 (70) 000-00 00',
  showEmail: true,
  showPhone: false,
  githubUrl: 'https://github.com/example',
  linkedinUrl: '',
  cvUrl: '',
};

describe('contact details', () => {
  test('are stored in one form, and empty fields as nothing', () => {
    expect(readContactDetails(form)).toEqual({
      email: 'hello@example.test',
      phone_number: '+46700000000',
      show_email: true,
      show_phone: false,
      github_url: 'https://github.com/example',
      linkedin_url: null,
      cv_url: null,
    });
  });

  test.each([
    ['an address without a domain', { email: 'hello' }, 'email'],
    ['a number without a country code', { phoneNumber: '0700000000' }, 'phoneNumber'],
    ['a link that is not https', { cvUrl: 'http://example.test/cv.pdf' }, 'cvUrl'],
    ['a switch that is not on or off', { showEmail: 'yes' }, 'showEmail'],
    ['a missing field, so nothing stored is cleared', { linkedinUrl: undefined }, 'linkedinUrl'],
  ])('refuse %s and name the field', (_, change, field) => {
    expect(() => readContactDetails({ ...form, ...change })).toThrow(expect.objectContaining({ field }));
  });
});
