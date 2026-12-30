import { isUuid } from '@/lib/uuid';
import type { ContentKind, Snapshot } from '../content/content-api';
import { isKind } from '../content/content-kinds';

export type CopiedItem = { kind: ContentKind; id: string; isPublic: boolean; snapshot: Snapshot };
/** `exportedAt` is empty when the file has no readable date. */
export type Copy = { exportedAt: string; items: CopiedItem[] };

const NOT_A_COPY = 'This file is not a copy with content that can be restored. Choose one from “Download a copy”.';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** The server checks every text and image again when the item is restored. */
function isCopiedItem(value: unknown): value is CopiedItem {
  if (!isObject(value) || !isObject(value.snapshot)) return false;
  const { title, slug, fields } = value.snapshot;
  const hasContent = typeof title === 'string' && typeof slug === 'string' && isObject(fields);
  return hasContent && typeof value.kind === 'string' && isKind(value.kind) && isUuid(value.id);
}

const readDate = (value: unknown) => (typeof value === 'string' && !Number.isNaN(Date.parse(value)) ? value : '');

/** Reads a downloaded copy. Dev logs come last, because each one needs its project. */
export function readCopy(text: string): Copy {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error(NOT_A_COPY);
  }
  if (!isObject(file) || !Array.isArray(file.items) || !file.items.every(isCopiedItem)) throw new Error(NOT_A_COPY);
  const isDevLog = ({ kind }: CopiedItem) => kind === 'devlog';
  const items = [...file.items.filter((item) => !isDevLog(item)), ...file.items.filter(isDevLog)];
  return { exportedAt: readDate(file.exportedAt), items };
}
