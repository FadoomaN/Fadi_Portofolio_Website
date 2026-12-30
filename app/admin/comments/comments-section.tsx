'use client';

import CommentList from './comment-list';
import CommentRules from './comment-rules';
import FeedbackTable from './feedback-table';
import './comments.css';

/** Shows what the address names: `/comments`, `/comments/rules` or `/comments/pages`. */
export default function CommentsSection({ path: [view] }: { path: string[] }) {
  if (view === 'rules') return <CommentRules />;
  if (view === 'pages') return <FeedbackTable />;
  return <CommentList />;
}
