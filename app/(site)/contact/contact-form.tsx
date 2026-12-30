'use client';

import { useState, type FormEvent } from 'react';
import TurnstileCheck from '../journey/turnstile-check';
import styles from './contact-form.module.css';

type Props = { siteKey?: string; sentText: string };

const FAILED = 'Your message could not be sent.';

async function sendMessage(fields: object) {
  const response = await fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(fields),
  });
  if (response.ok) return;
  const { error } = (await response.json()) as { error?: string };
  throw new Error(error ?? FAILED);
}

export default function ContactForm({ siteKey, sentText }: Props) {
  const [token, setToken] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isSending, setIsSending] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setIsSending(true);
    setIsSent(false);
    setProblem('');
    try {
      await sendMessage({ ...Object.fromEntries(new FormData(form)), turnstileToken: token });
      form.reset();
      setIsSent(true);
    } catch (reason) {
      setProblem(reason instanceof Error ? reason.message : FAILED);
    } finally {
      // Every check from Cloudflare can be used once.
      setToken('');
      setAttempts((count) => count + 1);
      setIsSending(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <div className={styles.sender}>
        <label>
          Name
          <input name="name" required minLength={2} maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email
          <input name="email" type="email" required maxLength={254} autoComplete="email" />
        </label>
      </div>
      <label>
        Subject
        <input name="subject" required minLength={2} maxLength={180} />
      </label>
      <label>
        Message
        <textarea name="message" required minLength={10} maxLength={5000} rows={8} />
      </label>
      {/* People never see this field. Programs that fill in everything give themselves away. */}
      <input className={styles.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {siteKey ? (
        <TurnstileCheck siteKey={siteKey} onToken={setToken} revision={attempts} action="contact" />
      ) : (
        <p role="alert">The contact form is not configured yet.</p>
      )}
      <div className={styles.end}>
        <button className="button button-primary" type="submit" disabled={isSending || !token}>
          {isSending ? 'Sending…' : 'Send message'}
        </button>
        <p role="alert">{problem}</p>
        <p role="status">{isSent && sentText}</p>
      </div>
    </form>
  );
}
