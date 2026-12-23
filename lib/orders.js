// Checks every change on the server. The browser is never trusted.
import { T, PAY, count, cents, calc, phoneKey, sameNumber } from '../public/shared/boxes.js';

export class Refused extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
const text = (v, max) => String(v ?? '').trim().slice(0, max);
const isDate = v => /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const validId = id => typeof id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{5,63}$/.test(id);

function quantities(q) {
  const out = {};
  for (const [k, size, type] of T) {
    const v = Number(q?.[k] ?? 0);
    if (!Number.isInteger(v) || v < 0 || v > 9999) throw new Refused(`Check the number of ${size.toLowerCase()} ${type.toLowerCase()} boxes.`);
    out[k] = v;
  }
  return out;
}

export function cleanRates(r) {
  const one = v => {
    v = Number(v);
    if (!Number.isFinite(v) || v < 0 || v > 10000) throw new Refused('Enter both deposit rates.');
    return cents(v);
  };
  return { new: one(r?.new), recycled: one(r?.recycled) };
}

const FIELDS = {
  name: v => text(v, 120), phone: v => text(v, 40), address: v => text(v, 400), collect: v => text(v, 400), note: v => text(v, 300),
  date: v => text(v, 10), move: v => text(v, 10), deposit: v => text(v, 20), sent: quantities, closed: v => v === true,
};

function check(o) {
  if (!o.name) throw new Refused('Enter the contact person.');
  if (phoneKey(o.phone).length < 8) throw new Refused('Enter a mobile number with at least 8 digits.');
  if (!o.address) throw new Refused('Enter the delivery address.');
  if (!isDate(o.date)) throw new Refused('Choose the date of delivery.');
  if (o.move && !isDate(o.move)) throw new Refused('Check the moving date.');
  if (o.move && o.move < o.date) throw new Refused('The moving date is before the delivery date. Check both dates.');
  if (o.deposit && !PAY.includes(o.deposit)) throw new Refused('Choose how the deposit was collected.');
  if (!count(o.sent)) throw new Refused('Enter at least one box.');
  const c = calc(o);
  for (const [k, size, type] of T) {
    if (c.back[k] > o.sent[k]) throw new Refused(`More ${size.toLowerCase()} ${type.toLowerCase()} boxes returned than sent. Someone may have saved a return just now: close this and check.`, 409);
  }
  if (c.rf && (!c.got || c.nOut)) throw new Refused('The refund is already paid. Mark it as not paid before changing this.', 409);
  return o;
}

/** One mobile number can have only one unfinished delivery. */
export function checkNumber(orders, id, o) {
  const other = sameNumber(Object.entries(orders).map(([id, o]) => ({ ...o, id })), id, o.phone);
  if (other) throw new Refused(`Mobile number ${other.phone} already has a delivery for ${other.name}. Open that one and edit it instead.`, 409);
  return o;
}

export function createOrder(d, rates, now = Date.now()) {
  if (!isObject(d)) throw new Refused('Nothing to save.');
  const o = {};
  for (const k in FIELDS) o[k] = FIELDS[k](d[k]);
  return check({ ...o, closed: false, rates: { ...rates }, returns: {}, refund: null, at: now });
}

export function updateOrder(current, patch, now = Date.now()) {
  if (!isObject(patch)) throw new Refused('Nothing to save.');
  const o = structuredClone(current);
  for (const k in FIELDS) if (has(patch, k)) o[k] = FIELDS[k](patch[k]);
  if (has(patch, 'returns')) {
    if (!isObject(patch.returns)) throw new Refused('Check the return.');
    for (const [id, r] of Object.entries(patch.returns)) {
      if (!validId(id) || !isObject(r)) throw new Refused('Check the return.');
      const old = has(o.returns, id) ? o.returns[id] : null;
      if (old?.void) continue;
      if (r.void === true) { if (old) old.void = true; continue; }
      const qty = quantities(r.qty), date = text(r.date, 10), address = text(r.address, 400);
      if (!count(qty)) throw new Refused('Enter how many boxes came back.');
      if (!isDate(date)) throw new Refused('Choose the date of return.');
      if (date < o.date) throw new Refused('The date of return is before the delivery date.');
      if (!address) throw new Refused('Enter the collection address.');
      if (o.closed) throw new Refused('This delivery is closed. Reopen it first.', 409);
      o.returns[id] = { qty, date, address, at: old?.at ?? now }; // saving the same return again replaces it
    }
  }
  if (has(patch, 'refund')) {
    if (patch.refund === null) o.refund = null;
    else {
      const paidBy = text(patch.refund?.paidBy, 20), paidOn = text(patch.refund?.paidOn, 10);
      if (!PAY.includes(paidBy) || !isDate(paidOn)) throw new Refused('Choose how the refund was paid.');
      const c = calc({ ...o, refund: null });
      if (!c.got) throw new Refused('The deposit is not marked as collected, so there is no refund.');
      if (c.nOut) throw new Refused('Some boxes are still out. Refund one time, after all boxes are back.', 409);
      o.refund = { paidBy, paidOn, amount: c.backValue }; // the server works out the amount
    }
  }
  return check(o);
}
