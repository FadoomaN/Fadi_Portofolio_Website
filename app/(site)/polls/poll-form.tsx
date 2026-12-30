import type { FormEvent } from 'react';
import BotTrap from '@/app/components/bot-trap';
import TurnstileCheck from '@/app/components/turnstile-check';
import type { Poll } from '@/lib/polls';
import type { FilledIn } from './use-poll';
import styles from './poll-form.module.css';

type Props = {
  poll: Poll;
  /** The ID of the heading with the question. */
  labelledBy: string;
  busy: boolean;
  needsCheck: boolean;
  onSend: (filledIn: FilledIn) => void;
  onToken: (token: string) => void;
};

/** Where a visitor chooses or writes. Cloudflare is asked only once somebody has answered. */
export default function PollForm({ poll, labelledBy, busy, needsCheck, onSend, onToken }: Props) {
  const isChoice = poll.kind === 'choice';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSend(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    // The method keeps the answer out of the page's own address if the script has not loaded yet.
    <form className="form" method="post" action={`/api/polls/${poll.id}`} onSubmit={submit}>
      {isChoice ? <Choices poll={poll} labelledBy={labelledBy} /> : <OwnWords labelledBy={labelledBy} />}
      <BotTrap />
      {needsCheck && poll.turnstileSiteKey && (
        <div>
          <p className={styles.check}>One quick check that you are human, then your answer counts.</p>
          <TurnstileCheck siteKey={poll.turnstileSiteKey} action="answer" onToken={onToken} revision={0} />
        </div>
      )}
      <button className={`button button-primary ${styles.send}`} type="submit" disabled={busy}>
        {busy && 'Sending…'}
        {!busy && (isChoice ? 'Vote' : 'Send answer')}
      </button>
    </form>
  );
}

function Choices({ poll, labelledBy }: { poll: Poll; labelledBy: string }) {
  return (
    <div className={styles.choices} role="radiogroup" aria-labelledby={labelledBy}>
      {poll.choices.map(({ id, label }) => (
        <label key={id}>
          <input type="radio" name="choice" value={id} required />
          <span>{label}</span>
        </label>
      ))}
    </div>
  );
}

function OwnWords({ labelledBy }: { labelledBy: string }) {
  return (
    <>
      <label>
        Your answer
        <textarea name="body" rows={4} maxLength={1000} required aria-describedby={labelledBy} />
      </label>
      <label>
        Your name, if you want
        <input name="name" autoComplete="name" maxLength={60} />
      </label>
    </>
  );
}
