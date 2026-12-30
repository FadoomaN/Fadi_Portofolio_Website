import type { PublicUpdate } from './public-updates';
import { siteAddress } from './site-url';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
// XML has no way to write these, and one of them makes the whole feed unreadable.
const FORBIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

const escapeXml = (text: string) => text.replace(FORBIDDEN, '').replace(/[&<>"']/g, (character) => ESCAPES[character]);

/** A reader app shows only the title in its list, so it also names the project or thread. */
function titleOf({ title, parent, isRelease, version }: PublicUpdate) {
  const name = isRelease ? `${title} (${version})` : title;
  return parent ? `${parent.title}: ${name}` : name;
}

function entryOf(update: PublicUpdate) {
  return `<item>
<title>${escapeXml(titleOf(update))}</title>
<link>${escapeXml(siteAddress(update.path))}</link>
<guid isPermaLink="false">${update.id}-${Date.parse(update.happenedAt)}</guid>
<pubDate>${new Date(update.happenedAt).toUTCString()}</pubDate>
<description>${escapeXml(update.summary)}</description>
</item>`;
}

/** What is new on the site, for apps that follow websites (RSS 2.0). */
export const writeFeed = (site: { title: string; description: string }, updates: PublicUpdate[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escapeXml(site.title)}</title>
<link>${escapeXml(siteAddress('/'))}</link>
<description>${escapeXml(site.description)}</description>
<atom:link href="${escapeXml(siteAddress('/feed.xml'))}" rel="self" type="application/rss+xml"/>
${updates.map(entryOf).join('\n')}
</channel>
</rss>
`;
