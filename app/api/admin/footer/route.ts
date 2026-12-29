import { revalidatePath } from 'next/cache';
import { normalizeFooterLinks } from '@/lib/footer';
import { InputError } from '@/lib/input-error';
import { adminRoute } from '@/lib/server/admin-route';
import { result } from '@/lib/server/query';

const MAX_LINKS = 30;

function readLinks(value: unknown) {
  if (!Array.isArray(value) || value.length > MAX_LINKS)
    throw new InputError(`Add up to ${MAX_LINKS} footer links.`, 'links');
  // Links that are incomplete or unsafe are left out here, so a shorter list means that one was refused.
  const links = normalizeFooterLinks(value);
  const ids = new Set(links.map(({ id }) => id));
  if (links.length < value.length || ids.size < links.length) {
    throw new InputError('Each footer link needs a unique label and HTTPS URL.', 'links');
  }
  return links;
}

export const POST = adminRoute(async ({ db, readBody }) => {
  const links = readLinks((await readBody()).links);
  const settings = result(
    await db.from('site_footer_settings').update({ links }).eq('id', 1).select('id, links, updated_at').single(),
  );
  revalidatePath('/', 'layout');
  return { ok: true, settings };
});
