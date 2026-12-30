import { safeReference } from '@/lib/content';
import { InputError } from '@/lib/input-error';
import { NORMAL_PLACEMENT, PLACEMENT_LIMITS, type Logo, type LogoPlacement } from '@/lib/logo';
import { completeMenu, type MenuItem } from '@/lib/menu';
import { writtenTexts } from '@/lib/page-texts';
import { conflict, RouteError, type AdminDatabase } from './admin-route';
import { CONTENT_KINDS, type ContentKind } from './content-snapshot';
import { readImageInput, type Image } from './image-input';
import { readText, readUpdatedAt, requireFields } from './form-fields';
import { readMenu } from './menu-input';
import { readPageTexts } from './page-text-input';
import { result } from './query';
import type { SiteDetails } from '@/lib/site-settings';
import { isUuid } from '@/lib/uuid';

type Body = Record<string, unknown>;
export type HomeSettings = {
  now: string;
  pinned: { kind: ContentKind; id: string }[];
  sections: { name: string; visible: boolean }[];
  /** The large picture. */
  image: Image | null;
};

const isObject = (value: unknown): value is Body =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

function readList(body: Body, name: string, max: number, message: string) {
  const list = body[name];
  if (!Array.isArray(list) || list.length > max || !list.every(isObject)) throw new InputError(message, name);
  return list as Body[];
}

/** A form from before the picture existed does not send it. Then it is left out here as well. */
export function readHome(body: Body): Omit<HomeSettings, 'image'> & { image?: Image | null } {
  requireFields(body, ['now', 'pinned', 'sections']);
  const pinned = readList(body, 'pinned', 12, 'Pin up to 12 items.').map(({ kind, id }) => {
    const known = CONTENT_KINDS.find((candidate) => candidate === kind);
    if (!known || !isUuid(id)) throw new InputError('A pinned item is invalid.', 'pinned');
    return { kind: known, id: id.toLowerCase() };
  });
  if (new Set(pinned.map(({ id }) => id)).size < pinned.length)
    throw new InputError('An item can be pinned once.', 'pinned');
  const sections = readList(body, 'sections', 20, 'Use up to 20 sections.').map(({ name, visible }) => {
    if (typeof name !== 'string' || !/^[a-z0-9-]{1,40}$/.test(name) || typeof visible !== 'boolean') {
      throw new InputError('A section is invalid.', 'sections');
    }
    return { name, visible };
  });
  if (new Set(sections.map(({ name }) => name)).size < sections.length)
    throw new InputError('A section can be listed once.', 'sections');
  return {
    now: readText(body, 'now', 'The text', 280) ?? '',
    pinned,
    sections,
    ...(body.image !== undefined && { image: readImageInput(body.image, 'image', 'The picture') }),
  };
}

function readLogo(value: unknown): Logo | null {
  const image = readImageInput(value, 'logo', 'The logo');
  if (!image) return null;
  const { followsTheme } = value as Body;
  if (typeof followsTheme !== 'boolean') throw new InputError('The logo is invalid.', 'logo');
  return { src: image.src, followsTheme, ...readPlacement(value as Body) };
}

function readPlacement(body: Body): LogoPlacement {
  const placement = { ...NORMAL_PLACEMENT };
  for (const field of Object.keys(NORMAL_PLACEMENT) as (keyof LogoPlacement)[]) {
    const chosen = body[field];
    if (chosen === undefined) continue;
    const [min, max] = PLACEMENT_LIMITS[field];
    if (!Number.isInteger(chosen) || Number(chosen) < min || Number(chosen) > max) {
      throw new InputError('The size or position of the logo is outside its limits.', 'logo');
    }
    placement[field] = Number(chosen);
  }
  return placement;
}

