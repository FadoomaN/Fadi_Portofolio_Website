import { adminRoute } from '@/lib/server/admin-route';
import { loadCommentRules, saveCommentRules } from '@/lib/server/comment-rules';

export const GET = adminRoute(({ db }) => loadCommentRules(db));

export const PUT = adminRoute(async ({ db, readBody }) => saveCommentRules(db, await readBody()));
