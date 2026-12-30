import { adminRequest } from '../admin-request';
import { isKind, itemPath, KINDS } from '../content/content-kinds';

export type MediaUse = { state: 'live' | 'draft' | 'history'; kind: string; id: string | null; title: string };
export type MediaItem = {
  id: string;
  src: string;
  name: string;
  alt: string;
  type: string;
  bytes: number;
  /** Not known for files from before the library. */
  width: number | null;
  height: number | null;
  createdAt: string;
  usedIn: MediaUse[];
};

const MEDIA = '/api/admin/media';

export const listMedia = (signal?: AbortSignal) =>
  adminRequest<{ items: MediaItem[] }>(MEDIA, 'The images could not be loaded.', {
    method: 'GET',
    signal,
    expects: 'items',
  });

export function addMedia(file: File) {
  const body = new FormData();
  body.set('file', file);
  return adminRequest<MediaItem>(MEDIA, 'The image could not be uploaded.', { body, expects: 'src' });
}

export const describeMedia = (id: string, fields: { name: string; alt: string }) =>
  adminRequest<MediaItem>(`${MEDIA}/${id}`, 'The description was not saved.', {
    method: 'PATCH',
    body: fields,
    expects: 'id',
  });

/** `includeHistory` also deletes an image that earlier versions show. */
export const deleteMedia = (id: string, includeHistory: boolean) =>
  adminRequest(`${MEDIA}/${id}`, 'The image was not deleted.', { method: 'DELETE', body: { includeHistory } });

const OTHER_PLACES: Record<string, { name: string; path?: string }> = {
  thread: { name: 'Journey thread', path: '/threads' },
  career: { name: 'Career', path: '/career' },
  profile: { name: 'Profile', path: '/profile' },
  about: { name: 'About', path: '/about' },
  footer: { name: 'Footer', path: '/contact' },
  contact: { name: 'Contact', path: '/contact' },
  settings: { name: 'Settings' },
  block: { name: 'Reusable block', path: '/content/blocks' },
  template: { name: 'Template', path: '/content/templates' },
  archive: { name: 'Content from the earliest version of the site' },
};

/** Where an image is used, in the owner's words, and where that is edited. */
export function placeOf({ kind, id, title }: MediaUse): { name: string; path?: string } {
  if (isKind(kind))
    return { name: `${KINDS[kind].name}: ${title || 'Untitled'}`, path: id ? itemPath(kind, id) : undefined };
  const place = OTHER_PLACES[kind] ?? { name: kind };
  if (kind === 'thread' && id) return { name: `${place.name}: ${title}`, path: `/threads/${id}` };
  if (kind === 'block' && id) return { name: `${place.name}: ${title}`, path: `/content/blocks/${id}` };
  if (kind === 'template') return { ...place, name: `${place.name}: ${title}` };
  // The homepage and the site have their own settings, named by the title.
  return kind === 'settings' ? { name: title } : place;
}

export function formatSize(bytes: number) {
  return bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} KB` : `${(bytes / 1_000_000).toFixed(1)} MB`;
}
