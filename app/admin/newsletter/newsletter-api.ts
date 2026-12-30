import { randomUuid } from '@/lib/uuid';
import { adminRequest } from '../admin-request';

/** A letter without a moment is not stored yet. */
export type Letter = {
  id: string;
  /** Written by the website itself, from what became new on Home. */
  isNews: boolean;
  subject: string;
  body: string;
  status: 'draft' | 'sending' | 'sent';
  recipients: number;
  sent: number;
  refused: number;
  updatedAt: string | null;
};
export type LetterText = Pick<Letter, 'subject' | 'body'>;
export type Reader = { id: string; email: string; createdAt: string; confirmedAt: string | null };
export type NewsSettings = { frequency: 'off' | 'daily' | 'weekly'; updatedAt: string };
export type Newsletter = {
  settings: NewsSettings;
  letters: Letter[];
  subscribers: Reader[];
  lettersADay: number;
  canSend: boolean;
};

export const NEWSLETTER = '/api/admin/newsletter';
export const LETTER_LIST = '/newsletter';
export const READER_LIST = '/newsletter/readers';
export const SUBJECT_MAX = 150;
export const BODY_MAX = 20_000;

const letterPath = (id: string) => `${NEWSLETTER}/letters/${id}`;

export const blankLetter = (text: LetterText = { subject: '', body: '' }): Letter => ({
  id: randomUuid(),
  isNews: false,
  ...text,
  status: 'draft',
  recipients: 0,
  sent: 0,
  refused: 0,
  updatedAt: null,
});

export const saveLetter = (id: string, text: LetterText, updatedAt: string | null) =>
  adminRequest<Letter>(letterPath(id), 'The letter was not saved.', {
    method: 'PUT',
    body: { ...text, updatedAt },
    expects: 'updatedAt',
  });

export const deleteLetter = (id: string) =>
  adminRequest(letterPath(id), 'The letter was not deleted.', { method: 'DELETE', body: {} });

export const testLetter = (id: string) =>
  adminRequest(`${letterPath(id)}/test`, 'The test was not sent.', { method: 'POST', body: {} });

export const sendLetter = (id: string, updatedAt: string | null) =>
  adminRequest<Letter>(`${letterPath(id)}/send`, 'It is not certain that the letter was sent. Open this page again.', {
    method: 'POST',
    body: { updatedAt },
    expects: 'status',
  });

export const removeReader = (id: string) =>
  adminRequest(`${NEWSLETTER}/subscribers/${id}`, 'The reader was not removed.', { method: 'DELETE', body: {} });

export const readers = (count: number) => (count === 1 ? '1 reader' : `${count} readers`);

export const confirmedReaders = ({ subscribers }: Newsletter) =>
  subscribers.filter(({ confirmedAt }) => confirmedAt).length;

/** How far a letter has come, in words. */
export function progressOf({ status, recipients, sent, refused }: Letter) {
  if (status === 'draft') return 'Draft';
  const reached = status === 'sending' ? `Sending, ${sent} of ${readers(recipients)}` : `Sent to ${readers(sent)}`;
  return refused ? `${reached}, ${refused} refused` : reached;
}
