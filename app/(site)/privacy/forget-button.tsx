'use client';

import { useState } from 'react';
import { fetchAnswer } from '@/app/fetch-answer';
import { showStoredTheme } from '@/app/theme';
import styles from './privacy.module.css';

const FAILED = 'The cookies could not be removed. Please try again.';

/** Empties what the site stored in this browser. The cookies are out of reach for a script, so the server removes them. */
async function forgetEverything() {
  await fetchAnswer('/api/privacy/forget', { method: 'POST', body: '{}' }, FAILED);
  localStorage.clear();
  sessionStorage.clear();
  showStoredTheme();
}

export default function ForgetButton() {
  const [answer, setAnswer] = useState('');

  const forget = () => {
    setAnswer('');
    forgetEverything().then(
      () => setAnswer('Done. This browser has nothing left from this site.'),
      (reason: Error) => setAnswer(reason.message),
    );
  };

  return (
    <div className={styles.action}>
      <button className="button button-outline" type="button" onClick={forget}>
        Delete what this browser stored
      </button>
      <p role="status">{answer}</p>
    </div>
  );
}
