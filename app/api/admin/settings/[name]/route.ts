import { revalidatePath } from 'next/cache';
import { adminRoute } from '@/lib/server/admin-route';
import { loadSettings, readSettingsName, saveSettings } from '@/lib/server/settings';

export const GET = adminRoute<{ name: string }>(({ db, params }) => loadSettings(db, readSettingsName(params.name)));

export const PUT = adminRoute<{ name: string }>(async ({ db, params, readBody }) => {
  const saved = await saveSettings(db, readSettingsName(params.name), await readBody());
  revalidatePath('/', 'layout');
  return saved;
});
