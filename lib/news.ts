import { plainText } from './content-document';
import { parseRichText, type RichTextDocument } from './rich-text';

type Post = { summary: string; body: string; document: RichTextDocument | null };

/** What a post says without formatting. The summary comes first, when there is one. */
export function newsText({ summary, body, document }: Post) {
  const article = document ?? parseRichText(body);
  return summary || (article ? plainText({ ...article }) : body);
}

/** The start of a news post on one line, for lists and page descriptions. */
export function newsExcerpt(body: string, limit = 140) {
  const compact = body.replace(/\s+/g, ' ').trim();
  return compact.length > limit ? `${compact.slice(0, limit).trimEnd()}…` : compact;
}

/** What search engines and shared links say about a post that has no text of its own for them. */
export const newsDescription = (post: Post) => newsExcerpt(newsText(post), 157);
