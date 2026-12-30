import { InputError } from '@/lib/input-error';
import type { AdminDatabase } from './admin-route';
import { CONTENT_KINDS, readSnapshot, type ContentKind, type Snapshot } from './content-snapshot';
import { readText } from './form-fields';
import { deleteOwnRow, loadOwnRow, saveOwnRow } from './own-rows';
import { result } from './query';

const LISTED = 'id,kind,name,updatedAt:updated_at';
const TEMPLATES = {
  table: 'content_templates',
  columns: `${LISTED},snapshot`,
  gone: 'This template no longer exists.',
};
type ListedTemplate = { id: string; kind: ContentKind; name: string; updatedAt: string };
type Template = ListedTemplate & { snapshot: Snapshot };

export async function listTemplates(db: AdminDatabase) {
  return (result(await db.from('content_templates').select(LISTED).order('name').order('id')) ??
    []) as ListedTemplate[];
}

export const loadTemplate = (db: AdminDatabase, id: string) => loadOwnRow<Template>(db, TEMPLATES, id);

export async function saveTemplate(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  const kind = CONTENT_KINDS.find((known) => known === body.kind);
  if (!kind) throw new InputError('Choose what the template is for.', 'kind');
  const name = readText(body, 'name', 'The name', 80);
  if (!name) throw new InputError('Give the template a name.', 'name');
  // Two items cannot share an address, so a template never has one.
  const snapshot = { ...readSnapshot(kind, body.snapshot), slug: '' };
  return saveOwnRow<Template>(db, TEMPLATES, id, { kind, name, snapshot }, body);
}

export const deleteTemplate = (db: AdminDatabase, id: string) => deleteOwnRow(db, TEMPLATES, id);
