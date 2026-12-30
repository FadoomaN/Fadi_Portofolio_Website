'use client';

import { useState } from 'react';
import { fetchAnswer } from '@/app/fetch-answer';
import styles from './token-button.module.css';

type Props = { address: string; token: string; button: string; done: string; refused: string };

export default function TokenButton({ address, token, button, done, refused }: Props) {
  const [isSending, setIsSending] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [problem, setProblem] = useState('');

  const send = async () => {
    setIsSending(true);
    setProblem('');
    const request = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    };
    try {
      await fetchAnswer(address, request, refused);
      setIsDone(true);
    } catch (reason) {
      setProblem((reason as Error).message);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className={styles.action}>
      {!isDone && (
        <button className="button button-primary" type="button" disabled={isSending} onClick={send}>
          {isSending ? 'One moment…' : button}
        </button>
      )}
      <p className={styles.problem} role="alert">
        {problem}
      </p>
      <p className={styles.done} role="status">
        {isDone && done}
      </p>
    </div>
  );
}
