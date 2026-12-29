import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SiteHeader from '../../../site-header';
import { followRedirect } from '@/lib/content-redirects';
import { createServerSupabaseClient } from '@/lib/supabase/server';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data } = await db
    .from('threads')
    .select('title')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  return {
    title: data ? `Development log — ${data.title} — Fadi Al Hazim` : 'Development log — Fadi Al Hazim',
    description: data
      ? `Development progress and technical updates for ${data.title}.`
      : 'Project development logs from Fadi Al Hazim.',
  };
}

export default async function DevLogIndex({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = await createServerSupabaseClient();
  const { data: project } = await db
    .from('threads')
    .select('id,title,slug')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (!project) {
    await followRedirect(db, 'project', slug, (current) => `/projects/${current}/devlog`);
    notFound();
  }
  const { data: logs } = await db
    .from('project_dev_logs')
    .select('id,slug,title,entry_date,version,tag,summary')
    .eq('project_id', project.id)
    .eq('status', 'published')
    .order('entry_date', { ascending: false });
  return (
    <>
      <SiteHeader revealImmediately activeHref="/projects" />
      <div className="engineering-surface">
        <main className="project-page">
          <Link className="project-back" href={`/projects/${slug}`}>
            ← {project.title.toUpperCase()}
          </Link>
          <section className="devlog-index">
            <p>DEVELOPMENT LOG / {project.title}</p>
            <h1>DEV LOG</h1>
            {logs?.map((log) => (
              <article key={log.id}>
                <small>
                  {log.entry_date}
                  {log.version ? ` / ${log.version}` : ''}
                  {log.tag ? ` / ${log.tag}` : ''}
                </small>
                <h2>{log.title}</h2>
                <p>{log.summary}</p>
                <Link href={`/projects/${slug}/devlog/${log.slug}`}>READ ENTRY ↗</Link>
              </article>
            ))}
          </section>
        </main>
      </div>
    </>
  );
}
