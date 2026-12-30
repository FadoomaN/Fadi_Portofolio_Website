import { useSyncExternalStore } from 'react';

/**
 * Remembers in the visitor's own browser when they last looked at a project, to mark what is new.
 * Nothing about it is sent to the server.
 */
type Visit = { previous: string | null; latest: string };

const STORAGE_KEY = 'project-visits';
/** Opening an entry and going back is still the same visit. */
const VISIT_LENGTH = 30 * 60 * 1000;

const visitsOfThisPage = new Map<string, string | null>();

function readVisits(): Record<string, Visit> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
}

function saveVisits(visits: Record<string, Visit>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
  } catch {
    // Without storage nothing is marked as new, and the page works as usual.
  }
}

/** Counts this look at the project, and returns when the visit before it was. */
function visit(projectId: string) {
  const known = visitsOfThisPage.get(projectId);
  if (known !== undefined) return known;
  const visits = readVisits();
  const last = visits[projectId];
  const now = new Date();
  const isSameVisit = last && now.getTime() - Date.parse(last.latest) < VISIT_LENGTH;
  const previous = (isSameVisit ? last.previous : last?.latest) ?? null;
  saveVisits({ ...visits, [projectId]: { previous, latest: now.toISOString() } });
  visitsOfThisPage.set(projectId, previous);
  return previous;
}

const lastLook = (projectId: string) => readVisits()[projectId]?.latest ?? null;
const neverChanges = () => () => {};
const unknownOnServer = () => null;

/** When the visitor was at this project before. Null on a first visit. */
export function usePreviousVisit(projectId: string) {
  return useSyncExternalStore(neverChanges, () => visit(projectId), unknownOnServer);
}

/** When the visitor last looked at this project, without counting as a look. */
export function useLastLook(projectId: string) {
  return useSyncExternalStore(neverChanges, () => lastLook(projectId), unknownOnServer);
}

export function isNewSince(date: string | null, publishedAt: string | null) {
  if (!date || !publishedAt) return false;
  return Date.parse(publishedAt) > Date.parse(date);
}
