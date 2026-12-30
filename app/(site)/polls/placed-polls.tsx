import type { Poll } from '@/lib/polls';
import PollCard from './poll-card';
import styles from './placed-polls.module.css';

/** The polls that the owner placed on a page. */
export default function PlacedPolls({ polls }: { polls: Poll[] }) {
  if (!polls.length) return null;
  return (
    <div className={styles.polls}>
      {polls.map((poll) => (
        <PollCard poll={poll} key={poll.id} />
      ))}
    </div>
  );
}
