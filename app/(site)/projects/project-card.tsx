import Link from 'next/link';
import { safeReference } from '@/lib/content';
import { formatDay } from '@/lib/format-date';
import type { ProjectProgress } from '@/lib/project-entries';
import { entryPath, projectPath } from '@/lib/project-links';
import type { ProjectSummary } from '@/lib/public-projects';
import Icon from '@/app/components/icons';
import { NewProjectMark } from './new-marks';
import ProjectStage from './project-stage';
import Technologies from './technologies';
import styles from './project-card.module.css';

type Props = { project: ProjectSummary; progress?: ProjectProgress };

/** A project on the overview: what it is, its stage and what happened last. */
export default function ProjectCard({ project, progress }: Props) {
  const latest = progress?.latestEntry;
  return (
    <article className={styles.card}>
      <Cover project={project} />
      <div className={styles.text}>
        <p className={styles.category}>
          {project.category || 'Project'}
          {latest && <NewProjectMark projectId={project.id} publishedAt={latest.publishedAt} />}
        </p>
        <h2>
          <Link href={projectPath(project.slug)}>
            {project.title} <Icon name="arrowRight" />
          </Link>
        </h2>
        <p className={styles.description}>{project.description}</p>
        <Technologies names={project.tags} />
        <Activity project={project} progress={progress} />
      </div>
    </article>
  );
}

function Cover({ project }: { project: ProjectSummary }) {
  const source = safeReference(project.cover_media_reference);
  if (!source) {
    return (
      <div className={`${styles.cover} ${styles.withoutPicture}`} aria-hidden="true">
        {project.title.slice(0, 1)}
      </div>
    );
  }
  const position = `${project.cover_position_x}% ${project.cover_position_y}%`;
  return (
    <div className={styles.cover}>
      <img src={source} alt={project.cover_alt ?? ''} style={{ objectPosition: position }} />
    </div>
  );
}

function Activity({ project, progress }: Props) {
  const stage = project.project_stage;
  const latest = progress?.latestEntry;
  if (!stage && !latest) return null;
  return (
    <div className={styles.activity}>
      {stage && (
        <p>
          <ProjectStage stage={stage} />
        </p>
      )}
      {latest && (
        <Link className={styles.latest} href={entryPath(project.slug, latest.slug)}>
          <time dateTime={latest.date}>{formatDay(latest.date)}</time>
          <span>{latest.kind === 'release' ? `Released ${latest.version}` : latest.title}</span>
        </Link>
      )}
    </div>
  );
}
