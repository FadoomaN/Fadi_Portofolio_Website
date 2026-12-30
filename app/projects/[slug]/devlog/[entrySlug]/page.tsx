import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '../../../../site-header';
import DevLogHeader from '../../../dev-log-header';
import ProjectBlocks from '../../../project-blocks';
import { documentToBlocks } from '@/lib/content-document';
import { followRedirect } from '@/lib/content-redirects';
import type { ProjectBlock } from '@/lib/projects';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ slug: string; entrySlug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, entrySlug } = await params;
  const db = await createServerSupabaseClient();
  const { data: project } = await db
    .from('threads')
    .select('id,title,cover_media_reference,cover_alt')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!project) return { title: 'Development log — Fadi Al Hazim' };
  const { data: log } = await db
    .from('project_dev_logs')
    .select('title,summary,share_title,share_description')
    .eq('project_id', project.id)
    .eq('slug', entrySlug)
    .eq('status', 'published')
    .maybeSingle();
  const description = `Development log for ${project.title}.`;
  if (!log) return { title: 'Development log — Fadi Al Hazim', description };
  return sharingMetadata({
    title: log.share_title || log.title,
    within: [project.title],
    description: log.share_description || log.summary || description,
    path: `/projects/${slug}/devlog/${entrySlug}`,
    image: { src: project.cover_media_reference, alt: project.cover_alt },
  });
}

export default async function DevLogEntry({ params }: { params: Promise<{ slug: string; entrySlug: string }> }) {
  const { slug, entrySlug } = await params;
  const db = await createServerSupabaseClient();
  const { data: project } = await db
    .from('threads')
    .select('id,title,slug,project_repository')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!project) {
    await followRedirect(db, 'project', slug, (current) => `/projects/${current}/devlog/${entrySlug}`);
    notFound();
  }
  const { data: log } = await db
    .from('project_dev_logs')
    .select('*')
    .eq('project_id', project.id)
    .eq('slug', entrySlug)
    .eq('status', 'published')
    .maybeSingle();
  if (!log) {
    await followRedirect(db, 'devlog', entrySlug, (current) => `/projects/${slug}/devlog/${current}`, project.id);
    notFound();
  }
  const { data: savedBlocks } = await db
    .from('project_devlog_blocks')
    .select('*')
    .eq('devlog_id', log.id)
    .order('sort_order')
    .order('created_at');
  const blocks = log.document ? documentToBlocks(log.document) : ((savedBlocks ?? []) as ProjectBlock[]);
  return (
    <>
      <SiteHeader revealImmediately activeHref="/projects" />
      <div className="engineering-surface">
        <main className="project-page">
          <Link className="project-back" href={`/projects/${slug}/devlog`}>
            ← DEV LOG
          </Link>
          <article className="devlog-detail">
            <DevLogHeader
              title={log.title}
              entryDate={log.entry_date}
              version={log.version}
              tag={log.tag}
              githubUrl={log.github_url}
              summary={log.summary}
            />
            {log.document || blocks.length ? (
              <ProjectBlocks blocks={blocks} repository={project.project_repository} />
            ) : (
              String(log.content)
                .split(/\r?\n+/)
                .filter(Boolean)
                .map((paragraph: string, index: number) => <p key={index}>{paragraph}</p>)
            )}
          </article>
        </main>
      </div>
    </>
  );
}
