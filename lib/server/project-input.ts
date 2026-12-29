import { safeReference } from '@/lib/content';
import { InputError } from '@/lib/input-error';
import { PROJECT_STAGES, PROJECT_STATUSES, REPOSITORY } from '@/lib/projects';

export { InputError };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

type Body = Record<string, unknown>;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

/** Reads trimmed text. Returns undefined when the field was not sent. */
export function readText(body: Body, key: string, label: string, max: number) {
  const value = body[key];
  if (value === undefined) return undefined;
  if (value !== null && typeof value !== 'string') throw new InputError(`${label} is invalid.`, key);
  const text = (value ?? '').trim();
  if (text.length > max) throw new InputError(`${label} can be up to ${max.toLocaleString('en')} characters.`, key);
  return text;
}

/** Like readText, but an emptied field is stored as null. */
function readOptionalText(body: Body, key: string, label: string, max: number) {
  const text = readText(body, key, label, max);
  return text === undefined ? undefined : text || null;
}

export function readDate(body: Body, key: string, label: string) {
  const text = readOptionalText(body, key, label, 10);
  if (!text) return text;
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw new InputError(`${label} must be a valid date.`, key);
  }
  return text;
}

/** A form that saves everything at once must name every field, so an incomplete one never clears what is stored. */
export function requireFields(body: Body, names: readonly string[]) {
  const missing = names.find((name) => body[name] === undefined);
  if (missing) throw new InputError('The form is incomplete. Reload the page.', missing);
}

/** The moment a form was loaded, as the server sent it. It is compared as it is, so nothing is converted. */
export function readUpdatedAt(body: Body) {
  const { updatedAt } = body;
  if (typeof updatedAt !== 'string' || Number.isNaN(Date.parse(updatedAt)))
    throw new InputError('The version is missing. Reload the page.');
  return updatedAt;
}

export function readInteger(body: Body, key: string, label: string, min: number, max: number) {
  const value = body[key];
  if (value === undefined) return undefined;
  const number = typeof value === 'string' && value.trim() ? Number(value) : value;
  if (typeof number !== 'number' || !Number.isInteger(number) || number < min || number > max) {
    throw new InputError(`${label} must be a whole number between ${min} and ${max}.`, key);
  }
  return number;
}

function readHttpsUrl(body: Body, key: string, label: string) {
  const text = readOptionalText(body, key, label, 2000);
  if (text && (!text.startsWith('https://') || !safeReference(text))) {
    throw new InputError(`${label} must be a full https:// address.`, key);
  }
  return text;
}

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
    category: readText(body, 'domain', 'Domain', 80),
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
    project_milestone: readOptionalText(body, 'milestone', 'Milestone', 180),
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
  };
  return { id, fields };
}

/** Converts a journey story to columns of `thread_subthreads` and its `thread_entries` row. */
export function readStoryInput(body: Body) {
  const { title, slug } = readIdentity(body, 160);
  if (!isUuid(body.threadId)) throw new InputError('Choose the thread this story belongs to.', 'threadId');
  const publishedOn = readDate(body, 'publishedOn', 'Date');
  if (!publishedOn) throw new InputError('Add a date before publishing.', 'publishedOn');
  if (typeof body.commentsEnabled !== 'boolean')
    throw new InputError('The comment setting is invalid.', 'commentsEnabled');
  return {
    title,
    slug,
    thread_id: body.threadId,
    published_on: publishedOn,
    comments_enabled: body.commentsEnabled,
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
