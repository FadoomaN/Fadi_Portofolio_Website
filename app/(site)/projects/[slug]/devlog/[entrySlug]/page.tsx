import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { followRedirect } from '@/lib/content-redirects';
import { loadEntryNeighbours } from '@/lib/project-entries';
import { entryPath, outsideLink, projectPath } from '@/lib/project-links';
import { getProject, getProjectEntry, loadEntryText } from '@/lib/public-projects';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import ArticleLayout from '../../../../article-layout';
import InnerPage from '../../../../inner-page';
import CopyLink from '../../../../copy-link';
import NeighbourLinks from '../../../../neighbour-links';
import DevLogHeader from '../../../dev-log-header';
import ProjectBlocks from '../../../project-blocks';

type Props = { params: Promise<{ slug: string; entrySlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, entrySlug } = await params;
  const project = await getProject(slug);
  const entry = project && (await getProjectEntry(project.id, entrySlug));
  if (!entry) return { title: 'Projects — Fadi Al Hazim' };
  return sharingMetadata({
    title: entry.share_title || entry.title,
    within: [project.title],
    description: entry.share_description || entry.summary,
    path: entryPath(slug, entrySlug),
    image: { src: project.cover_media_reference, alt: project.cover_alt },
  });
}

export default async function DevLogPage({ params }: Props) {
  const { slug, entrySlug } = await params;
  const { project, entry } = await findEntry(slug, entrySlug);
  const [text, { newer, older }] = await Promise.all([loadEntryText(entry), loadEntryNeighbours(entry.id)]);
  const neighbours = [
    ...(newer ? [{ direction: 'Newer', title: newer.title, path: entryPath(slug, newer.slug) }] : []),
    ...(older ? [{ direction: 'Older', title: older.title, path: entryPath(slug, older.slug) }] : []),
  ];
  return (
    <InnerPage
      trail={[
        { title: 'Projects', path: '/projects' },
        { title: project.title, path: projectPath(slug) },
      ]}
      current={entry.kind === 'release' && entry.version ? entry.version : entry.title}
    >
      <ArticleLayout
        aside={
          <NeighbourLinks
            label="More from this project"
            neighbours={neighbours}
            all={{ title: project.title, path: projectPath(slug) }}
          />
        }
      >
        <DevLogHeader
          kind={entry.kind}
          title={entry.title}
          entryDate={entry.entry_date}
          version={entry.version}
          tag={entry.tag}
          githubUrl={outsideLink(entry.github_url)}
          summary={entry.summary}
          changes={entry.changes}
          actions={<CopyLink />}
        />
        <ProjectBlocks blocks={text} repository={project.project_repository} />
      </ArticleLayout>
    </InnerPage>
  );
}

/** Finds the entry, or sends the visitor on when the project or the entry has a new address. */
async function findEntry(slug: string, entrySlug: string) {
  const project = await getProject(slug);
  if (!project) {
    const db = await createServerSupabaseClient();
    await followRedirect(db, 'project', slug, (current) => entryPath(current, entrySlug));
    notFound();
  }
  const entry = await getProjectEntry(project.id, entrySlug);
  if (!entry) {
    const db = await createServerSupabaseClient();
    await followRedirect(db, 'devlog', entrySlug, (current) => entryPath(slug, current), project.id);
    notFound();
  }
  return { project, entry };
}
