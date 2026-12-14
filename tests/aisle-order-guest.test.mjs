// The order pages hand core's order-actions script Aisle's words, toast and cancelled pill, and keep Buy again. Use: node tests/aisle-order-guest.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('../js/aisle-orders.js', import.meta.url), 'utf8');

const listeners = {};
const box = { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } };
const toasts = [];
const added = [];
const win = { aisleToast: (t) => toasts.push(t), aisleCart: { add: (v, q) => added.push([v, q]), open() {} } };
win.window = win;
vm.runInNewContext(code, {
  window: win,
  document: {
    getElementById: () => ({ textContent: JSON.stringify({ cancelled: 'Storniert', cancel_ok: 'Bestellung storniert', cancel_no: 'Nicht möglich', pay_no: 'Zahlung fehlgeschlagen', again_ok: 'Hinzugefügt' }) }),
    querySelectorAll: (s) => (s === '[data-orders]' ? [box] : []),
    addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
  },
});
const fire = (type, ev) => (listeners[type] || []).forEach((fn) => fn(ev));

assert.deepEqual(JSON.parse(JSON.stringify(box.attrs)), {
  'data-t-cancelled': 'Storniert', 'data-t-cancel-ok': 'Bestellung storniert', 'data-t-cancel-no': 'Nicht möglich', 'data-t-pay-no': 'Zahlung fehlgeschlagen',
}, 'core reads Aisle\'s words from the orders box');

fire('osc:toast', { detail: { message: 'Order cancelled', type: 'success' } });
assert.deepEqual(toasts, ['Order cancelled'], 'core\'s message shows as Aisle\'s toast');
fire('osc:toast', { detail: {} });
assert.equal(toasts.length, 1, 'an empty message shows nothing');

const pill = { className: '' };
fire('osc:order-cancelled', { target: { querySelector: (s) => (s === '[data-status-pill]' ? pill : null) } });
assert.equal(pill.className, 'status off', 'a cancelled card gets Aisle\'s grey pill');

const again = { getAttribute: () => '[{"v":5,"q":2},{"v":"x","q":1},{"v":6,"q":99}]' };
let stopped = false;
fire('click', { target: { closest: (s) => (s === '[data-buy-again]' ? again : null) }, preventDefault() { stopped = true; } });
assert.deepEqual(added, [[5, 2]], 'Buy again adds whole-number lines only');
assert.equal(stopped, true);
assert.deepEqual(toasts.at(-1), 'Hinzugefügt');
console.log('aisle-order-guest ok');
