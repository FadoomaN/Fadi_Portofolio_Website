import Icon from '@/app/components/icons';
import styles from './step-buttons.module.css';

type Props = { position: number; count: number; onStep: (distance: number) => void };

const twoDigits = (number: number) => String(number).padStart(2, '0');

export default function StepButtons({ position, count, onStep }: Props) {
  if (count < 2) return null;
  return (
    <div className={styles.steps}>
      <button type="button" aria-label="Previous experience" onClick={() => onStep(-1)}>
        <Icon name="previous" />
      </button>
      <span role="status">
        {twoDigits(position)} / {twoDigits(count)}
      </span>
      <button type="button" aria-label="Next experience" onClick={() => onStep(1)}>
        <Icon name="next" />
      </button>
    </div>
  );
}
