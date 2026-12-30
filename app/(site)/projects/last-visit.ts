import { useSyncExternalStore } from 'react';

/**
 * Remembers in the visitor's own browser when they last looked at a project, to mark what is new. It starts only
 * when the visitor asks for it, and nothing about it is sent to the server.
 */
type Visit = { previous: string | null; latest: string };
type Visits = Record<string, Visit>;

/** The entry exists only while the visitor wants the marks. */
const STORAGE_KEY = 'marked-visits';
/** An earlier version of the site saved visits here without asking. */
const UNASKED_KEY = 'project-visits';
/** Opening an entry and going back is still the same visit. */
const VISIT_LENGTH = 30 * 60 * 1000;

const visitsOfThisPage = new Map<string, string | null>();
const listeners = new Set<() => void>();

function readVisits(): Visits | null {
  try {
    localStorage.removeItem(UNASKED_KEY);
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function saveVisits(visits: Visits) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(visits));
  } catch {
    // Without storage nothing is marked as new, and the page works as usual.
  }
}

/** Counts this look at the project, and returns when the visit before it was. */
function visit(projectId: string) {
  const visits = readVisits();
  if (!visits) return null;
  const known = visitsOfThisPage.get(projectId);
  if (known !== undefined) return known;
  const last = visits[projectId];
  const now = new Date();
  const isSameVisit = last && now.getTime() - Date.parse(last.latest) < VISIT_LENGTH;
  const previous = (isSameVisit ? last.previous : last?.latest) ?? null;
  saveVisits({ ...visits, [projectId]: { previous, latest: now.toISOString() } });
  visitsOfThisPage.set(projectId, previous);
  return previous;
}

/** Starts to remember visits, or forgets all of them. */
export function markNews(isWanted: boolean) {
  visitsOfThisPage.clear();
  if (isWanted) saveVisits({});
  else localStorage.removeItem(STORAGE_KEY);
  listeners.forEach((tell) => tell());
}

function subscribe(tell: () => void) {
  listeners.add(tell);
  return () => {
    listeners.delete(tell);
  };
}

const lastLook = (projectId: string) => readVisits()?.[projectId]?.latest ?? null;
const unknownOnServer = () => null;

export function useMarksNews() {
  return useSyncExternalStore(
    subscribe,
    () => readVisits() !== null,
    () => false,
  );
}

/** When the visitor was at this project before. Null on a first visit. */
export function usePreviousVisit(projectId: string) {
  return useSyncExternalStore(subscribe, () => visit(projectId), unknownOnServer);
}

/** When the visitor last looked at this project, without counting as a look. */
export function useLastLook(projectId: string) {
  return useSyncExternalStore(subscribe, () => lastLook(projectId), unknownOnServer);
}

export function isNewSince(date: string | null, publishedAt: string | null) {
  if (!date || !publishedAt) return false;
  return Date.parse(publishedAt) > Date.parse(date);
}
