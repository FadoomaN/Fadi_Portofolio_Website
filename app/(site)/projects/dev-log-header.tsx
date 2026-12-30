import type { ReactNode } from 'react';
import { formatDate } from '@/lib/format-date';
import type { Change, DevLogKind } from '@/lib/projects';
import { versionBeside } from '@/lib/release-version';
import Icon from '@/app/components/icons';
import { ChangeGroups } from './change-list';
import styles from './dev-log-header.module.css';

type Props = {
  kind: DevLogKind;
  title: string;
  entryDate: string;
  version: string | null;
  tag: string | null;
  githubUrl?: string;
  summary: string;
  changes: Change[];
  /** What a visitor can do with the entry, such as sharing it. */
  actions?: ReactNode;
};

/** The top of a dev log or release, as visitors see it and as the admin preview shows it. */
export default function DevLogHeader({
  kind,
  title,
  entryDate,
  version,
  tag,
  githubUrl,
  summary,
  changes,
  actions,
}: Props) {
  const isRelease = kind === 'release';
  const releaseVersion = isRelease && versionBeside(title, version);
  const details = [isRelease ? 'Release' : 'Dev log', entryDate && formatDate(entryDate), tag, !isRelease && version];
  return (
    <header className={styles.header}>
      {releaseVersion && <p className={styles.version}>{releaseVersion}</p>}
      <h1>{title}</h1>
      <p className={styles.details}>{details.filter(Boolean).join(' · ')}</p>
      {summary && <p className={styles.summary}>{summary}</p>}
      {(githubUrl || actions) && (
        <div className={styles.actions}>
          {githubUrl && (
            <a className="text-link" href={githubUrl} target="_blank" rel="noreferrer">
              <Icon name="github" /> See it on GitHub
            </a>
          )}
          {actions}
        </div>
      )}
      {isRelease && changes.length > 0 && <ChangeGroups changes={changes} />}
    </header>
  );
}
