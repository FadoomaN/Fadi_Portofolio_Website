type Titled = { title: string; kind: string };

/** Entries that hold every typed word in their title or kind. Titles that begin with the text come first. */
export function findEntries<T extends Titled>(entries: T[], typed: string): T[] {
  const search = plain(typed);
  if (!search) return entries;
  const words = search.split(/\s+/);
  const found = entries.filter(({ title, kind }) => {
    const text = plain(`${title} ${kind}`);
    return words.every((word) => text.includes(word));
  });
  const beginsWithSearch = ({ title }: T) => Number(plain(title).startsWith(search));
  return found.sort((a, b) => beginsWithSearch(b) - beginsWithSearch(a));
}

/** Without capitals and accents, so that "malmo" finds "Malmö". */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
