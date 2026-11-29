// Runs js/aisle-checkout.js against a stub DOM and fetch: the auto-picked payment method is priced before Place order opens. Use: node tests/aisle-checkout-quote.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('../js/aisle-checkout.js', import.meta.url), 'utf8');

const listeners = {};
function node() {
  const kids = {};
  return {
    hidden: false, textContent: '', disabled: false, title: '', value: '', attrs: {}, children: [],
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    querySelector(s) { return kids[s] || (kids[s] = node()); },
    querySelectorAll: () => [],
    appendChild(c) { this.children.push(c); return c; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    removeAttribute(k) { delete this.attrs[k]; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }, focus() {}, scrollIntoView() {},
  };
}

const form = node();
form.elements = {};
form.querySelector('[data-address-picker] input[type=radio]:checked').value = '';
const btn = form.querySelector('[data-place]');
btn.disabled = true;
const meta = { getAttribute: () => JSON.stringify({ url: 'http://x/api/v1', token: 't', header: 'X-Page-Token' }) };
const calls = [];
const fetch = (url) => new Promise((resolve) => {
  calls.push({ url: new URL(String(url)), resolve: (body) => resolve({ ok: true, status: 200, json: () => Promise.resolve(body) }) });
});
const win = { aisleCart: { lines: () => [{ v: 5, q: 1 }], quote: () => Promise.resolve(), coupon: () => '' } };
win.window = win;
vm.runInNewContext(code, {
  window: win,
  document: {
    querySelector: (s) => (s === '[data-checkout]' ? form : s === 'meta[name="shopclass-api"]' ? meta : null),
    getElementById: () => null,
    createElement: node,
    addEventListener() {},
  },
  location: { href: 'http://x/checkout' },
  URL, fetch, AbortController,
  setTimeout: () => 0, clearTimeout() {},
});

const flush = () => new Promise((r) => setImmediate(r));
const quote = (fee) => ({
  data: {
    lines: [{ variant: 5, qty: 1, listing: { title: 'Course' }, amount: '10.00', available: true }],
    needs_shipping: false, shipping_methods: [], problems: [],
    gateways: [{ id: 'card', name: 'Card', fee: { amount: '2.00' } }, { id: 'offline', name: 'Bank transfer' }],
    totals: { subtotal: '10.00', total: fee ? '12.00' : '10.00' },
  },
});

await flush();
assert.equal(calls.length, 1, 'the page asks for a quote');
assert.equal(calls[0].url.searchParams.get('gateway'), null, 'the first quote has no payment method yet');
calls[0].resolve(quote(false));
await flush();
assert.equal(calls.length, 2, 'the auto-picked payment method is quoted again');
assert.equal(calls[1].url.searchParams.get('gateway'), 'card', 'the second quote carries the picked method');
assert.equal(btn.disabled, true, 'Place order waits for the quote with the fee');
calls[1].resolve(quote(true));
await flush();
assert.equal(calls.length, 2, 'a quote that matches the choices is not asked again');
assert.equal(btn.disabled, false, 'Place order opens once the quote matches');
(listeners.change || []).forEach((fn) => fn({ target: { name: 'pay', value: 'offline' } }));
assert.equal(calls.length, 3, 'a new payment method is quoted');
assert.equal(btn.disabled, true, 'Place order waits while the new method is priced');
calls[2].resolve(quote(false));
await flush();
assert.equal(btn.disabled, false, 'Place order opens for the new method');
console.log('aisle-checkout-quote ok');
