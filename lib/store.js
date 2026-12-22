// All records live in one private file in Vercel Blob. Each save checks that nobody
// else saved in between; if they did, it reads again and re-applies the change.
import { get, put, BlobPreconditionFailedError } from '@vercel/blob';
import { DEFAULT_RATES } from '../public/shared/boxes.js';
import { Refused } from './orders.js';

const ENV = process.env.VERCEL_ENV || 'development'; // preview sites never touch live records
const FILE = `${ENV}/records.json`;
const OPTIONS = { access: 'private', contentType: 'application/json', cacheControlMaxAge: 60 };
const empty = () => ({ rev: 0, day: '', rates: { ...DEFAULT_RATES }, orders: {} });

export async function read(file = FILE) {
  const r = await get(file, { access: 'private', useCache: false });
  if (!r) return { data: empty(), etag: null };
  if (r.statusCode !== 200) throw new Error('Unexpected storage answer ' + r.statusCode);
  return { data: JSON.parse(await new Response(r.stream).text()), etag: r.blob.etag };
}

export async function change(apply, file = FILE) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { data, etag } = await read(file);
    const before = JSON.stringify(data), day = new Date().toISOString().slice(0, 10);
    apply(data);
    if (JSON.stringify(data) === before) return data;
    // Keep a copy of yesterday's records before the first change of each day.
    if (etag && data.day !== day) await put(file.replace(/records\.json$/, `backups/${day}.json`), before, { ...OPTIONS, allowOverwrite: true });
    data.rev++; data.day = day;
    try {
      await put(file, JSON.stringify(data), etag ? { ...OPTIONS, allowOverwrite: true, ifMatch: etag } : { ...OPTIONS, allowOverwrite: false });
      return data;
    } catch (e) {
      const clash = e instanceof BlobPreconditionFailedError || (!etag && (await read(file)).etag);
      if (!clash) throw e;
      await new Promise(r => setTimeout(r, 60 + Math.random() * 200 * (attempt + 1)));
    }
  }
  throw new Refused('Several people are saving at the same time. Try again.', 409);
}
export const visible = ({ rev, rates, orders }) => ({ rev, rates, orders });
