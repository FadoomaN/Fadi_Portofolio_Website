import type { AdminDatabase } from './admin-route';
import { result } from './query';

type Table = { key: string; columns?: string };

/** Every table with content, and the columns that give its rows a fixed order. */
export const EXPORTED: Record<string, Table> = {
  about_content: { key: 'id' },
  about_sections: { key: 'id' },
  admin_activity: { key: 'id' },
  admin_notes: { key: 'id' },
  comment_rules: { key: 'id' },
  content_events: { key: 'id' },
  content_items: { key: 'id' },
  content_redirects: { key: 'kind,scope,slug' },
  content_revisions: { key: 'id' },
  content_schedule: { key: 'item_id' },
  content_templates: { key: 'id' },
  // Without the codes that tell visitors apart.
  entry_comments: { key: 'id', columns: 'id,entry_id,parent_comment_id,author_name,body,status,created_at,updated_at' },
  experiences: { key: 'id' },
  journey_activity: { key: 'id' },
  journey_categories: { key: 'id' },
  journey_threads: { key: 'id' },
  journey_updates: { key: 'id' },
  manual_news: { key: 'id' },
  media_assets: { key: 'id' },
  project_blocks: { key: 'id' },
  project_dev_logs: { key: 'id' },
  project_devlog_blocks: { key: 'id' },
  project_updates: { key: 'id' },
  projects: { key: 'id' },
  public_contact_settings: { key: 'id' },
  site_footer_settings: { key: 'id' },
  site_profile: { key: 'id' },
  site_settings: { key: 'name' },
  thread_entries: { key: 'id' },
  thread_media: { key: 'id' },
  thread_redirects: { key: 'slug' },
  thread_subthreads: { key: 'id' },
  threads: { key: 'id' },
};

/** Messages and accounts, and records that only limit how often a visitor may act. */
export const NOT_EXPORTED = [
  'admin_contact_settings',
  'admin_users',
  'contact_messages',
  'contact_submission_limits',
  'entry_reactions',
  'feedback_rate_limits',
  'request_limits',
];

// The API answers with at most this many rows.
const PAGE = 1000;

async function readAll(db: AdminDatabase, name: string, { key, columns = '*' }: Table) {
  const rows: unknown[] = [];
  for (;;) {
    let query = db
      .from(name)
      .select(columns)
      .range(rows.length, rows.length + PAGE - 1);
    for (const column of key.split(',')) query = query.order(column);
    const page = result(await query) ?? [];
    rows.push(...page);
    if (page.length < PAGE) return rows;
  }
}

export async function exportContent(db: AdminDatabase) {
  const tables = await Promise.all(
    Object.entries(EXPORTED).map(async ([name, table]) => [name, await readAll(db, name, table)] as const),
  );
  const content = Object.fromEntries(tables);
  const files = (content.media_assets as { path: string; name: string }[]).map(({ path, name }) => ({
    name,
    address: db.storage.from('media').getPublicUrl(path).data.publicUrl,
  }));
  return { exportedAt: new Date().toISOString(), files, tables: content };
}
