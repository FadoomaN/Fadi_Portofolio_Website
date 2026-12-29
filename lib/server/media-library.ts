import { InputError } from '@/lib/input-error';
import { isUuid } from '@/lib/uuid';
import { RouteError, type AdminDatabase } from './admin-route';
import { readImage } from './image-file';
import { readText } from './form-fields';
import { result } from './query';

type Asset = {
  id: string;
  path: string;
  name: string;
  alt: string;
  type: string;
  bytes: number;
  width: number | null;
  height: number | null;
  created_at: string;
};
type Usage = { path: string; state: 'live' | 'draft' | 'history'; kind: string; item_id: string | null; title: string };

const BUCKET = 'media';
const COLUMNS = 'id,path,name,alt,type,bytes,width,height,created_at';
const notFound = () =>
  new RouteError(404, { error: 'This image no longer exists. Refresh the library.', code: 'not_found' });

function present(db: AdminDatabase, { path, created_at, ...asset }: Asset, usage: Usage[]) {
  return {
    ...asset,
    src: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl,
    createdAt: created_at,
    usedIn: usage
      .filter((use) => use.path === path)
      .map(({ state, kind, item_id, title }) => ({ state, kind, id: item_id, title })),
  };
}

const usageOf = async (db: AdminDatabase) => ((await db.rpc('media_usage').then(result)) ?? []) as Usage[];

export async function listMedia(db: AdminDatabase, search: string) {
  const [assets, usage] = await Promise.all([
    db.from('media_assets').select(COLUMNS).order('created_at', { ascending: false }).order('id').then(result),
    usageOf(db),
  ]);
  const query = search.trim().toLowerCase();
  return (assets as Asset[])
    .map((asset) => present(db, asset, usage))
    .filter(({ name, alt, usedIn }) =>
      [name, alt, ...usedIn.map((use) => use.title)].some((text) => text.toLowerCase().includes(query)),
    );
}

export async function addMedia(db: AdminDatabase, userId: string, file: unknown) {
  if (!(file instanceof File)) throw new InputError('Choose an image to upload.', 'file');
  const { data, type, extension, width, height } = await readImage(file);
  const path = `admin/${userId}/${crypto.randomUUID()}.${extension}`;
  const bucket = db.storage.from(BUCKET);
  result(await bucket.upload(path, data, { contentType: type, upsert: false }));
  const { data: asset, error } = await db
    .from('media_assets')
    .insert({ path, name: file.name.slice(0, 200), type, bytes: data.length, width, height })
    .select(COLUMNS)
    .single();
  if (error) {
    await bucket.remove([path]);
    throw new Error(error.message);
  }
  return present(db, asset, []);
}

export async function describeMedia(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const fields = { alt: readText(body, 'alt', 'Description', 300), name: readText(body, 'name', 'Name', 200) };
  if (Object.values(fields).every((value) => value === undefined)) throw new InputError('Nothing to change.');
  const asset = await db.from('media_assets').update(fields).eq('id', id).select(COLUMNS).maybeSingle().then(result);
  if (!asset) throw notFound();
  return present(db, asset, await usageOf(db));
}

/** Deletes a file for good. Earlier versions that show it need the owner's explicit yes. */
export async function deleteMedia(db: AdminDatabase, id: string, body: Record<string, unknown>) {
  if (!isUuid(id)) throw notFound();
  const asset = await db.from('media_assets').select(COLUMNS).eq('id', id).maybeSingle().then(result);
  if (!asset) throw notFound();
  const { usedIn } = present(db, asset, await usageOf(db));
  const needed = usedIn.filter((use) => use.state !== 'history');
  if (needed.length) {
    throw new RouteError(409, {
      error: 'This image is still in use. Remove it there first.',
      code: 'in_use',
      current: needed,
    });
  }
  if (usedIn.length && body.includeHistory !== true) {
    throw new RouteError(409, {
      error: 'Earlier versions still show this image.',
      code: 'in_history',
      current: usedIn,
    });
  }
  // The file goes first: if the second step fails, the image is still listed and can be deleted again.
  result(await db.storage.from(BUCKET).remove([asset.path]));
  result(await db.from('media_assets').delete().eq('id', id));
}
