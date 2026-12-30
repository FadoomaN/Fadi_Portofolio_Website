import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import SiteHeader from '../../site-header';
import { sharingMetadata } from '@/lib/sharing-metadata';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { followRedirect } from '@/lib/content-redirects';
import { documentToBlocks } from '@/lib/content-document';
import type { Project, ProjectBlock } from '@/lib/projects';
import ProjectBlocks from '../project-blocks';
import ProjectHeader from '../project-header';

type Props = { params: Promise<{ slug: string }> };

const DESCRIPTION = 'Engineering project and technical development log.';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data } = await db
    .from('threads')
    .select('title,description,share_title,share_description,cover_media_reference,cover_alt')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!data) return { title: 'Projects — Fadi Al Hazim', description: DESCRIPTION };
  return sharingMetadata({
    title: data.share_title || data.title,
    within: ['Projects'],
    description: data.share_description || data.description || DESCRIPTION,
    path: `/projects/${slug}`,
    image: { src: data.cover_media_reference, alt: data.cover_alt },
  });
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data } = await db
    .from('threads')
    .select('*')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!data) {
    await followRedirect(db, 'project', slug, (current) => `/projects/${current}`);
    notFound();
  }
  const project = data as Project;
  const [{ data: blocks }, { data: logs }] = await Promise.all([
    db.from('project_blocks').select('*').eq('project_id', project.id).order('sort_order').order('created_at'),
    db
      .from('project_dev_logs')
      .select('id,slug,title,entry_date,version,tag,summary')
      .eq('project_id', project.id)
      .eq('status', 'published')
      .order('entry_date', { ascending: false })
      .limit(3),
  ]);
  const cover = project.cover_media_reference
    ? {
        src: project.cover_media_reference,
        alt: project.cover_alt ?? '',
        focalX: project.cover_position_x,
        focalY: project.cover_position_y,
      }
    : null;
  return (
    <>
      <SiteHeader revealImmediately activeHref="/projects" />
      <div className="engineering-surface">
        <main className="project-page">
          <Link className="project-back" href="/projects">
            ← ALL PROJECTS
          </Link>
          <ProjectHeader
            title={project.title}
            domain={project.category}
            status={project.status}
            version={project.project_version}
            startedOn={project.project_started_on}
            updatedAt={project.updated_at}
            tags={project.tags}
            progress={project.project_progress}
            repository={project.project_repository}
            cover={cover}
          />
          <ProjectBlocks
            blocks={project.document ? documentToBlocks(project.document) : ((blocks ?? []) as ProjectBlock[])}
            repository={project.project_repository}
          />
          {Boolean(logs?.length) && (
            <section className="project-devlog-preview">
              <header>
                <small>DEVELOPMENT LOG</small>
                <h2>Recent technical progress</h2>
              </header>
              {logs?.map((log) => (
                <article key={log.id}>
                  <small>
                    {log.entry_date}
                    {log.version ? ` / ${log.version}` : ''}
                    {log.tag ? ` / ${log.tag}` : ''}
                  </small>
                  <h3>{log.title}</h3>
                  <p>{log.summary}</p>
                  <Link href={`/projects/${project.slug}/devlog/${log.slug}`}>READ LOG ↗</Link>
                </article>
              ))}
              <Link className="project-devlog-all" href={`/projects/${project.slug}/devlog`}>
                VIEW ALL DEV LOGS ↗
              </Link>
            </section>
          )}
        </main>
      </div>
    </>
  );
}
