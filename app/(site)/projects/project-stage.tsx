import type { ProjectStage as Stage } from '@/lib/projects';
import styles from './project-stage.module.css';

const NAMES: Record<Stage, string> = {
  idea: 'Idea',
  building: 'Building',
  released: 'Released',
  paused: 'Paused',
  finished: 'Finished',
};

/** The stage of a project, with a dot that is filled while the owner works on it. */
export default function ProjectStage({ stage }: { stage: Stage }) {
  return (
    <span className={styles.stage} data-stage={stage}>
      {NAMES[stage]}
    </span>
  );
}
