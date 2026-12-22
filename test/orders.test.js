import test from 'node:test';
import assert from 'node:assert/strict';
import { createOrder, updateOrder } from '../lib/orders.js';
import { calc } from '../public/shared/boxes.js';

const rates = { new: 4, recycled: 3 };
const base = { name: 'Test', phone: '9000 0000', address: 'Test address', date: '2026-01-05', deposit: 'PayNow', sent: { sr: 20, br: 10, bn: 5 } };
const ret = (o, id, qty, extra = {}) => updateOrder(o, { returns: { [id]: { qty, date: '2026-01-20' } }, ...extra });
const cash = { paidBy: 'Cash', paidOn: '2026-01-30' };

test('several returns, one refund at the end', () => {
  let o = createOrder(base, rates);
  assert.equal(calc(o).total, 110);
  o = ret(o, 'return1', { sr: 5, br: 5 });
  assert.equal(calc(o).due, 0);
  assert.throws(() => updateOrder(o, { refund: cash }), /still out/);
  o = ret(o, 'return2', { sr: 15, br: 5, bn: 5 });
  assert.equal(calc(o).due, 110);
  o = updateOrder(o, { refund: { ...cash, amount: 9999 } });
  assert.equal(o.refund.amount, 110);
  assert.equal(calc(o).held, 0);
  assert.throws(() => updateOrder(o, { returns: { return1: { void: true } } }), /already paid/);
  assert.throws(() => updateOrder(o, { deposit: '' }), /already paid/);
});
test('customer keeps some boxes', () => {
  let o = ret(createOrder(base, rates), 'return1', { bn: 5 });
  o = updateOrder(o, { closed: true });
  assert.equal(calc(o).due, 20);
  assert.equal(calc(o).held, 20);
});
test('no refund without a collected deposit', () => {
  const o = ret(createOrder({ ...base, deposit: '' }, rates), 'return1', base.sent);
  assert.equal(calc(o).due, 0);
  assert.throws(() => updateOrder(o, { refund: cash }), /no refund/);
  assert.equal(updateOrder(o, { deposit: 'Cash', refund: cash }).refund.amount, 110);
});
test('refuses bad input', () => {
  const o = createOrder(base, rates);
  assert.throws(() => ret(o, 'return1', { sr: 21 }), /returned than sent/);
  assert.throws(() => ret(o, 'return1', { sr: 1.5 }), /Check the number/);
  assert.throws(() => createOrder({ ...base, move: '2026-01-01' }, rates), /moving date/);
  assert.throws(() => createOrder({ ...base, date: '2026-02-31' }, rates), /date of delivery/);
  assert.throws(() => updateOrder(o, { returns: { return1: { qty: { sr: 1 }, date: '2026-01-01' } } }), /before the delivery/);
});
test('saving the same return twice counts it once', () => {
  const o = ret(createOrder(base, rates), 'return1', { sr: 5 });
  assert.equal(calc(ret(o, 'return1', { sr: 5 })).back.sr, 5);
});
test('changing rates never changes an existing delivery', () => {
  const o = createOrder(base, rates);
  assert.deepEqual(updateOrder(o, { rates: { new: 1, recycled: 1 } }).rates, rates);
});
