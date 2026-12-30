import type { PublicUpdate } from '@/lib/public-updates';
import { siteAddress } from '@/lib/site-url';

const MOST_NEWS = 20;
const LONGEST_SUBJECT = 150;

/** Letters come from a person, unlike the notifications to the owner. */
const FROM = { fromName: 'Fadi Al Hazim' };

/** What to call an item outside its page. It also names the project or thread. */
const nameOf = ({ title, parent, isRelease, version }: PublicUpdate) => {
  const name = isRelease ? `${title} (${version})` : title;
  return parent ? `${parent.title}: ${name}` : name;
};

const shorten = (text: string) =>
  text.length > LONGEST_SUBJECT ? `${text.slice(0, LONGEST_SUBJECT - 1).trimEnd()}…` : text;

/** The news in the words of the home page. Null when there is nothing to tell. */
export function writeNews(updates: PublicUpdate[]) {
  if (!updates.length) return null;
  const shown = updates.slice(0, MOST_NEWS);
  const items = shown.map((update) =>
    [nameOf(update), update.summary, siteAddress(update.path)].filter(Boolean).join('\n'),
  );
  const more = updates.length > shown.length ? [`There is more on ${siteAddress('/')}`] : [];
  const others = updates.length - 1;
  const subject = others ? `${nameOf(updates[0])}, and ${others} more` : nameOf(updates[0]);
  return { subject: shorten(subject), body: [...items, ...more].join('\n\n') };
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ESCAPES[character]);

/** An address in the text, without the punctuation of the sentence around it. */
const ADDRESS = /https:\/\/[^\s<>"]*[^\s<>".,;:!?)]/g;

function linkAddresses(text: string) {
  let html = '';
  let written = 0;
  for (const { 0: address, index } of text.matchAll(ADDRESS)) {
    const safe = escapeHtml(address);
    html += `${escapeHtml(text.slice(written, index))}<a href="${safe}">${safe}</a>`;
    written = index + address.length;
  }
  return html + escapeHtml(text.slice(written));
}

const paragraph = (text: string) => `<p>${linkAddresses(text).replaceAll('\n', '<br>')}</p>`;

const paragraphs = (body: string) =>
  body
    .split(/\n{2,}/)
    .filter((text) => text.trim())
    .map(paragraph)
    .join('\n');

const pageWithToken = (path: string, token: string) => siteAddress(`${path}?token=${token}`);

/** A letter for one reader, with their own link to leave. */
export function writeLetter({ subject, body, token }: { subject: string; body: string; token: string }) {
  const leave = pageWithToken('/newsletter/leave', token);
  const footer = `You get this because you subscribed on ${siteAddress('/')}\nLeave the newsletter: ${leave}`;
  return {
    ...FROM,
    subject,
    text: `${body}\n\n--\n${footer}`,
    html: `<div style="max-width:36rem;margin:0 auto;font:16px/1.6 sans-serif">\n${paragraphs(body)}\n<hr>\n<small>${paragraph(footer)}</small>\n</div>`,
    // Mail apps show their own button to leave, which sends a request to this address (RFC 8058).
    headers: {
      'List-Unsubscribe': `<${pageWithToken('/api/newsletter/leave', token)}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
}

export const writeConfirmation = (token: string) => ({
  ...FROM,
  subject: 'Confirm that you want news from Fadi Al Hazim',
  text: [
    `Somebody entered this address for the newsletter on ${siteAddress('/')}`,
    `Confirm that it was you: ${pageWithToken('/newsletter/confirm', token)}`,
    'If it was not you, do nothing. You will not get any more mail, and the address is deleted within a week.',
  ].join('\n\n'),
});
