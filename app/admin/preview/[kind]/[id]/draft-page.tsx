import ArticleLayout from '@/app/(site)/article-layout';
import InnerPage from '@/app/(site)/inner-page';
import Story from '@/app/(site)/journey/story';
import NewsArticle from '@/app/(site)/news/news-article';
import DevLogHeader from '@/app/(site)/projects/dev-log-header';
import ProjectBlocks from '@/app/(site)/projects/project-blocks';
import ProjectHeader from '@/app/(site)/projects/project-header';
import { documentToBlocks } from '@/lib/content-document';
import { outsideLink, repositoryLink } from '@/lib/project-links';
import { CHANGE_TYPES, PROJECT_STAGES, type Change } from '@/lib/projects';
import type { AdminDatabase } from '@/lib/server/admin-route';
import type { Snapshot } from '@/lib/server/content-snapshot';
import { isUuid } from '@/lib/uuid';
import type { ContentKind } from '../../../content/content-api';

type DraftProps = { db: AdminDatabase; snapshot: Snapshot };

/** A draft, drawn with the parts of its public page. */
export default function DraftPage({ kind, ...draft }: DraftProps & { kind: ContentKind }) {
  switch (kind) {
    case 'news':
      return <NewsDraft {...draft} />;
    case 'journey':
      return <StoryDraft {...draft} />;
    case 'devlog':
      return <DevLogDraft {...draft} />;
    case 'project':
      return <ProjectDraft {...draft} />;
  }
}

const text = (value: unknown) => String(value ?? '');
const textOrNull = (value: unknown) => text(value) || null;
const oneOf = <T extends string>(allowed: readonly T[], value: unknown) => allowed.find((item) => item === value);

function NewsDraft({ snapshot: { title, cover, body } }: DraftProps) {
  return (
    <InnerPage trail={[{ title: 'News', path: '/news' }]} current={title}>
      <ArticleLayout>
        <NewsArticle title={title} publishedAt={new Date().toISOString()} cover={cover}>
          <ProjectBlocks blocks={documentToBlocks(body, { headingBlocks: false })} repository={null} />
        </NewsArticle>
      </ArticleLayout>
    </InnerPage>
  );
}

async function StoryDraft({ db, snapshot: { title, summary, body, fields } }: DraftProps) {
  const thread = await findThread(db, fields.threadId);
  return (
    <Story
      thread={{ title: thread?.title ?? 'No thread yet', slug: thread?.slug ?? '' }}
      title={title}
      description={summary}
      post={{ document: body, content: '', thread_media: [] }}
    />
  );
}

async function DevLogDraft({ db, snapshot: { title, summary, body, fields } }: DraftProps) {
  const project = await findThread(db, fields.projectId);
  return (
    <InnerPage
      trail={[{ title: project?.title ?? 'No project yet', path: `/projects/${project?.slug}` }]}
      current={title}
    >
      <ArticleLayout>
        <DevLogHeader
          kind={fields.kind === 'release' ? 'release' : 'log'}
          title={title}
          entryDate={text(fields.entryDate)}
          version={textOrNull(fields.version)}
          tag={textOrNull(fields.tag)}
          githubUrl={outsideLink(text(fields.githubUrl))}
          summary={summary}
          changes={readChanges(fields.changes)}
        />
        <ProjectBlocks blocks={documentToBlocks(body)} repository={project?.project_repository ?? null} />
      </ArticleLayout>
    </InnerPage>
  );
}

function ProjectDraft({ snapshot: { title, summary, cover, body, fields } }: DraftProps) {
  const repository = textOrNull(fields.repository);
  return (
    <InnerPage trail={[{ title: 'Projects', path: '/projects' }]} current={title}>
      <ProjectHeader
        title={title}
        domain={text(fields.domain)}
        description={summary}
        stage={oneOf(PROJECT_STAGES, fields.stage) ?? null}
        version={textOrNull(fields.version)}
        startedOn={textOrNull(fields.startedOn)}
        latestOn={null}
        progress={typeof fields.progress === 'number' ? fields.progress : null}
        tags={Array.isArray(fields.tags) ? fields.tags.map(text) : []}
        repositoryUrl={repositoryLink({ project_repository: repository, github_url: null })}
        liveUrl={outsideLink(text(fields.liveUrl))}
        cover={cover}
      />
      <ProjectBlocks blocks={documentToBlocks(body)} repository={repository} />
    </InnerPage>
  );
}

async function findThread(db: AdminDatabase, id: unknown) {
  if (!isUuid(id)) return null;
  const { data } = await db.from('threads').select('title, slug, project_repository').eq('id', id).maybeSingle();
  return data;
}

/** A draft may still hold unfinished lines. */
function readChanges(value: unknown): Change[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((line) => {
    const type = oneOf(CHANGE_TYPES, line?.type);
    return type && line.text ? [{ type, text: text(line.text) }] : [];
  });
}
