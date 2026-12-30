/** The kinds of pages that visitors can react to. */
export type FeedbackOn = 'project' | 'thread' | 'story';

export const ON: Record<FeedbackOn, string> = {
  project: 'Project',
  thread: 'Journey thread',
  story: 'Story',
};

export type PageCounts = {
  on: FeedbackOn;
  title: string;
  path: string;
  likes: number;
  dislikes: number;
  /** Those that visitors can see. */
  comments: number;
  /** Those that wait until the owner has read them. */
  waiting: number;
  latestAt: string;
};

export const COLUMNS = [
  ['latestAt', 'Page'],
  ['likes', 'Likes'],
  ['dislikes', 'Dislikes'],
  ['comments', 'Comments'],
] as const;
export type Column = (typeof COLUMNS)[number][0];

/** The highest number first. Pages with the same number keep the latest activity first. */
export function sortedBy(pages: PageCounts[], column: Column) {
  const latestFirst = pages.toSorted((one, other) => other.latestAt.localeCompare(one.latestAt));
  if (column === 'latestAt') return latestFirst;
  return latestFirst.sort((one, other) => other[column] - one[column]);
}
