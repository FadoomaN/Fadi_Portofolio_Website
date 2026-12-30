import type { NextRequest } from 'next/server';
import { InputError } from '@/lib/input-error';
import { isAdminHost, requestHostname } from '@/lib/hosts';
import { createServiceSupabaseClient } from '@/lib/supabase/service';
import type { AdminDatabase } from './admin-route';
import { result } from './query';
import { withinLimit } from './request-limit';

// Several visitors can share one address. More than this is not somebody reading.
const VIEWS = { action: 'view', limit: 200, seconds: 10 * 60 };
const PAGE_ADDRESS = /^\/[a-z0-9/-]{0,400}$/;
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse/i;
const PERIODS = [7, 30, 90, 365];

type PageViews = {
  total: number;
  before: number;
  days: { day: string; views: number }[];
  pages: { path: string; title: string; views: number }[];
};

/** Counts that a public page was opened. The visitor is not told when a view is left out. */
export async function countView(request: NextRequest, path: unknown) {
  if (typeof path !== 'string' || !PAGE_ADDRESS.test(path)) return;
  if (isAdminHost(requestHostname(request)) || BOT.test(request.headers.get('user-agent') ?? 'bot')) return;
  if (!(await withinLimit(request, VIEWS))) return;
  const { error } = await createServiceSupabaseClient().rpc('count_page_view', { p_path: path });
  if (error) throw new Error(`The view could not be counted: ${error.message}`);
}

export async function loadPageViews(db: AdminDatabase, period: string | null) {
  const days = Number(period ?? 30);
  if (!PERIODS.includes(days)) throw new InputError(`Choose ${PERIODS.join(', ')} days.`);
  return result(await db.rpc('page_view_summary', { p_days: days })) as PageViews;
}
