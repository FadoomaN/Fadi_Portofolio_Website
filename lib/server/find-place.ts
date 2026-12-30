import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { isIP } from 'node:net';
import path from 'node:path';
import { createGunzip } from 'node:zlib';
import { Reader, type CityResponse } from 'mmdb-lib';

/** The free list "IP to City Lite" of DB-IP. It is on this server, so no address is sent to anyone. */
const FILE = path.join(process.cwd(), 'node_modules/dbip-city-lite/dbip-city-lite.mmdb.gz');

/** A gzip file ends with the size of what it holds, as four bytes. */
async function sizeWhenUnpacked() {
  const file = await open(FILE);
  try {
    const { size } = await file.stat();
    const { buffer } = await file.read(Buffer.alloc(4), 0, 4, size - 4);
    return buffer.readUInt32LE();
  } finally {
    await file.close();
  }
}

/** Fills one buffer of the right size, because the list takes 125 MB and must not be in memory twice. */
async function readList() {
  const list = Buffer.allocUnsafe(await sizeWhenUnpacked());
  let filled = 0;
  for await (const part of createReadStream(FILE).pipe(createGunzip())) filled += part.copy(list, filled);
  return list;
}

/** The city and country of an address, or null when they are not known. The city is often only the nearest large one. */
export async function findPlace(address: string | null) {
  if (!address || !isIP(address)) return null;
  // Read again each time, because sign-ins are rare and the list is too large to keep.
  const found = new Reader<CityResponse>(await readList()).get(address);
  const city = found?.city?.names.en;
  const country = found?.country?.names.en;
  return [city, country].filter(Boolean).join(', ') || null;
}
