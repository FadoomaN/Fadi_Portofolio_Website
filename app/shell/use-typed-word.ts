import { useEffect, useEffectEvent } from 'react';

const isWriting = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea, select, dialog, [contenteditable]'));

/** Waits for someone who types a word on the page itself, outside every field. */
export function useTypedWord(word: string, onTyped: () => void) {
  const answer = useEffectEvent(onTyped);

  useEffect(() => {
    let typed = '';
    const listen = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat || event.key.length !== 1) return;
      if (isWriting(event.target)) return;
      typed = (typed + event.key.toLowerCase()).slice(-word.length);
      if (typed === word) answer();
    };
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, [word]);
}
