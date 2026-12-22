import { route, json } from '../lib/http.js';
import { passwordMatches, sessionCookie } from '../lib/auth.js';

export const POST = route(async request => {
  const { password } = await request.json();
  if (!passwordMatches(password)) {
    await new Promise(r => setTimeout(r, 1200)); // slows down guessing
    return json({ error: 'Wrong password.' }, 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie() });
}, { open: true, write: true });
