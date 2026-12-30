'use client';

import './newsletter.css';
import LetterList from './letter-list';
import ReaderList from './reader-list';

/** Shows what the address names: `/newsletter` or `/newsletter/readers`. */
export default function NewsletterSection({ path: [view] }: { path: string[] }) {
  return view === 'readers' ? <ReaderList /> : <LetterList />;
}
