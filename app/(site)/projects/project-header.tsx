import type { ReactNode } from 'react';
import { formatDate, formatMonth } from '@/lib/format-date';
import type { ProjectStage as Stage } from '@/lib/projects';
import Icon from '@/app/components/icons';
import PageHeading from '@/app/components/page-heading';
import ProjectStage from './project-stage';
import Technologies from './technologies';
import styles from './project-header.module.css';

type Cover = { src: string; alt: string; focalX: number; focalY: number };
type Props = {
  title: string;
  domain: string;
  description: string;
  stage: Stage | null;
  version: string | null;
  startedOn: string | null;
  /** The date of the newest dev log or release. */
  latestOn: string | null;
  progress: number | null;
  tags: string[];
  repositoryUrl?: string;
  liveUrl?: string;
  cover: Cover | null;
};

/** The top of a project page, as visitors see it and as the admin preview shows it. */
export default function ProjectHeader(project: Props) {
  const { title, domain, description, tags, repositoryUrl, liveUrl, cover } = project;
  return (
    <header>
      <div className={cover ? `${styles.introduction} ${styles.withCover}` : styles.introduction}>
        <div>
          <PageHeading label={domain || 'Project'} title={title} />
          {description && <p className={styles.description}>{description}</p>}
          <Technologies names={tags} />
          {(repositoryUrl || liveUrl) && (
            <div className={styles.actions}>
              {repositoryUrl && (
                <a className="button button-primary" href={repositoryUrl} target="_blank" rel="noreferrer">
                  <Icon name="github" /> View on GitHub
                </a>
              )}
              {liveUrl && (
                <a className="text-link" href={liveUrl} target="_blank" rel="noreferrer">
                  Open the project
                </a>
              )}
            </div>
          )}
        </div>
        {cover && (
          <img
            className={styles.cover}
            src={cover.src}
            alt={cover.alt}
            style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
          />
        )}
      </div>
      <ProjectFacts {...project} />
    </header>
  );
}

/** Only what the owner filled in. */
function ProjectFacts({ stage, version, startedOn, latestOn, progress }: Props) {
  const facts: Array<[string, ReactNode]> = [
    ['Stage', stage && <ProjectStage stage={stage} />],
    ['Version', version],
    ['Started', startedOn && formatMonth(startedOn)],
    ['Last update', latestOn && formatDate(latestOn)],
    ['Progress', progress === null ? null : `${progress}%`],
  ];
  const known = facts.filter(([, value]) => value);
  if (!known.length) return null;
  return (
    <dl className={styles.facts}>
      {known.map(([name, value]) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
