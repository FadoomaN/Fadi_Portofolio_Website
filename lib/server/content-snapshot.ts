import { safeReference, type EntryMedia } from '@/lib/content';
import { blocksToDocument, readDocument } from '@/lib/content-document';
import { InputError } from '@/lib/input-error';
import type { ProjectBlock } from '@/lib/projects';
import { legacyParagraphs, parseRichText, type RichTextDocument, type RichTextNode } from '@/lib/rich-text';
import { isUuid } from '@/lib/uuid';
import { readImageInput, storedImage, type Image } from './image-input';
import { readText, SLUG } from './form-fields';
import { readDraftChanges, readRelease } from './release-input';
import { readCommentsEnabled, readDevLogInput, readProjectInput, readStoryInput } from './project-input';

export const CONTENT_KINDS = ['journey', 'project', 'devlog', 'news'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];
export type Cover = Image;

/** What the editor works on: the same shape for every kind of content. */
export type Snapshot = {
  title: string;
  slug: string;
  summary: string;
  cover: Cover | null;
  body: RichTextDocument;
  fields: Record<string, unknown>;
};

type Row = Record<string, unknown>;
type Block = Pick<ProjectBlock, 'type' | 'data'>;

/** What search engines and shared links show. Empty means the title and summary of the item. */
const SHARING = ['shareTitle', 'shareDescription'];

const FIELDS: Record<ContentKind, readonly string[]> = {
  journey: ['threadId', 'publishedOn', 'commentsEnabled', 'sortOrder'],
  project: [
    'domain',
    'version',
    'startedOn',
    'tags',
    'progress',
    'repository',
    'liveUrl',
    'license',
    'milestone',
    'team',
    'featured',
    'sortOrder',
    'stage',
    'commentsEnabled',
  ],
  devlog: ['projectId', 'kind', 'entryDate', 'version', 'tag', 'githubUrl', 'changes'],
  news: [],
};

const isObject = (value: unknown): value is Row => Boolean(value) && typeof value === 'object' && !Array.isArray(value);

/** Checks the shape of a draft. It may be incomplete, but must not hold anything the editor cannot show again. */
export function readSnapshot(kind: ContentKind, value: unknown): Snapshot {
  if (!isObject(value)) throw new InputError('The draft is invalid.');
  const fields = value.fields ?? {};
  if (!isObject(fields)) throw new InputError('The draft is invalid.');
  for (const [name, field] of Object.entries(fields)) {
    if (!FIELDS[kind].includes(name) && !SHARING.includes(name))
      throw new InputError(`Unknown field: ${name.slice(0, 40)}.`);
    if (name === 'changes') {
      readDraftChanges(field);
      continue;
    }
    const isList = Array.isArray(field) && field.length <= 50 && field.every((item) => typeof item === 'string');
    if (field !== null && !isList && !['string', 'number', 'boolean'].includes(typeof field)) {
      throw new InputError('This field is invalid.', name);
    }
  }
  return {
    title: readText(value, 'title', 'Title', 180) ?? '',
    slug: readText(value, 'slug', 'Address', 120) ?? '',
    summary: readText(value, 'summary', 'Summary', 1000) ?? '',
    cover: readCover(kind, value.cover),
    body: readDocument(value.body),
    fields,
  };
}

function readCover(kind: ContentKind, value: unknown): Cover | null {
  if (kind === 'devlog' && value) throw new InputError('Dev logs have no cover image.', 'cover');
  return readImageInput(value, 'cover', 'The cover');
}

/** Converts a complete snapshot to the columns of the live table, or says what is missing. */
export function toLiveFields(kind: ContentKind, id: string, snapshot: Snapshot): Row {
  return { ...toKindFields(kind, id, snapshot), ...toSharing(snapshot) };
}

function toKindFields(kind: ContentKind, id: string, snapshot: Snapshot): Row {
  if (kind === 'journey') return toStory(id, snapshot);
  if (kind === 'project') return toProject(id, snapshot);
  if (kind === 'devlog') return toDevLog(id, snapshot);
  return toNews(snapshot);
}

function toSharing({ fields }: Snapshot) {
  return {
    share_title: readText(fields, 'shareTitle', 'The title for sharing', 70) ?? '',
    share_description: readText(fields, 'shareDescription', 'The description for sharing', 200) ?? '',
  };
}

function toStory(id: string, { title, slug, summary, cover, fields }: Snapshot) {
  const input = readStoryInput({
    ...fields,
    commentsEnabled: fields.commentsEnabled ?? true,
    sortOrder: fields.sortOrder ?? 0,
    id,
    title,
    slug,
  });
  return {
    ...input,
    description: summary,
    cover_media_reference: cover?.src ?? null,
    cover_alt: cover?.alt ?? '',
    cover_position_x: cover?.focalX ?? 50,
    cover_position_y: cover?.focalY ?? 50,
  };
}

const asList = new Intl.ListFormat('en-GB');

/** Names everything that is missing at once, so that the owner doesn't have to try again for each field. */
function requireBeforePublishing(fields: { field: string; value: unknown; what: string }[]) {
  const missing = fields.filter(({ value }) => !value);
  if (!missing.length) return;
  const names = asList.format(missing.map(({ what }) => what));
  throw new InputError(`Before publishing, add ${names}.`, missing[0].field);
}

