import { cache } from 'react';
import type { Image } from './server/image-input';
import { validPage } from './page-number';
import type { Change, DevLogKind } from './projects';
import { result } from './server/query';
import { createServerSupabaseClient } from './supabase/server';

export type ProjectEntry = {
  id: string;
  kind: DevLogKind;
  slug: string;
  title: string;
  /** The date the owner chose, which also gives the order. */
  date: string;
  /** When visitors could first read it. */
  publishedAt: string | null;
  version: string | null;
  tag: string | null;
  summary: string;
  githubUrl: string | null;
  changes: Change[];
  image: Image | null;
};
export type ProjectProgress = {
  logs: number;
  releases: number;
  latestRelease: (Pick<ProjectEntry, 'slug' | 'title' | 'date'> & { version: string }) | null;
  latestEntry: Pick<ProjectEntry, 'slug' | 'title' | 'date' | 'kind' | 'version' | 'publishedAt'> | null;
};
type Neighbour = Pick<ProjectEntry, 'slug' | 'title' | 'kind'>;

const PAGE = 20;

/** One page of a project's dev logs and releases, newest first. */
export async function loadProjectEntries(
  projectId: string,
  { kind, page = 1 }: { kind?: DevLogKind; page?: number } = {},
) {
  const shownPage = validPage(page);
  const db = await createServerSupabaseClient();
  const { entries, total } = result(
    await db.rpc('project_entries', { p_project: projectId, p_kind: kind ?? null, p_limit: PAGE, p_page: shownPage }),
  ) as { entries: ProjectEntry[]; total: number };
  return { entries, total, page: shownPage, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

/** How many entries each project has, and its latest release and entry. */
export async function loadProjectProgress(projectIds: string[]) {
  const db = await createServerSupabaseClient();
  const rows = result(await db.rpc('project_progress', { p_projects: projectIds })) as {
    project_id: string;
    logs: number;
    releases: number;
    latest_release: ProjectProgress['latestRelease'];
    latest_entry: ProjectProgress['latestEntry'];
  }[];
  return new Map(
    rows.map(({ project_id, logs, releases, latest_release, latest_entry }): [string, ProjectProgress] => [
      project_id,
      { logs, releases, latestRelease: latest_release, latestEntry: latest_entry },
    ]),
  );
}

/** The entries to read after and before this one. */
export const loadEntryNeighbours = cache(async (entryId: string) => {
  const db = await createServerSupabaseClient();
  const neighbours = result(await db.rpc('project_entry_neighbours', { p_entry: entryId }));
  return (neighbours ?? { newer: null, older: null }) as { newer: Neighbour | null; older: Neighbour | null };
});
