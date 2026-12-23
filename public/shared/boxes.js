// Box types and money rules. Used by both the page and the server, so the sums always agree.
export const T = [
  ['sn', 'Small', 'New'],
  ['bn', 'Big', 'New'],
  ['sr', 'Small', 'Recycled'],
  ['br', 'Big', 'Recycled'],
];
export const PAY = ['PayNow', 'Cash', 'Bank transfer'];
export const DEFAULT_RATES = { new: 4, recycled: 3 };

export const num = v => { v = Number(v); return Number.isFinite(v) && v > 0 ? v : 0; };
export const cents = v => Math.round(v * 100) / 100;
export const rate = (o, k) => num(k[1] === 'n' ? o.rates?.new : o.rates?.recycled);
export const value = (o, q) => cents(T.reduce((a, [k]) => a + num(q?.[k]) * rate(o, k), 0));
export const count = q => T.reduce((a, [k]) => a + num(q?.[k]), 0);

// The mobile number identifies a customer: spaces, dashes and a leading +65 make no difference.
export const phoneKey = p => { const d = String(p ?? '').replace(/\D/g, ''); return d.length === 10 && d.startsWith('65') ? d.slice(2) : d; };

export const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
};

/** The other unfinished delivery that already uses this mobile number, if any. */
export const sameNumber = (list, id, phone) => list.find(o => o.id !== id && phoneKey(o.phone) === phoneKey(phone) && (c => c.nOut > 0 || c.due > 0)(calc(o)));

/** Everything the app shows about one delivery, worked out from its record. */
export function calc(o) {
  const rets = Object.entries(o.returns || {})
    .filter(([, r]) => r && !r.void)
    .map(([id, r]) => ({ id, ...r }))
    .sort((a, b) => String(a.date).localeCompare(b.date) || num(a.at) - num(b.at));
  const back = {}, left = {};
  for (const [k] of T) {
    back[k] = rets.reduce((a, r) => a + num(r.qty?.[k]), 0);
    left[k] = Math.max(0, num(o.sent?.[k]) - back[k]);
  }
  const out = o.closed ? {} : left, nOut = count(out);
  const got = PAY.includes(o.deposit);              // deposit was collected
  const total = value(o, o.sent);                   // deposit for every box sent
  const backValue = value(o, back);                 // deposit for boxes returned
  const rf = o.refund && PAY.includes(o.refund.paidBy) ? o.refund : null;
  const paid = rf ? num(rf.amount) : 0;
  // One refund per customer, payable only when nothing is still out.
  const due = got && !nOut && !rf ? backValue : 0;
  const held = got ? Math.max(0, cents(total - paid - (o.closed ? value(o, left) : 0))) : 0;
  return { rets, back, left, out, nOut, got, total, backValue, rf, paid, due, held, owed: got ? 0 : value(o, out), soon: o.date > today() };
}