function toProject(id: string, { title, slug, summary, cover, fields }: Snapshot) {
  const hasTechnology = Array.isArray(fields.tags) && fields.tags.some((tag) => tag.trim());
  requireBeforePublishing([
    { field: 'title', value: title, what: 'a title' },
    { field: 'summary', value: summary, what: 'a summary' },
    { field: 'domain', value: fields.domain, what: 'an area' },
    { field: 'startedOn', value: fields.startedOn, what: 'the date it started' },
    { field: 'tags', value: hasTechnology, what: 'at least one technology' },
  ]);

  const input = readProjectInput({
    ...Object.fromEntries(FIELDS.project.map((name) => [name, fields[name] ?? null])),
    featured: fields.featured ?? false,
    sortOrder: fields.sortOrder ?? 0,
    id,
    title,
    slug,
    description: summary,
    coverMediaReference: cover?.src ?? null,
    coverPositionX: cover?.focalX ?? 50,
    coverPositionY: cover?.focalY ?? 50,
  });
  return {
    ...input.fields,
    cover_alt: cover?.alt ?? '',
    comments_enabled: readCommentsEnabled(fields.commentsEnabled ?? true),
  };
}

function toDevLog(id: string, { title, slug, summary, fields }: Snapshot) {
  if (!isUuid(fields.projectId)) throw new InputError('Choose the project this log belongs to.', 'projectId');
  const input = readDevLogInput({
    ...Object.fromEntries(FIELDS.devlog.map((name) => [name, fields[name] ?? null])),
    id,
    title,
    slug,
    summary,
  });
  return { ...input.fields, ...readRelease(fields), project_id: input.projectId };
}

function toNews({ title, slug, summary, cover }: Snapshot) {
  if (title.length < 2) throw new InputError('Title needs at least 2 characters.', 'title');
  if (!SLUG.test(slug)) throw new InputError('A valid URL slug is required.', 'slug');
  return {
    title,
    slug,
    summary,
    media_reference: cover?.src ?? null,
    media_alt: cover?.alt || null,
    media_position_x: cover?.focalX ?? 50,
    media_position_y: cover?.focalY ?? 50,
  };
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

/** Converts a live row to what the editor shows, including rows written by the earlier editors. */
export function fromLiveRow(kind: ContentKind, row: Row, blocks: Block[]): Snapshot {
  const snapshot = fromKindRow(kind, row, blocks);
  const sharing = { shareTitle: text(row.share_title), shareDescription: text(row.share_description) };
  return { ...snapshot, fields: { ...snapshot.fields, ...sharing } };
}

function fromKindRow(kind: ContentKind, row: Row, blocks: Block[]): Snapshot {
  const base = { title: text(row.title), slug: text(row.slug) };
  if (kind === 'journey') {
    const entry = (row.thread_entries as Row[] | undefined)?.[0] ?? {};
    const body = liveDocument(entry, blocks, text(entry.content));
    return {
      ...base,
      summary: text(row.description),
      cover: storedImage(row.cover_media_reference, row.cover_alt, row.cover_position_x, row.cover_position_y),
      body: entry.document ? body : { type: 'doc', content: [...storyImages(entry), ...body.content] },
      fields: {
        threadId: row.thread_id,
        publishedOn: entry.published_on ?? null,
        commentsEnabled: entry.comments_enabled ?? true,
        sortOrder: row.sort_order,
      },
    };
  }
  if (kind === 'project') {
    return {
      ...base,
      summary: text(row.description),
      cover: storedImage(row.cover_media_reference, row.cover_alt, row.cover_position_x, row.cover_position_y),
      body: liveDocument(row, blocks, ''),
      fields: {
        domain: row.category,
        version: row.project_version,
        startedOn: row.project_started_on,
        tags: row.tags,
        progress: row.project_progress,
        repository: row.project_repository,
        liveUrl: row.live_url,
        license: row.project_license,
        milestone: row.project_milestone,
        team: row.project_team,
        featured: row.featured,
        sortOrder: row.sort_order,
        stage: row.project_stage ?? null,
        commentsEnabled: row.comments_enabled ?? true,
      },
    };
  }
  if (kind === 'devlog') {
    return {
      ...base,
      summary: text(row.summary),
      cover: null,
      body: liveDocument(row, blocks, text(row.content)),
      fields: {
        projectId: row.project_id,
        kind: row.kind ?? 'log',
        entryDate: row.entry_date,
        version: row.version,
        tag: row.tag,
        githubUrl: row.github_url,
        changes: row.changes ?? [],
      },
    };
  }
  return {
    ...base,
    summary: text(row.summary),
    cover: storedImage(row.media_reference, row.media_alt, row.media_position_x, row.media_position_y),
    body: liveDocument(row, blocks, text(row.body)),
    fields: {},
  };
}

/** The earlier editor kept a story's image beside its text. In a document it comes first. */
function storyImages(entry: Row): RichTextNode[] {
  return ((entry.thread_media ?? []) as EntryMedia[])
    .filter((media) => media.media_type === 'image' && safeReference(media.media_reference))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((media) => ({
      type: 'image',
      attrs: {
        src: media.media_reference,
        alt: media.media_alt,
        caption: media.caption,
        fit: 'contain',
        focalX: 50,
        focalY: 50,
      },
    }));
}

function liveDocument(row: Row, blocks: Block[], body: string): RichTextDocument {
  if (row.document) return row.document as RichTextDocument;
  if (blocks.length) return blocksToDocument(blocks);
  return (
    parseRichText(body) ?? {
      type: 'doc',
      content: legacyParagraphs(body).map((line) => ({ type: 'paragraph', content: [{ type: 'text', text: line }] })),
    }
  );
}
