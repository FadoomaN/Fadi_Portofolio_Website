/** The start of a news post on one line, for lists and page descriptions. */
export function newsExcerpt(body: string, limit = 140) {
  const compact = body.replace(/\s+/g, ' ').trim();
  return compact.length > limit ? `${compact.slice(0, limit).trimEnd()}…` : compact;
}
