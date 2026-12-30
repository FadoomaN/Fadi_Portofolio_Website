/** A poll or an open question as one visitor sees it. */
export type Poll = {
  id: string;
  kind: 'choice' | 'question';
  question: string;
  note: string;
  endsAt: string | null;
  isOpen: boolean;
  hasAnswered: boolean;
  /** What this visitor voted for. */
  ownChoice: string | null;
  /** All votes, or the written answers that the owner has let through. */
  total: number;
  /** The votes are null until the visitor has answered or the poll has ended. */
  choices: { id: string; label: string; votes: number | null }[];
  /** Newest first. One more than POLL_ANSWERS_PER_PAGE means that there are others after them. */
  answers: PollAnswer[];
  /** Whether the check for people is set up. Without it, nobody can answer. */
  checksReady: boolean;
  turnstileSiteKey?: string;
};
export type PollAnswer = { id: string; author: string; body: string; createdAt: string };

export const POLL_ANSWERS_PER_PAGE = 20;
export const MAX_CHOICES = 10;
