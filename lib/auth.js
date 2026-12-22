// One shared staff password, kept in the APP_PASSWORD setting on Vercel.
import { createHmac, scryptSync, timingSafeEqual } from 'node:crypto';

const COOKIE = '__Host-boxes', DAYS = 14, MIN = 12;
const derive = p => scryptSync(p, 'boxes-tracker-session-v1', 32);
let cached = null;

/** The signing key, or null when no usable password is set: the app then stays locked. */
function key() {
  const p = process.env.APP_PASSWORD || '';
  if (p.length < MIN) return null;
  if (cached?.p !== p) cached = { p, k: derive(p) };
  return cached.k;
}
const same = (a, b) => a.length === b.length && timingSafeEqual(a, b);
const sign = (k, exp) => createHmac('sha256', k).update('session.' + exp).digest('base64url');
export const isSetUp = () => key() !== null;

export function passwordMatches(input) {
  const k = key();
  return !!k && typeof input === 'string' && input.length <= 200 && same(derive(input), k);
}
export function sessionCookie() {
  const exp = Date.now() + DAYS * 864e5;
  return `${COOKIE}=${exp}.${sign(key(), exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${DAYS * 86400}`;
}
export const clearCookie = () => `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;

export function signedIn(request) {
  const k = key();
  const raw = (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  if (!k || !raw) return false;
  const [exp, sig] = raw.slice(COOKIE.length + 1).split('.');
  return Number(exp) > Date.now() && !!sig && same(Buffer.from(sig), Buffer.from(sign(k, exp)));
}
export function sameSite(request) {
  try { return new URL(request.headers.get('origin')).host === (request.headers.get('x-forwarded-host') || request.headers.get('host')); }
  catch { return false; }
}
