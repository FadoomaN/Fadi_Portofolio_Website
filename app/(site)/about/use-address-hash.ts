import { useSyncExternalStore } from 'react';

const watch = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};
const readHash = () => window.location.hash.slice(1);
const hashOnServer = () => '';

/** What stands after # in the address, and a way to change it without moving the page. */
export default function useAddressHash() {
  const hash = useSyncExternalStore(watch, readHash, hashOnServer);

  const changeHash = (next: string) => {
    window.history.replaceState(window.history.state, '', `#${next}`);
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  };

  return [hash, changeHash] as const;
}
