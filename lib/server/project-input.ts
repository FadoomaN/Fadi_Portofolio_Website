import { safeReference } from '@/lib/content';
import { InputError } from '@/lib/input-error';
import { PROJECT_STAGES, PROJECT_STATUSES, REPOSITORY } from '@/lib/projects';
import { isUuid } from '@/lib/uuid';
import { readDate, readHttpsUrl, readInteger, readOptionalText, readText, SLUG } from './form-fields';

type Body = Record<string, unknown>;

function readStatus<Status extends string>(body: Body, statuses: readonly Status[]) {
  if (body.status === undefined) return undefined;
  if (!statuses.includes(body.status as Status)) throw new InputError('Choose a valid status.');
  return body.status as Status;
}

function readStage(body: Body) {
  const { stage } = body;
  if (stage === undefined) return undefined;
  if (stage === null || stage === '') return null;
  if (!PROJECT_STAGES.some((known) => known === stage)) throw new InputError('Choose a valid stage.', 'stage');
  return stage as string;
}

function readTags(body: Body) {
  if (body.tags === undefined) return undefined;
  if (!Array.isArray(body.tags) || body.tags.some((tag) => typeof tag !== 'string')) {
    throw new InputError('The tech stack is invalid.', 'tags');
  }
  const tags = body.tags.map((tag: string) => tag.trim()).filter(Boolean);
  if (tags.length > 24) throw new InputError('Use up to 24 technologies.', 'tags');
  return tags;
}

export function readCommentsEnabled(value: unknown) {
  if (typeof value !== 'boolean') throw new InputError('The comment setting is invalid.', 'commentsEnabled');
  return value;
}

function readIdentity(body: Body, titleLength: number) {
  const id = body.id || null;
  if (id !== null && !isUuid(id)) throw new InputError('The selected record is invalid.');
  const title = readText(body, 'title', 'Title', titleLength);
  const slug = readText(body, 'slug', 'URL slug', 120);
  if (title === '' || (!id && !title)) throw new InputError('Title is required.', 'title');
  if ((slug === undefined && !id) || (slug !== undefined && !SLUG.test(slug))) {
    throw new InputError('A valid URL slug is required.', 'slug');
  }
  return { id, title, slug };
}

/** Converts an editor request to columns of `threads`. Fields that were not sent stay undefined. */
export function readProjectInput(body: Body) {
  const { id, title, slug } = readIdentity(body, 160);
  const cover = readOptionalText(body, 'coverMediaReference', 'Cover image reference', 2000);
  if (cover && !safeReference(cover)) throw new InputError('Cover image reference is invalid.', 'coverMediaReference');
  const repository = readOptionalText(body, 'repository', 'Repository', 200);
  if (repository && !REPOSITORY.test(repository)) {
    throw new InputError('Repository must use owner/repository format.', 'repository');
  }
  if (body.featured !== undefined && typeof body.featured !== 'boolean') {
    throw new InputError('The featured setting is invalid.');
  }

  const fields = {
    title,
    slug,
    status: readStatus(body, PROJECT_STATUSES),
    category: readText(body, 'domain', 'Area', 80),
    description: readText(body, 'description', 'Description', 1000),
    cover_media_reference: cover,
    cover_position_x: readInteger(body, 'coverPositionX', 'Cover focal position', 0, 100),
    cover_position_y: readInteger(body, 'coverPositionY', 'Cover focal position', 0, 100),
    tags: readTags(body),
    featured: body.featured,
    sort_order: readInteger(body, 'sortOrder', 'Sort order', -100_000, 100_000),
    project_version: readOptionalText(body, 'version', 'Version', 80),
    project_started_on: readDate(body, 'startedOn', 'Started date'),
    project_progress:
      body.progress === '' || body.progress === null ? null : readInteger(body, 'progress', 'Progress', 0, 100),
    project_repository: repository,
    github_url: repository === undefined ? undefined : repository && `https://github.com/${repository}`,
    live_url: readHttpsUrl(body, 'liveUrl', 'Live site'),
    project_license: readOptionalText(body, 'license', 'License', 120),
    project_milestone: readOptionalText(body, 'milestone', 'What comes next', 180),
    project_team: readOptionalText(body, 'team', 'Team', 300),
    project_stage: readStage(body),
  };
  return { id, fields };
}

/** Converts the form of a journey thread to columns of `threads`. */
export function readThreadInput(body: Body) {
  const { id, title, slug } = readIdentity(body, 160);
  const cover = readOptionalText(body, 'cover', 'Cover image', 2000);
  if (cover && !safeReference(cover)) throw new InputError('Upload the cover image again.', 'cover');
  if (typeof body.featured !== 'boolean') throw new InputError('The featured setting is invalid.');
  const fields = {
    title,
    slug,
    status: readStatus(body, PROJECT_STATUSES),
    description: readText(body, 'description', 'Description', 10_000),
    category: readText(body, 'category', 'Category', 60),
    cover_media_reference: cover,
    cover_position_x: readInteger(body, 'focalX', 'Cover focal position', 0, 100),
    cover_position_y: readInteger(body, 'focalY', 'Cover focal position', 0, 100),
    featured: body.featured,
    sort_order: readInteger(body, 'sortOrder', 'Display order', -100_000, 100_000),
    // An editor that does not know the setting leaves it as it is.
    comments_enabled: body.commentsEnabled === undefined ? undefined : readCommentsEnabled(body.commentsEnabled),
  };
  return { id, fields };
}

/** Converts a journey story to columns of `thread_subthreads` and its `thread_entries` row. */
export function readStoryInput(body: Body) {
  const { title, slug } = readIdentity(body, 160);
  if (!isUuid(body.threadId)) throw new InputError('Choose the thread this story belongs to.', 'threadId');
  const publishedOn = readDate(body, 'publishedOn', 'Date');
  if (!publishedOn) throw new InputError('Add a date before publishing.', 'publishedOn');
  return {
    title,
    slug,
    thread_id: body.threadId,
    published_on: publishedOn,
    comments_enabled: readCommentsEnabled(body.commentsEnabled),
    sort_order: readInteger(body, 'sortOrder', 'Display order', -100_000, 100_000),
  };
}

/** Converts an editor request to columns of `project_dev_logs`. Fields that were not sent stay undefined. */
export function readDevLogInput(body: Body) {
  const { id, title, slug } = readIdentity(body, 180);
  if (!isUuid(body.projectId)) throw new InputError('Save the project before adding dev logs.');
  if (title !== undefined && title.length < 2) throw new InputError('Title needs at least 2 characters.', 'title');
  const entryDate = readDate(body, 'entryDate', 'Date');
  if (entryDate === null) throw new InputError('Date is required.', 'entryDate');

  const fields = {
    title,
    slug,
    status: readStatus(body, ['draft', 'published']),
    entry_date: entryDate,
    version: readOptionalText(body, 'version', 'Version', 80),
    tag: readOptionalText(body, 'tag', 'Tag', 80),
    summary: readText(body, 'summary', 'Summary', 1000),
    content: readText(body, 'content', 'Content', 30_000),
    github_url: readHttpsUrl(body, 'githubUrl', 'GitHub link'),
  };
  return { id, projectId: body.projectId, fields };
}
