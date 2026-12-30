import RichTextRenderer from '@/app/rich-text-renderer';
import { safeReference } from '@/lib/content';
import { REPOSITORY, type ProjectBlock } from '@/lib/projects';
import ProjectCode from './project-code';
import ProjectRichText from './project-rich-text';

type Block = Pick<ProjectBlock, 'id' | 'type' | 'data'>;
type Props = {
  blocks: Block[];
  repository: string | null;
  /** Leaves out the numbered labels and puts text directly in the article. */
  plain?: boolean;
};

/** Asks GitHub about a repository. Returns null when it cannot answer. */
async function github(repository: string, path: string) {
  if (!REPOSITORY.test(repository) || /(^|\/)\.{1,2}(\/|$)/.test(path)) return null;
  try {
    const headers = process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : undefined;
    const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
      next: { revalidate: 900 },
      headers,
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

const text = (value: unknown) => String(value ?? '');

function percentage(value: unknown) {
  const number = Number(value ?? 50);
  return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) : 50;
}

export default async function ProjectBlocks({ blocks, repository, plain = false }: Props) {
  const content = await Promise.all(blocks.map((block, index) => drawBlock(block, index, repository, plain)));
  return plain ? <>{content}</> : <section className="project-blocks">{content}</section>;
}

async function drawBlock({ id, type, data }: Block, index: number, repository: string | null, plain: boolean) {
  const key = id ?? index;
  const name = `${String(index + 1).padStart(2, '0')} / ${type.replace('_', ' ').toUpperCase()}`;
  const label = plain ? null : <small>{name}</small>;

  if (type === 'title') {
    const size = ['large', 'medium', 'small'].includes(text(data.size)) ? text(data.size) : 'large';
    const Heading = size === 'large' ? 'h2' : size === 'medium' ? 'h3' : 'h4';
    return (
      <section className={`project-block project-block-title is-${size}`} key={key}>
        {label}
        <Heading>{text(data.title)}</Heading>
        {Boolean(data.subtitle) && <p>{text(data.subtitle)}</p>}
      </section>
    );
  }

  if (type === 'text') {
    if (plain) return <RichTextRenderer key={key} value={data.richText} fallback={text(data.text)} />;
    return (
      <section className="project-block project-block-text" key={key}>
        {label}
        <ProjectRichText document={data.richText} fallback={text(data.text)} />
      </section>
    );
  }

  if (type === 'code') {
    return (
      <section className="project-block project-block-code" key={key}>
        {label}
        <ProjectCode
          code={text(data.code)}
          language={text(data.language ?? 'Other')}
          filename={text(data.filename)}
          lineNumbers={data.lineNumbers === true}
        />
        {Boolean(data.caption) && <p>{text(data.caption)}</p>}
      </section>
    );
  }

  if (type === 'image') {
    const src = safeReference(text(data.mediaReference));
    if (!src) return null;
    const style = {
      objectFit: data.fit === 'cover' ? 'cover' : 'contain',
      objectPosition: `${percentage(data.positionX)}% ${percentage(data.positionY)}%`,
    } as const;
    return (
      <figure className="project-block project-block-image" key={key}>
        {label}
        <img src={src} alt={text(data.alt)} style={style} />
        {Boolean(data.caption) && <figcaption>{text(data.caption)}</figcaption>}
      </figure>
    );
  }

  if (type === 'milestone') {
    return (
      <section className="project-block project-block-milestone" key={key}>
        <small>MILESTONE / {text(data.status || 'PLANNED')}</small>
        <h2>{text(data.title)}</h2>
        <p>{text(data.description)}</p>
        {Boolean(data.targetDate) && <b>TARGET / {text(data.targetDate)}</b>}
      </section>
    );
  }

  if (type === 'divider')
    return (
      <div className="project-block-divider" key={key}>
        <span>{text(data.label)}</span>
      </div>
    );

  if (type === 'github_code') {
    const file = text(data.path);
    const code = await githubFile(text(data.repo || repository), file, text(data.ref || 'main'));
    const lines = code?.split('\n') ?? [];
    const shown = lines
      .slice(Math.max(0, Number(data.startLine ?? 1) - 1), Number(data.endLine ?? lines.length))
      .join('\n');
    return (
      <section className="project-block project-block-code" key={key}>
        <small>{plain ? file : `${name} / ${file}`}</small>
        {code ? (
          <ProjectCode
            code={shown}
            language={text(data.language || 'Other')}
            filename={text(data.filename ?? file)}
            lineNumbers={data.lineNumbers === true}
          />
        ) : (
          <p>GitHub code is temporarily unavailable.</p>
        )}
      </section>
    );
  }

  if (type === 'github_activity') {
    const commits = await github(text(data.repo || repository), 'commits?per_page=5');
    return (
      <section className="project-block project-block-log" key={key}>
        <small>GITHUB ACTIVITY</small>
        {Array.isArray(commits) ? (
          commits.map((commit) => (
            <p key={commit.sha}>
              <b>{text(commit.sha).slice(0, 7)}</b> {commit.commit?.message?.split('\n')[0]}
            </p>
          ))
        ) : (
          <p>GitHub activity is temporarily unavailable.</p>
        )}
      </section>
    );
  }

  return null;
}

async function githubFile(repository: string, file: string, ref: string) {
  const path = file.split('/').map(encodeURIComponent).join('/');
  const result = await github(repository, `contents/${path}?ref=${encodeURIComponent(ref)}`);
  return typeof result?.content === 'string' ? Buffer.from(result.content, 'base64').toString('utf8') : null;
}
