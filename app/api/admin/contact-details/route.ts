import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { readContactDetails } from '@/lib/server/contact-details';
import { result } from '@/lib/server/query';

export const PUT = adminRoute(async ({ db, readBody }) => {
  const details = readContactDetails(await readBody());
  const record = result(
    await db
      .from('public_contact_settings')
      .upsert({ id: 1, ...details })
      .select()
      .single(),
  );
  revalidatePath('/contact');
  return { record };
});
