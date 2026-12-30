import { ADMIN_ORIGIN } from '@/lib/hosts';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import { ownerAddress } from './owner-notifications';
import { result } from './query';
import { runRegularly } from './run-regularly';
import { canSendMail, sendMail } from './send-mail';

type PageFeedback = { title: string; likes: number; dislikes: number; comments: number; waiting: number };
type Summary = { until: string; pages: PageFeedback[] };

const HOUR = 60 * 60_000;

const counted = (count: number, one: string, many: string) => (count ? [`${count} ${count === 1 ? one : many}`] : []);

const describe = ({ likes, dislikes, comments }: Omit<PageFeedback, 'title' | 'waiting'>) =>
  [
    ...counted(comments, 'comment', 'comments'),
    ...counted(likes, 'like', 'likes'),
    ...counted(dislikes, 'dislike', 'dislikes'),
  ].join(', ');

const total = (pages: PageFeedback[], count: 'likes' | 'dislikes' | 'comments' | 'waiting') =>
  pages.reduce((sum, page) => sum + page[count], 0);

export function writeSummary(pages: PageFeedback[]) {
  const all = describe({
    likes: total(pages, 'likes'),
    dislikes: total(pages, 'dislikes'),
    comments: total(pages, 'comments'),
  });
  const waiting = total(pages, 'waiting');
  const lines = [
    'New since the last summary:',
    pages.map((page) => `${page.title}: ${describe(page)}`).join('\n'),
    ...(waiting ? [`Waiting for you to read: ${waiting}`] : []),
    `Read the comments: ${ADMIN_ORIGIN}/comments`,
    `Turn this mail off: ${ADMIN_ORIGIN}/notifications`,
  ];
  return { subject: `This week on your site: ${all}`, text: lines.join('\n\n') };
}

/** Sends the summary when a new week has begun. A week in which nothing happened gets no mail. */
export async function sendWeeklySummary() {
  if (!canSendMail()) return;
  const db = createServiceSupabaseClient();
  const summary = result(await db.rpc('weekly_summary_due')) as Summary | null;
  if (!summary) return;

  const { until, pages } = summary;
  if (pages.length) {
    const to = await ownerAddress(db);
    if (!to) return;
    await sendMail({ to, ...writeSummary(pages), key: `weekly-summary/${until}` });
  }
  // Only now is the week done. After a failure, the next run tries again.
  result(await db.from('owner_notifications').update({ summarized_until: until }).eq('id', 1));
}

export const sendWeeklySummaries = () => runRegularly('The weekly summary', HOUR, sendWeeklySummary);
