'use client';

import BotTrap from '@/app/components/bot-trap';
import TurnstileCheck from '@/app/components/turnstile-check';
import { usePublicForm } from '@/app/components/use-public-form';
import styles from './contact-form.module.css';

type Props = { siteKey?: string; sentText: string };

export default function ContactForm({ siteKey, sentText }: Props) {
  const { isUsed, startCheck, token, setToken, attempts, isSending, isSent, problem, submit } = usePublicForm(
    '/api/contact',
    'Your message could not be sent.',
  );

  return (
    <form className="form" onSubmit={submit} onFocus={startCheck}>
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
      <BotTrap />
      {siteKey && isUsed && (
        <TurnstileCheck siteKey={siteKey} onToken={setToken} revision={attempts} action="contact" />
      )}
      {!siteKey && <p role="alert">The contact form is not configured yet.</p>}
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
