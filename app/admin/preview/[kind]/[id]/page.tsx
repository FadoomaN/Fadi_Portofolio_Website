import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import Story from '@/app/(site)/journey/story';
import NewsArticle from '@/app/(site)/news/news-article';
import DevLogHeader from '@/app/(site)/projects/dev-log-header';
import ProjectBlocks from '@/app/(site)/projects/project-blocks';
import ProjectHeader from '@/app/(site)/projects/project-header';
import { authorizeAdmin } from '@/lib/admin-auth';
import { documentToBlocks } from '@/lib/content-document';
import { RouteError, type AdminDatabase } from '@/lib/server/admin-route';
import type { ContentKind } from '../../../content/content-api';
import { loadItem, loadRevision, readTarget } from '@/lib/server/content-items';
import type { Snapshot } from '@/lib/server/content-snapshot';
import { isUuid } from '@/lib/uuid';
import '../../../content/content.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Preview', robots: { index: false } };

type Props = { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ version?: string }> };

async function load(db: AdminDatabase, params: { kind: string; id: string }, revisionId?: string) {
  try {
    const { kind, id } = readTarget(params);
    if (revisionId) return { kind, snapshot: (await loadRevision(db, id, revisionId)).snapshot };
    const { draft, live } = await loadItem(db, kind, id);
    return { kind, snapshot: (draft ?? live)! };
  } catch (reason) {
    if (reason instanceof RouteError && reason.status === 404) notFound();
    throw reason;
  }
}

/** Shows the saved draft, or one earlier version, with the parts of the public page. */
export default async function PreviewPage({ params, searchParams }: Props) {
  const auth = await authorizeAdmin();
  if ('error' in auth) redirect('/login');
  const { version } = await searchParams;
  const { kind, snapshot } = await load(auth.supabase, await params, version);
  return (
    <>
      <p className="content-preview-note">
        Preview of {version ? 'an earlier version' : 'the newest saved draft'}. Only you can see this page.
      </p>
      <div className="engineering-surface">{await drawPage(auth.supabase, kind, snapshot)}</div>
    </>
  );
}

const text = (value: unknown) => (value === null || value === undefined ? '' : String(value));

async function drawPage(db: AdminDatabase, kind: ContentKind, { title, summary, cover, body, fields }: Snapshot) {
  const now = new Date().toISOString();
  if (kind === 'news') {
    return (
      <main className="news-detail">
        <article>
          <NewsArticle title={title} publishedAt={now} cover={cover}>
            <ProjectBlocks blocks={documentToBlocks(body, { headingBlocks: false })} repository={null} plain />
          </NewsArticle>
        </article>
      </main>
    );
  }
  if (kind === 'journey') {
    const { data: thread } = isUuid(fields.threadId)
      ? await db.from('threads').select('title, slug').eq('id', fields.threadId).maybeSingle()
      : { data: null };
    return (
      <main className="journey-canvas journey-subthread-page">
        <Story
          thread={thread ?? { title: 'No thread yet', slug: '' }}
          title={title}
          description={summary}
          post={{ document: body, content: '', thread_media: [] }}
        />
      </main>
    );
  }
  if (kind === 'devlog') {
    const { data: project } = isUuid(fields.projectId)
      ? await db.from('threads').select('project_repository').eq('id', fields.projectId).maybeSingle()
      : { data: null };
    return (
      <main className="project-page">
        <article className="devlog-detail">
          <DevLogHeader
            title={title}
            entryDate={text(fields.entryDate)}
            version={text(fields.version)}
            tag={text(fields.tag)}
            githubUrl={text(fields.githubUrl).startsWith('https://') ? text(fields.githubUrl) : null}
            summary={summary}
          />
          <ProjectBlocks blocks={documentToBlocks(body)} repository={project?.project_repository ?? null} />
        </article>
      </main>
    );
  }
  return (
    <main className="project-page">
      <ProjectHeader
        title={title}
        domain={text(fields.domain)}
        status="published"
        version={text(fields.version)}
        startedOn={text(fields.startedOn)}
        updatedAt={now}
        tags={Array.isArray(fields.tags) ? fields.tags.map(text) : []}
        cover={cover}
        progress={typeof fields.progress === 'number' ? fields.progress : null}
        repository={text(fields.repository) || null}
      />
      <ProjectBlocks blocks={documentToBlocks(body)} repository={text(fields.repository) || null} />
    </main>
  );
}
