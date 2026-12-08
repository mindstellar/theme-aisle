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
const went = [];
const fetch = (url, init) => new Promise((resolve) => {
  calls.push({ url: new URL(String(url)), init, resolve: (body, status = 200) => resolve({ ok: status < 400, status, json: () => Promise.resolve(body) }) });
});
const win = { aisleCart: { lines: () => [{ v: 5, q: 1 }], quote: () => Promise.resolve(), coupon: () => '', clear() {} } };
win.window = win;
vm.runInNewContext(code, {
  window: win,
  document: {
    querySelector: (s) => (s === '[data-checkout]' ? form : s === 'meta[name="shopclass-api"]' ? meta : null),
    getElementById: () => null,
    createElement: node,
    addEventListener() {},
  },
  location: { href: 'http://x/checkout', assign: (url) => went.push(String(url)) },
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

// A coupon takes everything off: the payment choices go and Place order needs none. Without it they come back.
const pay = form.querySelector('[data-gateways]');
const note = form.querySelector('[data-free-pay]');
const secure = form.querySelector('[data-secure]');
const reprice = async (data) => {
  (listeners.change || []).forEach((fn) => fn({ target: { name: 'country' } }));
  calls.at(-1).resolve({ data: { ...quote(false).data, ...data } });
  await flush();
};
const pick = (id) => (listeners.change || []).forEach((fn) => fn({ target: { name: 'pay', value: id } }));
const submit = () => {
  (listeners.submit || []).forEach((fn) => fn({ preventDefault() {} }));
  return JSON.parse(calls.at(-1).init.body);
};
const label = btn.querySelector('span');
pick('card');
calls.at(-1).resolve(quote(true));
await flush();
assert.equal(secure.hidden, false, 'a card method shows the note about payment details');
const before = calls.length;
pay.children.length = 0;
await reprice({ needs_payment: false });
assert.equal(pay.children.length, 0, 'no payment method is drawn');
assert.equal(note.textContent, 'No payment needed.', 'the payment step says so');
assert.equal(secure.hidden, true, 'the note about payment details goes');
assert.equal(btn.disabled, false, 'Place order is open');
assert.equal(calls.length, before + 1, 'and one quote is enough');

// The total went up since the quote: the remembered card is not sent, so the site refuses and the page prices again.
assert.equal('gateway' in submit(), false, 'the remembered payment method is not sent');
const placed = calls.length;
calls.at(-1).resolve({ errors: [{ pointer: '/gateway', code: 'required', message: 'Choose a payment method.' }] }, 422);
await flush();
await flush();
assert.equal(calls.length, placed + 1, 'a refusal asks for a new quote');
assert.equal(calls.at(-1).url.pathname, '/api/v1/cart/quote', 'of the same cart');
calls.at(-1).resolve({ data: { ...quote(true).data, needs_payment: true } });
await flush();
assert.equal(form.querySelector('[data-gateway-err]').textContent, 'Choose a payment method.', 'the site\'s words are shown');
assert.equal(form.querySelector('[data-co-top-total]').textContent, '12.00', 'with the new total');
assert.equal(pay.children.length, 2, 'the payment methods come back');
assert.equal(note.textContent, '', 'and the line goes');
assert.equal(btn.disabled, false, 'the buyer can place it again');
assert.equal(submit().gateway, 'card', 'now with the payment method');
calls.at(-1).resolve({ errors: [{ pointer: '/lines', code: 'empty', message: 'No.' }] }, 422);
await flush();
await flush();

pick('offline');
calls.at(-1).resolve(quote(false));
await flush();
await reprice({ needs_payment: false, open_orders: { count: 3, limit: 3 } });
assert.equal(btn.disabled, false, 'the limit on unpaid bank transfers does not block an order that needs no payment');

// A shop with no payment method at all can still take a free order; an older core never says needs_payment.
await reprice({ needs_payment: true, gateways: [] });
assert.equal(btn.disabled, true, 'an order with a price waits for a method');
await reprice({ needs_payment: false, gateways: [] });
assert.equal(btn.disabled, false, 'a free one does not');
assert.equal(win.aisleCanPlace({ quote: { totals: { total: '0.00' } } }), false, 'without needs_payment a method is needed');
assert.equal('gateway' in submit(), false, 'no gateway is sent when none was picked');
const next = { kind: 'redirect', payload: 'http://x/order/7' };
calls.at(-1).resolve({ data: { id: 7 }, next }, 201);
await flush();
await flush();
assert.deepEqual(went, ['http://x/order/7'], 'a placed free order goes to its page');
assert.equal(label.textContent, 'Placing your order…', 'and the button never speaks of payment');
console.log('aisle-checkout-quote ok');
