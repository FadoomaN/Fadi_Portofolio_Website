import { isUploadedFile } from '@/lib/content';
import { tabLogo } from '@/lib/server/tab-logo';
import { loadSiteDetails } from '@/lib/site-settings';

const showLetters = () => new Response(null, { status: 302, headers: { Location: '/favicon.ico' } });

/** The chosen logo as a small square picture. Which logo it is comes from the settings, never from the address. */
export async function GET() {
  const logo = (await loadSiteDetails())?.logo;
  if (!logo || !isUploadedFile(logo.src)) return showLetters();
  try {
    const picture = await tabLogo(logo);
    return new Response(new Uint8Array(picture), {
      headers: { 'Content-Type': 'image/png', 'Cache-Control': 'public, max-age=86400' },
    });
  } catch (reason) {
    console.error('The logo for the browser tab could not be drawn', reason);
    return showLetters();
  }
}
