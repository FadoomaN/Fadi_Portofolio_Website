'use client';

import CommentList from './comment-list';
import CommentRules from './comment-rules';

/** Shows what the address names: `/comments` or `/comments/rules`. */
export default function CommentsSection({ path: [view] }: { path: string[] }) {
  return view === 'rules' ? <CommentRules /> : <CommentList />;
}
