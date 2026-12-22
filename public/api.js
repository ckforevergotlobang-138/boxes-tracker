// Talks to the server. Every answer carries the full, current records.
export const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => (b % 36).toString(36)).join('') + Date.now().toString(36);
let rev = -1;

async function call(path, body) {
  const r = await fetch(path, body === undefined ? { cache: 'no-store' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await r.json().catch(() => ({}));
  if (r.ok) return answer;
  if (answer.error === 'setup' || answer.error === 'signed_out') { api.signedIn = false; api.onSignedOut(answer.error); }
  throw Object.assign(new Error(answer.error || 'The server did not answer.'), { status: r.status });
}
async function records(body) {
  const s = await call('/api/records', body);
  api.signedIn = true;
  if (s.rev >= rev) { rev = s.rev; api.onRecords(s); } // an older answer that arrives late is ignored
}
export const api = {
  signedIn: false, onRecords() {}, onSignedOut() {},
  login: password => call('/api/login', { password }),
  logout: () => call('/api/logout', {}),
  load: () => records(),
  create: (id, data) => records({ action: 'create', id, data }),
  update: (id, data) => records({ action: 'update', id, data }),
  remove: id => records({ action: 'delete', id }),
  rates: data => records({ action: 'rates', data }),
};
