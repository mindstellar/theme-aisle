// A guest's checkout: the script hands the order to core's oscGuestCheckout, hides Place order on its notice, and shows what it refuses. Use: node tests/aisle-checkout-guest.test.mjs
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
    closest: () => null,
  };
}

const form = node();
form.attrs['data-guest'] = '';
form.elements = {};
form.querySelector('[data-address-picker] input[type=radio]:checked').value = '';
const btn = form.querySelector('[data-place]');
const alertBox = form.querySelector('[data-alert]');
const meta = { getAttribute: () => JSON.stringify({ url: 'http://x/api/v1', token: 't', header: 'X-Page-Token' }) };
const calls = [];
const went = [];
const fetch = (url, init) => new Promise((resolve) => {
  calls.push({ url: new URL(String(url)), init, resolve: (body, status = 200) => resolve({ ok: status < 400, status, json: () => Promise.resolve(body) }) });
});
const core = { quoted: [], placed: [], need: false, pending: [] };
core.quote = (f, q) => { core.quoted.push(q); return { blocked: core.need }; };
core.place = (f, payload) => new Promise((resolve) => { core.placed.push(payload); core.pending.push(resolve); });
const win = { aisleCart: { lines: () => [{ v: 5, q: 1 }], quote: () => Promise.resolve(), coupon: () => '', clear() {} }, oscGuestCheckout: core };
win.window = win;
vm.runInNewContext(code, {
  window: win,
  document: {
    querySelector: (s) => (s === '[data-checkout]' ? form : s === 'meta[name="shopclass-api"]' ? meta : null),
    getElementById: () => null, createElement: node, addEventListener() {},
  },
  location: { href: 'http://x/checkout', assign: (url) => went.push(String(url)) },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  URL, URLSearchParams, fetch, FormData, AbortController, setTimeout: () => 0, clearTimeout() {},
});
const flush = () => new Promise((r) => setImmediate(r));
const plain = (o) => JSON.parse(JSON.stringify(o));
const data = { lines: [{ variant: 5, qty: 1, listing: { title: 'Mug' }, amount: '10.00', available: true }], needs_shipping: false, shipping_methods: [], problems: [], gateways: [{ id: 'cod', name: 'Cash on delivery' }, { id: 'offline', name: 'Bank transfer' }], totals: { subtotal: '10.00', total: '10.00' }, checkout_fields: [{ id: 'tax_id', label: 'Tax number' }] };

assert.equal(win.aisleGuestOrder, undefined, 'the guest rules are not in the theme');
assert.equal(win.aisleCaptchaAnswered, undefined);

await flush();
calls[0].resolve({ data });
await flush();
if (calls.length > 1) { calls[1].resolve({ data }); await flush(); }
assert.ok(core.quoted.length > 0, 'core sees every painted quote');
assert.equal(core.quoted.at(-1).totals.total, '10.00', 'with the quote itself');
assert.equal(btn.hidden, false, 'Place order shows while core does not block');
assert.ok(!calls.some((c) => c.url.pathname.endsWith('/account/orders')), 'a guest never asks for the last order\'s answers');

const submit = async () => {
  (listeners.submit || []).forEach((fn) => fn({ preventDefault() {} }));
  await flush();
};

// Place order hands the order to core: no API call, no token.
const apiCalls = calls.length;
await submit();
assert.equal(core.placed.length, 1, 'a guest\'s order goes to oscGuestCheckout.place');
assert.equal(calls.length, apiCalls, 'and not to account/orders');
assert.equal(core.placed[0].gateway, 'cod', 'carrying the picked method');
assert.deepEqual(plain(core.placed[0].lines), [{ variant: 5, qty: 1 }]);

// Core's refusals are shown: its own e-mail error is left alone, the captcha is said.
core.pending.shift()({ errors: [{ pointer: '/email', code: 'invalid', message: 'Enter a valid e-mail address.', shown: true }] });
await flush();
assert.equal(alertBox.textContent, '', 'an error core already shows is not shown twice');
assert.equal(btn.disabled, false, 'the buyer can try again');
await submit();
core.pending.shift()({ errors: [{ pointer: '/captcha', code: 'required', message: 'Complete the security check, then place your order.' }] });
await flush();
assert.equal(alertBox.textContent, 'Complete the security check, then place your order.', 'a missing security check is said');
await submit();
core.pending.shift()({ errors: [{ pointer: '', code: 'failed', message: 'Too many tries. Wait a minute and try again.', status: 429 }], status: 429 });
await flush();
assert.equal(alertBox.textContent, 'Too many tries. Wait a minute and try again.', 'any other refusal shows its words');
assert.equal(btn.disabled, false, 'and the buyer can try again');
await submit();
core.pending.shift()({ errors: [{ pointer: '/gateway', code: 'failed', message: 'Checkout is closed.' }], status: 403 });
await flush();
assert.equal(alertBox.textContent, 'Checkout is closed.', 'a non-422 answer shows core\'s message as it is');
await submit();
core.pending.shift()({ errors: [{ pointer: '/gateway', code: 'too_many_open', message: 'This e-mail already has an unpaid bank transfer order.' }] });
await flush();
assert.equal(alertBox.textContent, 'This e-mail already has an unpaid bank transfer order.', 'a second bank transfer order says why');
assert.equal(went.length, 0, 'no refusal goes anywhere');

// Placed: the cart is cleared and the buyer goes where core says.
await submit();
core.pending.shift()({ go: 'http://x/orders/7?key=abc&placed=1' });
await flush();
assert.deepEqual(plain(went), ['http://x/orders/7?key=abc&placed=1'], 'a placed order goes to its page');

// Core's account notice replaces Place order.
core.need = true;
(listeners.change || []).forEach((fn) => fn({ target: { name: 'pay', value: 'offline' } }));
await flush();
calls.at(-1).resolve({ data: { ...data, needs_account: { message: 'Sign in to buy courses.' } } });
await flush();
assert.equal(btn.hidden, true, 'Place order is hidden while core blocks the cart');
assert.equal(core.quoted.at(-1).needs_account.message, 'Sign in to buy courses.', 'core is told what the quote said');
console.log('aisle-checkout-guest ok');
