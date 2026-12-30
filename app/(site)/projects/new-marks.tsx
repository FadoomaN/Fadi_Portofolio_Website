'use client';

import { isNewSince, markNews, useLastLook, useMarksNews, usePreviousVisit } from './last-visit';
import styles from './new-marks.module.css';

/** Marks a dev log or release that came after the visitor's last visit. */
export function NewEntryMark({ projectId, publishedAt }: { projectId: string; publishedAt: string | null }) {
  const isNew = isNewSince(usePreviousVisit(projectId), publishedAt);
  return isNew ? <span className={styles.mark}>New</span> : null;
}

/** Marks a project that has something the visitor has not seen. */
export function NewProjectMark({ projectId, publishedAt }: { projectId: string; publishedAt: string | null }) {
  const isNew = isNewSince(useLastLook(projectId), publishedAt);
  return isNew ? <span className={styles.mark}>New</span> : null;
}

/** Above the entries: the visitor's choice to have news marked, and how much is new. */
export function NewEntryCount({ projectId, publishedAt }: { projectId: string; publishedAt: (string | null)[] }) {
  const marksNews = useMarksNews();
  const previousVisit = usePreviousVisit(projectId);
  const count = publishedAt.filter((date) => isNewSince(previousVisit, date)).length;
  return (
    <div className={styles.news}>
      {count > 0 && <span className={styles.count}>{count} new since your last visit</span>}
      <button className={styles.choice} type="button" aria-pressed={marksNews} onClick={() => markNews(!marksNews)}>
        Mark what is new when I come back
      </button>
    </div>
  );
}
