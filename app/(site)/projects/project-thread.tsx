import Link from 'next/link';
import type { ProjectEntry as Entry } from '@/lib/project-entries';
import { projectPath } from '@/lib/project-links';
import Timeline from '../timeline/timeline';
import { NewEntryCount } from './new-marks';
import Pagination from './pagination';
import ProjectEntry from './project-entry';
import styles from './project-thread.module.css';

type Props = {
  project: { id: string; slug: string; title: string };
  entries: Entry[];
  page: number;
  pages: number;
  onlyReleases: boolean;
  /** Offered once there are both dev logs and releases. */
  canFilter: boolean;
};

/** Every dev log and release of a project in one list, newest first. */
export default function ProjectThread({ project, entries, page, pages, onlyReleases, canFilter }: Props) {
  const address = projectPath(project.slug);
  const releasesAddress = `${address}?show=releases`;
  return (
    <section aria-label="Dev logs and releases">
      <div className={styles.toolbar}>
        {canFilter && (
          <nav className={styles.filter} aria-label="Which entries to show">
            <Link href={address} aria-current={onlyReleases ? undefined : 'true'} scroll={false}>
              Everything
            </Link>
            <Link href={releasesAddress} aria-current={onlyReleases ? 'true' : undefined} scroll={false}>
              Releases
            </Link>
          </nav>
        )}
        <NewEntryCount projectId={project.id} publishedAt={entries.map((entry) => entry.publishedAt)} />
      </div>
      <Timeline label={`Dev logs and releases of ${project.title}`}>
        {entries.map((entry) => (
          <ProjectEntry entry={entry} project={project} key={entry.id} />
        ))}
      </Timeline>
      <Pagination address={onlyReleases ? releasesAddress : address} page={page} pages={pages} />
    </section>
  );
}
