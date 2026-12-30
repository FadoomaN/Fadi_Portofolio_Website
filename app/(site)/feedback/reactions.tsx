import type { Feedback } from '@/lib/content';
import styles from './feedback.module.css';

type Props = { feedback: Feedback | null; busy: boolean; onReact: (value: 1 | -1) => void };

export default function Reactions({ feedback, busy, onReact }: Props) {
  return (
    <div className={styles.reactions} role="group" aria-label="Your reaction">
      <ReactionButton
        name="Like"
        count={feedback?.likes}
        chosen={feedback?.vote === 1}
        disabled={busy || !feedback?.checksReady}
        onPress={() => onReact(1)}
      />
      <ReactionButton
        name="Dislike"
        count={feedback?.dislikes}
        chosen={feedback?.vote === -1}
        disabled={busy || !feedback?.checksReady}
        onPress={() => onReact(-1)}
      />
    </div>
  );
}

type ButtonProps = { name: string; count?: number; chosen: boolean; disabled: boolean; onPress: () => void };

function ReactionButton({ name, count, chosen, disabled, onPress }: ButtonProps) {
  return (
    <button type="button" aria-pressed={chosen} disabled={disabled} onClick={onPress}>
      {name} <span>{count ?? '–'}</span>
    </button>
  );
}
