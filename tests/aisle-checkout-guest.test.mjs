// A guest's checkout: the form post with CSRF and captcha fields, the error mapping, the captcha reset and the redirect. Use: node tests/aisle-checkout-guest.test.mjs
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
form.attrs['data-guest-url'] = 'http://x/index.php?page=billing&action=guest_checkout';
const email = { name: 'email', value: 'Anna@Example.com', focus() {} };
const inputs = [
  { name: 'CSRFName', value: 'CSRF_1' }, { name: 'CSRFToken', value: 'tok' },
  { name: 'cf-turnstile-response', value: 'solved' }, { name: 'phone', value: '123' }, email,
];
form.elements = inputs;
form.elements.email = email;
form.querySelector('[data-address-picker] input[type=radio]:checked').value = '';
const captchaBox = form.querySelector('[data-captcha]');
const btn = form.querySelector('[data-place]');
const meta = { getAttribute: () => JSON.stringify({ url: 'http://x/api/v1', token: 't', header: 'X-Page-Token' }) };
const calls = [];
const went = [];
let resets = 0;
const fetch = (url, init) => new Promise((resolve) => {
  calls.push({ url: new URL(String(url)), init, resolve: (body, status = 200) => resolve({ ok: status < 400, status, json: () => Promise.resolve(body) }) });
});
const win = { aisleCart: { lines: () => [{ v: 5, q: 1 }], quote: () => Promise.resolve(), coupon: () => '', clear() {} }, turnstile: { reset: () => { resets++; } } };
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
const T = { email_bad: 'Enter a valid e-mail address.' };

// The pure rules.
const sent = win.aisleGuestFields({ lines: [{ variant: 5, qty: 1 }], address: { id: '9', save: true, city: 'Berlin' } }, ' Anna@Example.com ', 'rq-1', inputs);
const asObject = Object.fromEntries(sent);
const plain = (o) => JSON.parse(JSON.stringify(o));
assert.deepEqual(plain(sent.map((f) => f[0])), ['email', 'order', 'request_id', 'CSRFName', 'CSRFToken', 'cf-turnstile-response'], 'e-mail, order, request id, then only the CSRF and captcha fields');
assert.equal(asObject.email, 'Anna@Example.com', 'the e-mail is trimmed');
assert.equal(asObject.CSRFToken, 'tok', 'the CSRF token goes with it');
assert.deepEqual(JSON.parse(asObject.order).address, { city: 'Berlin' }, 'a guest sends no saved-address keys');
assert.equal(win.aisleReplyDetail({ errors: [{ code: 'csrf', message: 'Reload the page.' }] }, 'x'), 'Reload the page.', 'a refused CSRF check shows its words');
assert.equal(win.aisleReplyDetail({ detail: 'Wait.' }, 'x'), 'Wait.', 'a 429 shows its detail');
assert.equal(win.aisleReplyDetail(null, 'fallback'), 'fallback', 'no body, the fallback');
assert.equal(win.aisleGuestTarget({ order_url: 'http://x/orders/7?key=abc' }, 'http://x/checkout'), 'http://x/orders/7?key=abc&placed=1', 'the order page with the thank-you flag');
assert.equal(win.aisleGuestTarget({ order_url: 'http://x/orders/7?key=abc', next: { kind: 'html', payload: '<p>' } }, 'http://x/checkout'), 'http://x/orders/7?key=abc&placed=1&pay=1', 'a gateway that draws its own form is opened at once');
assert.equal(win.aisleGuestTarget({ order_url: 'http://evil.test/orders/7?key=abc' }, 'http://x/checkout'), '', 'another site is not followed');
assert.equal(win.aisleGuestTarget({ order_url: 'javascript:alert(1)' }, 'http://x/checkout'), '', 'nor a script address');
assert.equal(win.aisleGuestTarget({ order_url: 'http://x/orders/7', next: { kind: 'redirect', payload: 'https://pay.test/s/1' } }, 'http://x/checkout'), 'https://pay.test/s/1', 'a gateway page comes first');
assert.equal(win.aisleEmailProblem('anna.weber@example', T), T.email_bad, 'no dot after the @');
assert.equal(win.aisleEmailProblem('anna@example.com', T), '', 'a plain address');
assert.equal(win.aisleCaptchaAnswered(inputs), true, 'a solved check');
assert.equal(win.aisleCaptchaAnswered([{ name: 'cf-turnstile-response', value: '' }]), false, 'an empty one');
const spy = { turnstile: { reset() { this.n = (this.n || 0) + 1; } }, grecaptcha: { reset() { this.n = (this.n || 0) + 1; } } };
win.aisleResetCaptcha(spy);
assert.deepEqual(plain([spy.turnstile.n, spy.grecaptcha.n]), [1, 1], 'both widgets are reset');
win.aisleResetCaptcha({});

