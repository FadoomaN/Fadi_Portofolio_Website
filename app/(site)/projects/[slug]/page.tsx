import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { safeReference } from '@/lib/content';
import { followRedirect } from '@/lib/content-redirects';
import { loadProjectEntries, loadProjectProgress } from '@/lib/project-entries';
import { outsideLink, projectPath, repositoryLink } from '@/lib/project-links';
import type { Project } from '@/lib/projects';
import { getFeedbackSnapshot } from '@/lib/public-content';
import { getPollsOn } from '@/lib/public-polls';
import { getProject, loadProjectText, withOpenings } from '@/lib/public-projects';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import PageFeedback from '../../feedback/page-feedback';
import InnerPage from '../../inner-page';
import PlacedPolls from '../../polls/placed-polls';
import ProjectBlocks from '../project-blocks';
import ProjectHeader from '../project-header';
import ProjectThread from '../project-thread';
import ProjectViews, { type ProjectView } from '../project-views';

const MAX_PAGE = 10_000;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ show?: string; page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = await getProject((await params).slug);
  if (!project) return { title: 'Projects — Fadi Al Hazim' };
  return sharingMetadata({
    title: project.share_title || project.title,
    within: ['Projects'],
    description: project.share_description || project.description,
    path: projectPath(project.slug),
    image: { src: project.cover_media_reference, alt: project.cover_alt },
  });
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const { show, page } = await searchParams;
  const project = await getProject(slug);
  if (!project) {
    await followRedirect(await createServerSupabaseClient(), 'project', slug, projectPath);
    notFound();
  }
  const progress = (await loadProjectProgress([project.id])).get(project.id);
  const entryCount = (progress?.logs ?? 0) + (progress?.releases ?? 0);
  const text = await loadProjectText(project);
  const view = chooseView(show, entryCount, text.length);
  const feedbackPage = { kind: 'project', id: project.id } as const;
  const [feedback, polls] = await Promise.all([getFeedbackSnapshot(feedbackPage), getPollsOn({ thread: project.id })]);
  return (
    <InnerPage trail={[{ title: 'Projects', path: '/projects' }]} current={project.title}>
      <ProjectHeader
        {...headerOf(project)}
        version={progress?.latestRelease?.version ?? project.project_version}
        latestOn={progress?.latestEntry?.date ?? null}
      />
      {entryCount > 0 && text.length > 0 && (
        <ProjectViews address={projectPath(slug)} shown={view} entryCount={entryCount} />
      )}
      {view === 'about' ? (
        <ProjectBlocks blocks={text} repository={project.project_repository} />
      ) : (
        <ProjectUpdates
          project={project}
          onlyReleases={show === 'releases'}
          page={pageNumber(page)}
          canFilter={Boolean(progress?.logs && progress.releases)}
        />
      )}
      <PlacedPolls polls={polls} />
      <PageFeedback key={project.id} page={feedbackPage} initialFeedback={feedback} />
    </InnerPage>
  );
}

function pageNumber(asked: string | undefined) {
  const page = Number(asked ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > MAX_PAGE) notFound();
  return page;
}

/** The thread comes first. A project without entries shows what the owner wrote about it. */
function chooseView(asked: string | undefined, entryCount: number, textLength: number): ProjectView {
  if (!entryCount) return 'about';
  return asked === 'about' && textLength ? 'about' : 'updates';
}

function headerOf(project: Project) {
  const cover = safeReference(project.cover_media_reference);
  return {
    title: project.title,
    domain: project.category,
    description: project.description,
    stage: project.project_stage ?? null,
    startedOn: project.project_started_on,
    progress: project.project_progress,
    tags: project.tags,
    repositoryUrl: repositoryLink(project),
    liveUrl: outsideLink(project.live_url),
    cover: cover
      ? {
          src: cover,
          alt: project.cover_alt ?? '',
          focalX: project.cover_position_x,
          focalY: project.cover_position_y,
        }
      : null,
  };
}

type UpdatesProps = { project: Project; onlyReleases: boolean; page: number; canFilter: boolean };

async function ProjectUpdates({ project, onlyReleases, page, canFilter }: UpdatesProps) {
  const shown = await loadProjectEntries(project.id, { kind: onlyReleases ? 'release' : undefined, page });
  if (page > shown.pages) notFound();
  return (
    <ProjectThread
      project={{ id: project.id, slug: project.slug, title: project.title }}
      entries={await withOpenings(shown.entries)}
      page={shown.page}
      pages={shown.pages}
      onlyReleases={onlyReleases}
      canFilter={canFilter}
    />
  );
}
