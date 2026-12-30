import { useRef, useState, type FormEvent } from 'react';
import TurnstileCheck from './turnstile-check';
import type { NewComment } from './use-feedback';
import styles from './feedback.module.css';

type Props = {
  turnstileSiteKey?: string;
  busy: boolean;
  onPublish: (comment: NewComment) => Promise<boolean>;
};

export default function CommentForm({ turnstileSiteKey, busy, onPublish }: Props) {
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [isPublished, setIsPublished] = useState(false);
  const requestId = useRef('');

  /** A changed comment is a new one, and gets a new request ID when it is sent. */
  function edit(change: () => void) {
    requestId.current = '';
    setIsPublished(false);
    change();
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    requestId.current ||= crypto.randomUUID();
    const website = new FormData(event.currentTarget).get('website');
    const published = await onPublish({ name, body, website, turnstileToken, requestId: requestId.current });
    if (published) {
      requestId.current = '';
      setBody('');
      setIsPublished(true);
    }
    // Every check from Cloudflare can be used once.
    setTurnstileToken('');
    setAttempts((count) => count + 1);
  }

  return (
    <form className={`form ${styles.form}`} onSubmit={publish}>
      <label>
        Your name
        <input
          name="name"
          value={name}
          autoComplete="name"
          minLength={2}
          maxLength={60}
          required
          onChange={(event) => edit(() => setName(event.target.value))}
        />
      </label>
      <label>
        Comment
        <textarea
          name="comment"
          rows={4}
          maxLength={2000}
          required
          value={body}
          onChange={(event) => edit(() => setBody(event.target.value))}
        />
      </label>
      <div className={styles.trap} aria-hidden="true">
        <label>
          Leave empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {turnstileSiteKey && (
        <TurnstileCheck siteKey={turnstileSiteKey} onToken={setTurnstileToken} revision={attempts} />
      )}
      <p className={styles.note}>
        Criticism is welcome. Your name is public. Cloudflare checks for bots, and basic spam checks protect comments.
      </p>
      <button className="button button-primary" type="submit" disabled={busy || !turnstileToken}>
        {busy ? 'Checking…' : 'Post comment'}
      </button>
      {isPublished && <p role="status">Your comment has been published. Thank you!</p>}
    </form>
  );
}
