import { isSiteHostname } from '@/lib/hosts';

type Kind = 'project' | 'devlog' | 'thread' | 'journey' | 'news' | 'about';
/** A published page. `content` is searched for links, however deep they are. */
export type Page = { kind: Kind; id: string | null; title: string; address: string | null; content: unknown };

const SECTIONS = ['/', '/about', '/contact', '/experiences', '/journey', '/projects'];

/** The public address, or null when the thread or project it belongs to is not published. */
export function addressOf(kind: Kind, slug: string, parent?: string) {
  switch (kind) {
    case 'project':
      return `/projects/${slug}`;
    case 'thread':
      return `/journey/${slug}`;
    case 'news':
      return `/news/${slug}`;
    case 'about':
      return '/about';
    case 'devlog':
      return parent ? `/projects/${parent}/devlog/${slug}` : null;
    case 'journey':
      return parent ? `/journey/${parent}/${slug}` : null;
  }
}

/** The path of a link to this site, or null for any other text. */
function internalPath(text: string) {
  if (!/^(\/(?!\/)|https?:\/\/)\S*$/.test(text)) return null;
  try {
    const url = new URL(text, 'https://fadialhazim.com');
    if (!isSiteHostname(url.hostname) || url.hostname.startsWith('admin.')) return null;
    return url.pathname.replace(/(.)\/$/, '$1');
  } catch {
    return null;
  }
}

function* textsIn(value: unknown): Generator<string> {
  if (typeof value === 'string') {
    // The earlier editors stored formatted text as JSON in a string.
    if (value.startsWith('{')) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(value);
      } catch {
        /* It is ordinary text. */
      }
      if (parsed) {
        yield* textsIn(parsed);
        return;
      }
    }
    yield value;
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) yield* textsIn(child);
  }
}

/** Links between pages of this site that lead nowhere. Files, such as images, are left out. */
export function findBrokenLinks(pages: Page[], earlier: (string | null)[]) {
  const known = new Set([...SECTIONS, ...earlier, ...pages.map(({ address }) => address)]);
  for (const { kind, address } of pages) if (kind === 'project') known.add(`${address}/devlog`);
  return pages
    .filter(({ address }) => address)
    .flatMap(({ kind, id, title, content }) => {
      const links = new Set(
        [...textsIn(content)].filter((text) => {
          const path = internalPath(text);
          return path !== null && !/\.\w+$/.test(path) && !known.has(path);
        }),
      );
      return [...links].map((href) => ({ kind, id, title, href }));
    });
}
