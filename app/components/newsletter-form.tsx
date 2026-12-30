'use client';

import { useState } from 'react';
import BotTrap from './bot-trap';
import styles from './newsletter-form.module.css';
import TurnstileCheck from './turnstile-check';
import { usePublicForm } from './use-public-form';

const ADDRESS = '/api/newsletter';

export default function NewsletterForm({ siteKey }: { siteKey: string }) {
  const { token, setToken, attempts, isSending, isSent, problem, submit } = usePublicForm(
    ADDRESS,
    'The newsletter is temporarily unavailable. Please try again.',
  );
  // Cloudflare is asked only when somebody uses the form, not for everyone who reads the page.
  const [isUsed, setIsUsed] = useState(false);

  return (
    // The method keeps the address out of the page's own address if the script has not loaded yet.
    <form className="form" method="post" action={ADDRESS} onSubmit={submit} onFocus={() => setIsUsed(true)}>
      <div className={styles.field}>
        <label htmlFor="newsletter-email">Email</label>
        <div className={styles.row}>
          <input
            id="newsletter-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            aria-describedby="newsletter-use"
          />
          <button className="button button-primary" type="submit" disabled={isSending || (isUsed && !token)}>
            {isSending ? 'Sending…' : 'Subscribe'}
          </button>
        </div>
      </div>
      <BotTrap />
      {isUsed && <TurnstileCheck siteKey={siteKey} onToken={setToken} revision={attempts} action="newsletter" />}
      <p className={styles.use} id="newsletter-use">
        Your address is used only for this newsletter. A link in every letter ends it and deletes your address.
      </p>
      <p role="alert">{problem}</p>
      <p role="status">{isSent && 'Check your mail and open the link to confirm.'}</p>
    </form>
  );
}