// The page: quote, then Place order posts a form.
await flush();
calls[0].resolve({ data: { lines: [{ variant: 5, qty: 1, listing: { title: 'Mug' }, amount: '10.00', available: true }], needs_shipping: false, shipping_methods: [], problems: [], gateways: [{ id: 'cod', name: 'Cash on delivery' }, { id: 'offline', name: 'Bank transfer' }], totals: { subtotal: '10.00', total: '10.00' } } });
await flush();
if (calls.length > 1) { calls[1].resolve({ data: { lines: [{ variant: 5, qty: 1, listing: { title: 'Mug' }, amount: '10.00', available: true }], needs_shipping: false, shipping_methods: [], problems: [], gateways: [{ id: 'cod', name: 'Cash on delivery' }, { id: 'offline', name: 'Bank transfer' }], totals: { subtotal: '10.00', total: '10.00' } } }); await flush(); }
const submit = async () => {
  (listeners.submit || []).forEach((fn) => fn({ preventDefault() {} }));
  await flush();
  return calls.at(-1);
};
const alertBox = form.querySelector('[data-alert]');

let call = await submit();
assert.equal(call.url.href, form.attrs['data-guest-url'], 'a guest posts to core\'s guest checkout, not to account/orders');
assert.equal(call.init.method, 'POST');
assert.equal(call.init.body.get('CSRFName'), 'CSRF_1', 'the CSRF fields of the form go with the post');
assert.equal(call.init.body.get('CSRFToken'), 'tok');
assert.equal(call.init.body.get('cf-turnstile-response'), 'solved', 'so does the captcha answer');
assert.equal(call.init.body.get('email'), 'Anna@Example.com');
assert.equal(call.init.headers['X-Page-Token'], undefined, 'no API token on the guest post');
assert.equal(JSON.parse(call.init.body.get('order')).gateway, 'cod', 'the order carries the picked method');

// 403: the CSRF check failed. The words are shown and the captcha is reset.
call.resolve({ errors: [{ pointer: '', code: 'csrf', message: 'Your session ended. Reload the page.' }] }, 403);
await flush();
assert.equal(alertBox.textContent, 'Your session ended. Reload the page.', 'a 403 is shown as an error');
assert.equal(resets, 1, 'a refusal resets the security check');
assert.equal(went.length, 0, 'and goes nowhere');

// 422 on the e-mail and on the captcha.
call = await submit();
call.resolve({ errors: [{ pointer: '/contact/email', code: 'invalid', message: 'Enter a valid e-mail address' }] }, 422);
await flush();
assert.equal(form.querySelector('[data-field="email"]').querySelector('.err').textContent, 'Enter a valid e-mail address', 'the e-mail field shows its error');
assert.equal(resets, 2, 'reset again');
call = await submit();
call.resolve({ errors: [{ pointer: '/captcha', code: 'required', message: 'Please complete the security check.' }] }, 422);
await flush();
assert.equal(alertBox.textContent, 'Please complete the security check.', 'a failed check says so');
assert.equal(resets, 3);

// A second unpaid bank transfer order for this e-mail.
call = await submit();
call.resolve({ errors: [{ pointer: '/gateway', code: 'too_many_open', message: 'This e-mail already has an unpaid bank transfer order (#1038). Pay for it or cancel it first.' }] }, 422);
await flush();
assert.equal(form.querySelector('[data-open-orders]').textContent, 'This e-mail already has an unpaid bank transfer order (#1038). Pay for it or cancel it first.', 'the line shows above the form');

// A solved check is needed before anything is sent.
inputs[2].value = '';
const before = calls.length;
(listeners.submit || []).forEach((fn) => fn({ preventDefault() {} }));
await flush();
assert.ok(!calls.slice(before).some((c) => c.url.href === form.attrs['data-guest-url']), 'no post without a captcha answer');
inputs[2].value = 'solved';

// 201: the order page with its key.
call = await submit();
call.resolve({ order: { id: 7, number: '#1042' }, order_url: 'http://x/orders/7?key=abc', next: { kind: 'none', payload: null } }, 201);
await flush();
assert.deepEqual(plain(went), ['http://x/orders/7?key=abc&placed=1'], 'a placed order goes to its page');
console.log('aisle-checkout-guest ok');
