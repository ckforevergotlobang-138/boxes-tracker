// Runs at each deploy: proves that storage saves, reads back and refuses an outdated save.
import { del } from '@vercel/blob';
import { read, change } from '../lib/store.js';

if (!process.env.BLOB_STORE_ID && !process.env.BLOB_READ_WRITE_TOKEN) {
  console.log('Storage is not connected to this environment. Skipping the storage check.');
  process.exit(0);
}
const file = `checks/${Date.now()}/records.json`;
try {
  await change(d => { d.orders.first = { n: 1 }; }, file);
  await Promise.all([change(d => { d.orders.a = { n: 2 }; }, file), change(d => { d.orders.b = { n: 3 }; }, file)]);
  const { data } = await read(file);
  if (Object.keys(data.orders).sort().join() !== 'a,b,first') throw new Error('A save was lost: ' + Object.keys(data.orders));
  console.log('Storage check passed: saved, read back, and two saves at once were both kept.');
} finally { await del(file).catch(() => {}); }
