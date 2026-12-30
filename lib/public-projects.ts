import { cache } from 'react';
import { blocksToDocument, documentToBlocks } from './content-document';
import { newsExcerpt, newsText } from './news';
import type { ProjectEntry } from './project-entries';
import type { DevLog, Project, ProjectBlock } from './projects';
import { fillSharedBlocks } from './shared-blocks';
import { createServerSupabaseClient } from './supabase/server';

type StoredText = Pick<Project, 'document'>;

const UNAVAILABLE = 'Projects are temporarily unavailable.';

const CARD_COLUMNS =
  'id,title,slug,category,description,cover_media_reference,cover_alt,cover_position_x,cover_position_y,' +
  'tags,project_version,project_stage';

export type ProjectSummary = Pick<
  Project,
  | 'id'
  | 'title'
  | 'slug'
  | 'category'
  | 'description'
  | 'cover_media_reference'
  | 'cover_alt'
  | 'cover_position_x'
  | 'cover_position_y'
  | 'tags'
  | 'project_version'
  | 'project_stage'
>;

/** Every published project, in the owner's order. */
export async function loadProjects() {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('threads')
    .select(CARD_COLUMNS)
    .eq('destination', 'projects')
    .eq('status', 'published')
    .order('featured', { ascending: false })
    .order('sort_order')
    .order('id');
  if (error) throw new Error(UNAVAILABLE);
  return data as unknown as ProjectSummary[];
}

export const getProject = cache(async (slug: string) => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('threads')
    .select('*')
    .eq('destination', 'projects')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error(UNAVAILABLE);
  return data as Project | null;
});

/** One dev log or release, by its address. */
export const getProjectEntry = cache(async (projectId: string, slug: string) => {
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('project_dev_logs')
    .select('*')
    .eq('project_id', projectId)
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw new Error(UNAVAILABLE);
  return data as DevLog | null;
});

/** What the owner wrote about the project. */
export const loadProjectText = (project: Project) =>
  textBlocks(project, { table: 'project_blocks', owner: 'project_id', id: project.id });

/** The text of a dev log or release. The first ones were written without blocks, as plain paragraphs. */
export async function loadEntryText(entry: DevLog) {
  const blocks = await textBlocks(entry, { table: 'project_devlog_blocks', owner: 'devlog_id', id: entry.id });
  if (blocks.length || !entry.content) return blocks;
  return [{ type: 'text' as const, data: { text: entry.content } }];
}

/** Gives the entries that have no summary the start of their text instead, so that visitors can choose from a list. */
export async function withOpenings(entries: ProjectEntry[]) {
  const unsummarized = entries.filter((entry) => !entry.summary).map((entry) => entry.id);
  if (!unsummarized.length) return entries;
  const db = await createServerSupabaseClient();
  const { data, error } = await db
    .from('project_dev_logs')
    .select('id,content,document,project_devlog_blocks(type,data)')
    .in('id', unsummarized)
    .eq('status', 'published')
    .order('sort_order', { referencedTable: 'project_devlog_blocks' })
    .order('created_at', { referencedTable: 'project_devlog_blocks' });
  if (error) throw new Error(UNAVAILABLE);
  const logs = await fillSharedBlocks(db, data);
  const openings = new Map(logs.map((log) => [log.id, openingOf(log)]));
  return entries.map((entry) => ({ ...entry, summary: entry.summary || openings.get(entry.id) || '' }));
}

type LogText = Pick<DevLog, 'content' | 'document'> & { project_devlog_blocks: Pick<ProjectBlock, 'type' | 'data'>[] };

/** Follows the order of loadEntryText, so that the list never shows a text that the log's own page leaves out. */
function openingOf({ content, document, project_devlog_blocks: blocks }: LogText) {
  const written = document ?? (blocks.length ? blocksToDocument(blocks) : null);
  return newsExcerpt(newsText({ summary: '', body: content, document: written }));
}

/** Texts from before the present editor are stored as blocks in a table of their own. */
async function textBlocks({ document }: StoredText, earlier: { table: string; owner: string; id: string }) {
  const db = await createServerSupabaseClient();
  if (document) {
    const [filled] = await fillSharedBlocks(db, [{ document }]);
    return documentToBlocks(filled.document);
  }
  const { data, error } = await db
    .from(earlier.table)
    .select('*')
    .eq(earlier.owner, earlier.id)
    .order('sort_order')
    .order('created_at');
  if (error) throw new Error(UNAVAILABLE);
  return data as ProjectBlock[];
}
