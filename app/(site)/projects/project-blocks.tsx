import RichTextRenderer from '@/app/rich-text-renderer';
import { safeReference } from '@/lib/content';
import type { ArticleBlock, GalleryImage } from '@/lib/content-document';
import { getPoll } from '@/lib/public-polls';
import { loadCommits, loadFile } from '@/lib/server/github';
import PollCard from '../polls/poll-card';
import Gallery from './gallery';
import ProjectCode from './project-code';
import styles from './project-blocks.module.css';

type Block = ArticleBlock & { id?: string };
type Data = ArticleBlock['data'];
type Props = { blocks: Block[]; repository: string | null };

/** Draws the text of a project, dev log, journey story or news item. */
export default function ProjectBlocks({ blocks, repository }: Props) {
  return (
    <div className={styles.blocks}>
      {blocks.map(({ id, type, data }, index) => (
        <BlockContent type={type} data={data} repository={repository} key={id ?? index} />
      ))}
    </div>
  );
}

function BlockContent({ type, data, repository }: { type: Block['type']; data: Data; repository: string | null }) {
  switch (type) {
    case 'title':
      return <TitleBlock data={data} />;
    case 'text':
      return <RichTextRenderer value={data.richText} fallback={text(data.text)} />;
    case 'code':
      return <CodeBlock data={data} />;
    case 'image':
      return <ImageBlock data={data} />;
    case 'gallery':
      return <Gallery images={(data.images ?? []) as GalleryImage[]} caption={text(data.caption)} />;
    case 'milestone':
      return <MilestoneBlock data={data} />;
    case 'divider':
      return <DividerBlock data={data} />;
    case 'github_code':
      return <GithubFileBlock data={data} repository={text(data.repo || repository)} />;
    case 'github_activity':
      return <GithubCommitsBlock repository={text(data.repo || repository)} />;
    case 'poll':
      return <PollBlock id={text(data.id)} />;
    default:
      return null;
  }
}

const text = (value: unknown) => String(value ?? '');

const HEADINGS = { large: 'h2', medium: 'h3', small: 'h4' } as const;

function TitleBlock({ data }: { data: Data }) {
  const Heading = HEADINGS[data.size as keyof typeof HEADINGS] ?? 'h2';
  return (
    <>
      <Heading>{text(data.title)}</Heading>
      {Boolean(data.subtitle) && <p>{text(data.subtitle)}</p>}
    </>
  );
}

function CodeBlock({ data }: { data: Data }) {
  return (
    <figure>
      <ProjectCode
        code={text(data.code)}
        language={text(data.language ?? 'Other')}
        filename={text(data.filename)}
        lineNumbers={data.lineNumbers === true}
      />
      {Boolean(data.caption) && <figcaption>{text(data.caption)}</figcaption>}
    </figure>
  );
}

function percentage(value: unknown) {
  const number = Number(value ?? 50);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 50;
}

function ImageBlock({ data }: { data: Data }) {
  const source = safeReference(text(data.mediaReference));
  if (!source) return null;
  const style = {
    objectFit: data.fit === 'cover' ? 'cover' : 'contain',
    objectPosition: `${percentage(data.positionX)}% ${percentage(data.positionY)}%`,
  } as const;
  return (
    <figure>
      <img src={source} alt={text(data.alt)} style={style} loading="lazy" />
      {Boolean(data.caption) && <figcaption>{text(data.caption)}</figcaption>}
    </figure>
  );
}

function MilestoneBlock({ data }: { data: Data }) {
  return (
    <section className={styles.milestone}>
      <small>Milestone: {text(data.status || 'planned').toLowerCase()}</small>
      <h3>{text(data.title)}</h3>
      <p>{text(data.description)}</p>
      {Boolean(data.targetDate) && <small>Target: {text(data.targetDate)}</small>}
    </section>
  );
}

function DividerBlock({ data }: { data: Data }) {
  return (
    <div className={styles.divider} role="separator">
      {Boolean(data.label) && <span>{text(data.label)}</span>}
    </div>
  );
}

async function PollBlock({ id }: { id: string }) {
  const poll = await getPoll(id);
  return poll && <PollCard poll={poll} />;
}

async function GithubFileBlock({ data, repository }: { data: Data; repository: string }) {
  const file = text(data.path);
  const content = await loadFile(repository, file, text(data.ref || 'main'));
  if (!content) return <p>The file {file} could not be read from GitHub right now.</p>;
  const lines = content.split('\n');
  const firstLine = Math.max(1, Number(data.startLine ?? 1));
  const lastLine = Number(data.endLine ?? lines.length);
  return (
    <ProjectCode
      code={lines.slice(firstLine - 1, lastLine).join('\n')}
      language={text(data.language || 'Other')}
      filename={text(data.filename ?? file)}
      lineNumbers={data.lineNumbers === true}
    />
  );
}

async function GithubCommitsBlock({ repository }: { repository: string }) {
  const commits = await loadCommits(repository);
  if (!commits) return <p>The latest commits could not be read from GitHub right now.</p>;
  return (
    <section className={styles.commits} aria-label="Latest commits on GitHub">
      <small>Latest commits</small>
      <ul>
        {commits.map(({ sha, message }) => (
          <li key={sha}>
            <code>{sha.slice(0, 7)}</code> {message}
          </li>
        ))}
      </ul>
    </section>
  );
}
