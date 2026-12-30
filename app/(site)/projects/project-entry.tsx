import { entryPath } from '@/lib/project-links';
import type { ProjectEntry as Entry } from '@/lib/project-entries';
import TimelineEntry from '../timeline/timeline-entry';
import { ChangeExcerpt } from './change-list';
import { NewEntryMark } from './new-marks';
import styles from './project-entry.module.css';

type Props = {
  entry: Entry;
  project: { id: string; slug: string };
};

/** One dev log or release in a project's thread. A release stands out and shows its version and changes. */
export default function ProjectEntry({ entry, project }: Props) {
  const isRelease = entry.kind === 'release';
  return (
    <TimelineEntry
      href={entryPath(project.slug, entry.slug)}
      title={entry.title}
      summary={entry.summary}
      date={entry.date}
      image={entry.image}
      highlighted={isRelease}
      label={
        <>
          {isRelease ? <span className={styles.version}>{entry.version}</span> : null}
          <span>{isRelease ? 'Release' : entry.tag || 'Dev log'}</span>
          <NewEntryMark projectId={project.id} publishedAt={entry.publishedAt} />
        </>
      }
    >
      {isRelease && <ChangeExcerpt changes={entry.changes} />}
    </TimelineEntry>
  );
}
