// A guest's order page: Pay now and Cancel call the guest routes with the link's key, or post the page's form while the API is off; a buyer's still call account/. Use: node tests/aisle-order-guest.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('../js/aisle-orders.js', import.meta.url), 'utf8');

const listeners = {};
const calls = [];
const meta = { getAttribute: () => JSON.stringify({ url: 'http://x/api/v1/', token: 'tok', header: 'X-Page-Token' }) };
const posted = [];
const guestForm = { elements: { action: { value: '' } }, submit() { posted.push(this.elements.action.value); } };
const win = {};
win.window = win;
vm.runInNewContext(code, {
  window: win,
  document: {
    querySelector: (s) => (s === 'meta[name="shopclass-api"]' ? meta : s === 'form[data-guest-post]' ? guestForm : null),
    getElementById: () => null, addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
  },
  location: { href: 'http://x/orders/7?key=abc', assign() {} },
  history: { replaceState() {} },
  fetch: (url, init) => { calls.push({ url, init }); return new Promise(() => {}); },
  URL, setTimeout: () => 0,
});
const plain = (o) => JSON.parse(JSON.stringify(o));

// The routes.
const guest = win.aisleOrderCall({ url: 'http://x/api/v1/', token: 'tok', header: 'X-Page-Token' }, '7', 'pay', 'abc.def');
assert.equal(guest.url, 'http://x/api/v1/guest/orders/7/pay', 'a guest pays through the guest route');
assert.equal(guest.init.body, '{"key":"abc.def"}', 'the key goes in the body');
assert.equal(guest.init.headers['Content-Type'], 'application/json');
const buyer = win.aisleOrderCall({ url: 'http://x/api/v1/', token: 'tok', header: 'X-Page-Token' }, '7', 'cancel', '');
assert.equal(buyer.url, 'http://x/api/v1/account/orders/7/cancel', 'a buyer cancels through the account route');
assert.equal(buyer.init.body, undefined, 'with no body');

// The clicks on a page with a key on the card's wrapper.
const click = (attr, wrapperKey) => {
  const btn = {
    disabled: false, hasAttribute: () => false, querySelector: () => null,
    getAttribute: (k) => (k === attr ? '7' : k === 'data-confirm' ? 'Yes' : null),
    closest: (sel) => (sel === '[data-guest-key]' ? (wrapperKey ? { getAttribute: () => wrapperKey } : null) : sel === `[${attr}]` ? btn : null),
    setAttribute() {}, removeAttribute() {},
  };
  listeners.click.forEach((fn) => fn({ target: btn, preventDefault() {} }));
  return btn;
};
click('data-pay-order', 'abc.def');
assert.equal(calls.at(-1).url, 'http://x/api/v1/guest/orders/7/pay', 'Pay now on a guest page');
assert.equal(JSON.parse(calls.at(-1).init.body).key, 'abc.def');
click('data-pay-order', '');
assert.equal(calls.at(-1).url, 'http://x/api/v1/account/orders/7/pay', 'Pay now on a buyer\'s page');
const cancel = click('data-cancel-order', 'abc.def');
assert.equal(calls.length, 2, 'the first press only asks to confirm');
listeners.click.forEach((fn) => fn({ target: Object.assign(cancel, { hasAttribute: () => true, getAttribute: (k) => (k === 'data-cancel-order' ? '7' : null) }), preventDefault() {} }));
assert.equal(calls.at(-1).url, 'http://x/api/v1/guest/orders/7/cancel', 'the second press cancels through the guest route');
assert.equal(JSON.parse(calls.at(-1).init.body).key, 'abc.def');

// The API answers 403 while it is off: a guest's action goes as the page's form post to core.
assert.equal(win.aisleWebPost(403, 'abc.def', 'guest_pay'), true, 'a guest pay with the API off posts the form');
assert.deepEqual(plain(posted), ['guest_pay'], 'to the guest_pay action of core');
assert.equal(win.aisleWebPost(403, 'abc.def', 'guest_cancel'), true);
assert.deepEqual(plain(posted), ['guest_pay', 'guest_cancel'], 'and cancel to guest_cancel');
assert.equal(win.aisleWebPost(403, '', 'guest_pay'), false, 'a buyer 403 posts nothing');
assert.equal(win.aisleWebPost(404, 'abc.def', 'guest_pay'), false, 'a refused key posts nothing');
assert.equal(posted.length, 2);
assert.deepEqual(plain(Object.keys(win)).includes('aisleOrderCall'), true);
console.log('aisle-order-guest ok');
