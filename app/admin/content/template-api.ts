import { randomUuid } from '@/lib/uuid';
import { adminRequest } from '../admin-request';
import { itemApi, type ContentKind, type Snapshot } from './content-api';
import { blankSnapshot, copyOf } from './content-kinds';

export type ListedTemplate = { id: string; kind: ContentKind; name: string; updatedAt: string };
type Template = ListedTemplate & { snapshot: Snapshot };

export const TEMPLATES = '/api/admin/templates';
export const NAME_MAX = 80;

/** A template of the same kind and name is replaced. */
export async function saveTemplate(kind: ContentKind, name: string, snapshot: Snapshot) {
  const { templates } = await adminRequest<{ templates: ListedTemplate[] }>(TEMPLATES, 'The template was not saved.', {
    method: 'GET',
    expects: 'templates',
  });
  const earlier = templates.find((template) => template.kind === kind && template.name === name);
  await adminRequest(`${TEMPLATES}/${earlier?.id ?? randomUuid()}`, 'The template was not saved.', {
    method: 'PUT',
    body: { kind, name, snapshot, updatedAt: earlier?.updatedAt ?? null },
  });
}

export const deleteTemplate = (id: string) =>
  adminRequest(`${TEMPLATES}/${id}`, 'The template was not deleted.', { method: 'DELETE', body: {} });

/** What a new item starts with. Its date is today, and not that of the item the template was made from. */
export function snapshotFrom({ kind, snapshot }: Pick<Template, 'kind' | 'snapshot'>): Snapshot {
  const { fields: ownFields } = blankSnapshot(kind);
  const dates = Object.fromEntries(
    Object.entries(ownFields).filter(([name]) => ['publishedOn', 'startedOn', 'entryDate'].includes(name)),
  );
  const copy = copyOf(kind, snapshot, snapshot.title);
  return { ...copy, fields: { ...copy.fields, ...dates } };
}

/** Stores the first draft of a new item, and gives its ID. */
export async function startFromTemplate(id: string) {
  const template = await adminRequest<Template>(`${TEMPLATES}/${id}`, 'The template could not be opened.', {
    method: 'GET',
    expects: 'snapshot',
  });
  const itemId = randomUuid();
  await itemApi(template.kind, itemId).saveDraft(snapshotFrom(template), 0);
  return itemId;
}
