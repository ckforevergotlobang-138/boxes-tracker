import { route, json } from '../lib/http.js';
import { clearCookie } from '../lib/auth.js';

export const POST = route(async () => json({ ok: true }, 200, { 'Set-Cookie': clearCookie() }), { open: true, write: true });
