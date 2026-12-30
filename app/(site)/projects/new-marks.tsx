'use client';

import { isNewSince, useLastLook, usePreviousVisit } from './last-visit';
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

/** Says how much is new, above the entries. */
export function NewEntryCount({ projectId, publishedAt }: { projectId: string; publishedAt: (string | null)[] }) {
  const previousVisit = usePreviousVisit(projectId);
  const count = publishedAt.filter((date) => isNewSince(previousVisit, date)).length;
  return count ? <span className={styles.count}>{count} new since your last visit</span> : null;
}