/** A form from before the logo could be chosen does not send it. Then it is left out here as well. */
export function readSite(body: Body): SiteDetails {
  requireFields(body, ['title', 'description', 'image', 'announcement']);
  return {
    title: readText(body, 'title', 'Title', 70) ?? '',
    description: readText(body, 'description', 'Description', 200) ?? '',
    image: readImageInput(body.image, 'image', 'The sharing image'),
    announcement: readAnnouncement(body.announcement),
    ...(body.logo !== undefined && { logo: readLogo(body.logo) }),
  };
}

function readAnnouncement(value: unknown): SiteDetails['announcement'] {
  if (value === null) return null;
  if (!isObject(value)) throw new InputError('The announcement is invalid.', 'announcement');
  const text = readText(value, 'text', 'The announcement', 200);
  if (!text) throw new InputError('Write the announcement, or remove it.', 'announcement');
  const href = readText(value, 'href', 'The link', 2000) || null;
  if (href && !safeReference(href))
    throw new InputError('The link needs an https:// address or a path on this site.', 'announcement');
  const endsAt = value.endsAt || null;
  if (endsAt !== null && (typeof endsAt !== 'string' || Number.isNaN(Date.parse(endsAt)))) {
    throw new InputError('The end date is invalid.', 'announcement');
  }
  return { text, href, endsAt: endsAt && new Date(endsAt).toISOString() };
}

const READERS = { home: readHome, site: readSite, pages: readPageTexts, menu: readMenu };
type Name = keyof typeof READERS;

export function readSettingsName(name: string): Name {
  if (!Object.hasOwn(READERS, name)) throw new RouteError(404, { error: 'Unknown settings.', code: 'not_found' });
  return name as Name;
}

type Row = { value: Body; updated_at: string };
function present(name: Name, { value, updated_at }: Row) {
  if (name === 'home') return { image: null, ...value, updatedAt: updated_at };
  if (name === 'site') return { logo: null, ...value, updatedAt: updated_at };
  if (name === 'menu') return { items: completeMenu((value.items as MenuItem[]) ?? []), updatedAt: updated_at };
  if (name === 'pages') return { ...writtenTexts(value), updatedAt: updated_at };
  return { ...value, updatedAt: updated_at };
}

export async function loadSettings(db: AdminDatabase, name: Name) {
  const row = result(await db.from('site_settings').select('value,updated_at').eq('name', name).single()) as Row;
  return present(name, row);
}

const LIVE = {
  journey: 'thread_subthreads',
  project: 'threads',
  devlog: 'project_dev_logs',
  news: 'manual_news',
} as const;

async function requirePublished(db: AdminDatabase, pinned: HomeSettings['pinned'], known: HomeSettings['pinned']) {
  // An item that left the site stays pinned until the owner removes it.
  const added = pinned.filter(({ kind, id }) => !known.some((pin) => pin.kind === kind && pin.id === id));
  const found = await Promise.all(
    added.map(({ kind, id }) => {
      const published = db.from(LIVE[kind]).select('id').eq('id', id).eq('status', 'published');
      // Journey threads are in the same table as projects.
      return (kind === 'project' ? published.eq('destination', 'projects') : published).maybeSingle().then(result);
    }),
  );
  if (found.some((row) => !row)) throw new InputError('Publish an item before pinning it.', 'pinned');
}

export async function saveSettings(db: AdminDatabase, name: Name, body: Body) {
  const updatedAt = readUpdatedAt(body);
  const value = READERS[name](body);
  if ('pinned' in value) {
    const { pinned, image } = (await loadSettings(db, name)) as unknown as HomeSettings;
    await requirePublished(db, value.pinned, pinned);
    if (value.image === undefined) value.image = image;
  }
  if ('announcement' in value && value.logo === undefined) {
    const { logo } = (await loadSettings(db, name)) as unknown as SiteDetails;
    value.logo = logo;
  }
  const saved = result(
    await db
      .from('site_settings')
      .update({ value })
      .eq('name', name)
      .eq('updated_at', updatedAt)
      .select('value,updated_at')
      .maybeSingle(),
  ) as Row | null;
  if (!saved) throw conflict(await loadSettings(db, name));
  return present(name, saved);
}
