import { InputError } from '@/lib/input-error';
import type { createServiceSupabaseClient } from '@/lib/supabase/service';
import { conflict, type AdminDatabase } from './admin-route';
import { readUpdatedAt, requireFields } from './form-fields';
import { result } from './query';

type Body = Record<string, unknown>;
type Database = AdminDatabase | ReturnType<typeof createServiceSupabaseClient>;
/** Which comments wait until the owner has read them. */
export type CommentRules = { holdAll: boolean; holdLinks: boolean; words: string[] };
type StoredRules = CommentRules & { updatedAt: string };

const COLUMNS = 'holdAll:hold_all,holdLinks:hold_links,words,updatedAt:updated_at';
const MAX_WORDS = 200;
const MAX_WORD = 60;
const LINK = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|ru|xyz|info|shop|site|top)\b/i;

const normalize = (text: string) => text.normalize('NFKC').toLowerCase();

/** Finds a word or phrase on its own, so that "ass" is not found in "class". */
function includesWord(text: string, word: string) {
  const literal = normalize(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${literal}(?![\\p{L}\\p{N}])`, 'u').test(text);
}

export function shouldHold({ holdAll, holdLinks, words }: CommentRules, ...texts: string[]) {
  const text = normalize(texts.join('\n'));
  return holdAll || (holdLinks && LINK.test(text)) || words.some((word) => includesWord(text, word));
}

export async function loadCommentRules(db: Database) {
  return result(await db.from('comment_rules').select(COLUMNS).eq('id', 1).single()) as StoredRules;
}

function readWords(value: unknown) {
  if (!Array.isArray(value) || !value.every((word) => typeof word === 'string')) {
    throw new InputError('The list of words is invalid.', 'words');
  }
  const words = value.map((word: string) => word.trim()).filter(Boolean);
  if (words.length > MAX_WORDS) throw new InputError(`Use up to ${MAX_WORDS} words.`, 'words');
  if (words.some((word) => word.length > MAX_WORD)) {
    throw new InputError(`A word can be up to ${MAX_WORD} characters.`, 'words');
  }
  return [...new Map(words.map((word) => [normalize(word), word])).values()];
}

export function readCommentRules(body: Body): CommentRules {
  requireFields(body, ['holdAll', 'holdLinks', 'words']);
  const { holdAll, holdLinks } = body;
  if (typeof holdAll !== 'boolean') throw new InputError('Choose if every comment waits.', 'holdAll');
  if (typeof holdLinks !== 'boolean') throw new InputError('Choose if comments with links wait.', 'holdLinks');
  return { holdAll, holdLinks, words: readWords(body.words) };
}

export async function saveCommentRules(db: AdminDatabase, body: Body) {
  const { holdAll, holdLinks, words } = readCommentRules(body);
  const saved = result(
    await db
      .from('comment_rules')
      .update({ hold_all: holdAll, hold_links: holdLinks, words })
      .eq('id', 1)
      .eq('updated_at', readUpdatedAt(body))
      .select(COLUMNS)
      .maybeSingle(),
  ) as StoredRules | null;
  if (!saved) throw conflict(await loadCommentRules(db));
  return saved;
}
