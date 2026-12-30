import { safeReference } from '@/lib/content';
import { formatDay } from '@/lib/format-date';
import type { ProjectProgress } from '@/lib/project-entries';
import { entryPath, projectPath } from '@/lib/project-links';
import type { ProjectSummary } from '@/lib/public-projects';
import OverviewCard, { CardActivity, CardLatest } from '@/app/components/overview-card';
import { NewProjectMark } from './new-marks';
import ProjectStage from './project-stage';
import Technologies from './technologies';

/** The project page lists them all. */
const TECHNOLOGIES_SHOWN = 3;

type Props = { project: ProjectSummary; progress?: ProjectProgress };

/** A project on the overview: what it is, its stage and what happened last. */
export default function ProjectCard({ project, progress }: Props) {
  const latest = progress?.latestEntry;
  return (
    <OverviewCard
      address={projectPath(project.slug)}
      title={project.title}
      category={project.category || 'Project'}
      description={project.description}
      picture={pictureOf(project)}
      mark={latest && <NewProjectMark projectId={project.id} publishedAt={latest.publishedAt} />}
    >
      <Technologies names={project.tags.slice(0, TECHNOLOGIES_SHOWN)} />
      <Activity project={project} progress={progress} />
    </OverviewCard>
  );
}

function pictureOf(project: ProjectSummary) {
  const src = safeReference(project.cover_media_reference);
  if (!src) return null;
  return {
    src,
    alt: project.cover_alt ?? '',
    focalX: project.cover_position_x,
    focalY: project.cover_position_y,
  };
}

function Activity({ project, progress }: Props) {
  const stage = project.project_stage;
  const latest = progress?.latestEntry;
  if (!stage && !latest) return null;
  return (
    <CardActivity>
      {stage && <ProjectStage stage={stage} />}
      {latest && (
        <CardLatest
          address={entryPath(project.slug, latest.slug)}
          title={latest.kind === 'release' ? `Released ${latest.version}` : latest.title}
          date={{ value: latest.date, text: formatDay(latest.date) }}
        />
      )}
    </CardActivity>
  );
}
