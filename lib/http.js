import { isSetUp, signedIn, sameSite } from './auth.js';
import { Refused } from './orders.js';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', ...headers } });

/** Wraps a route: setup, same-site and sign-in checks first, then the work. */
export const route = (work, { open = false, write = false } = {}) => async request => {
  if (!isSetUp()) return json({ error: 'setup' }, 503);
  if (write && !sameSite(request)) return json({ error: 'Not allowed.' }, 403);
  if (!open && !signedIn(request)) return json({ error: 'signed_out' }, 401);
  try { return await work(request); }
  catch (e) {
    if (e instanceof Refused) return json({ error: e.message }, e.status);
    if (e instanceof SyntaxError) return json({ error: 'Nothing to save.' }, 400);
    console.error('Request failed:', e?.name, e?.message);
    return json({ error: 'Storage did not answer. Try again.' }, 500);
  }
};
