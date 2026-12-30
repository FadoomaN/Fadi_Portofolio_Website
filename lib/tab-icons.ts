import { isUploadedFile } from './content';
import type { Logo } from './logo';

const LETTERS = { icon: '/favicon.ico', apple: '/apple-icon.png' };

/** The small picture in the browser tab: the chosen logo from the media library, or the letters FAH. */
export function tabIcons(logo: Logo | null) {
  if (!logo || !isUploadedFile(logo.src)) return LETTERS;
  // Browsers keep the picture for long, so another logo needs another address.
  const version = new URLSearchParams({ logo: logo.src.split('/').at(-1)!, shape: String(logo.followsTheme) });
  const address = `/api/tab-logo?${version}`;
  return { icon: { url: address, type: 'image/png', sizes: '96x96' }, apple: address };
}
