import { route, json } from '../lib/http.js';
import { read, change, visible } from '../lib/store.js';
import { createOrder, updateOrder, cleanRates, validId, Refused } from '../lib/orders.js';

export const GET = route(async () => json(visible((await read()).data)));

export const POST = route(async request => {
  const { action, id, data } = await request.json();
  if (action !== 'rates' && !validId(id)) throw new Refused('Record not found.', 404);
  const saved = await change(all => {
    const current = Object.hasOwn(all.orders, id ?? '') ? all.orders[id] : null;
    if (action === 'rates') all.rates = cleanRates(data);
    else if (action === 'create') { if (!current) all.orders[id] = createOrder(data, all.rates); } // a repeated save changes nothing
    else if (action === 'delete') delete all.orders[id];
    else if (action === 'update') {
      if (!current) throw new Refused('This record was deleted by someone else.', 404);
      all.orders[id] = updateOrder(current, data);
    } else throw new Refused('Unknown action.');
  });
  return json(visible(saved));
}, { write: true });
