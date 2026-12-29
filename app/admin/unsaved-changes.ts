'use client';

import { useEffect, useId } from 'react';

const dirtyEditors = new Set<string>();

export const hasUnsavedChanges = () => dirtyEditors.size > 0;

/** Returns true when it is safe to continue: nothing is unsaved, or the owner chose to discard it. */
export function confirmDiscard(isDirty = hasUnsavedChanges()) {
  return !isDirty || window.confirm('You have unsaved changes. Leave without saving?');
}

/** Registers one editor. A page can hold several, and each is tracked separately. */
export function useUnsavedChanges(isDirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (!isDirty) return;
    dirtyEditors.add(id);
    return () => {
      dirtyEditors.delete(id);
    };
  }, [id, isDirty]);
}

// TypeScript 5 has no types for the browser's Navigation API.
type NavigateEvent = Event & { navigationType: string; destination: { sameDocument: boolean } };

/** Guards closing or reloading the tab, and the browser's Back and Forward buttons. */
export function useNavigationGuard() {
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!hasUnsavedChanges()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    // This runs before the address changes. A popstate listener is too late: the router has already closed the editor.
    const navigate = (event: Event) => {
      const { navigationType, destination } = event as NavigateEvent;
      if (navigationType !== 'traverse' || !destination.sameDocument || !event.cancelable) return;
      if (!confirmDiscard()) event.preventDefault();
    };
    const { navigation } = window as unknown as { navigation?: EventTarget };
    window.addEventListener('beforeunload', beforeUnload);
    navigation?.addEventListener('navigate', navigate);
    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      navigation?.removeEventListener('navigate', navigate);
    };
  }, []);
}
