import { useRef, useState, type FormEvent } from 'react';
import TurnstileCheck from '@/app/components/turnstile-check';
import type { CommentOutcome, NewComment } from './use-feedback';
import styles from './feedback.module.css';

type Props = {
  turnstileSiteKey?: string;
  busy: boolean;
  onPublish: (comment: NewComment) => Promise<CommentOutcome | null>;
};

const THANKS: Record<CommentOutcome, string> = {
  published: 'Your comment has been published. Thank you!',
  waiting: 'Thank you! Your comment will be visible once it has been approved.',
};

export default function CommentForm({ turnstileSiteKey, busy, onPublish }: Props) {
  const [name, setName] = useState('');
  const [body, setBody] = useState('');
  // Cloudflare is asked only when somebody starts to write.
  const [isUsed, setIsUsed] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [outcome, setOutcome] = useState<CommentOutcome | null>(null);
  const requestId = useRef('');

  /** A changed comment is a new one, and gets a new request ID when it is sent. */
  function edit(change: () => void) {
    requestId.current = '';
    setOutcome(null);
    change();
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    requestId.current ||= crypto.randomUUID();
    const website = new FormData(event.currentTarget).get('website');
    const result = await onPublish({ name, body, website, turnstileToken, requestId: requestId.current });
    if (result) {
      requestId.current = '';
      setBody('');
      setOutcome(result);
    }
    // Every check from Cloudflare can be used once.
    setTurnstileToken('');
    setAttempts((count) => count + 1);
  }

  return (
    <form className={`form ${styles.form}`} onSubmit={publish} onFocus={() => setIsUsed(true)}>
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
      {turnstileSiteKey && isUsed && (
        <TurnstileCheck siteKey={turnstileSiteKey} onToken={setTurnstileToken} revision={attempts} />
      )}
      <p className={styles.note}>
        Criticism is welcome. Your name is public. Cloudflare checks for bots, and basic spam checks protect comments.
      </p>
      <button className="button button-primary" type="submit" disabled={busy || !turnstileToken}>
        {busy ? 'Checking…' : 'Post comment'}
      </button>
      {outcome && <p role="status">{THANKS[outcome]}</p>}
    </form>
  );
}
