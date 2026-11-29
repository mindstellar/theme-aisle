// Runs js/aisle-cart.js against a stub DOM and fetch: a late quote cannot drop a new line, and another account's cart is not kept. Use: node tests/aisle-cart-quote.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('../js/aisle-cart.js', import.meta.url), 'utf8');

function boot({ user = '', store = {} } = {}) {
  const timers = [];
  const calls = [];
  const node = () => ({ className: '', textContent: '', children: [], classList: { add() {}, remove() {}, contains: () => false }, setAttribute() {}, appendChild(c) { this.children.push(c); return c; } });
  const metas = {
    'meta[name="shopclass-api"]': { getAttribute: () => JSON.stringify({ url: 'http://x/api/v1', token: 't', header: 'X-Page-Token' }) },
    'meta[name="aisle-user"]': { getAttribute: () => user },
  };
  const doc = {
    readyState: 'complete',
    querySelector: (s) => metas[s] || null,
    querySelectorAll: () => [],
    getElementById: () => null,
    createElement: node,
    addEventListener() {},
    dispatchEvent() { return true; },
  };
  const win = { addEventListener() {}, CustomEvent: class {} };
  win.window = win;
  const fetch = (url, opts = {}) => new Promise((resolve, reject) => {
    const call = { url: String(url), resolve: (body) => resolve({ ok: true, status: 200, headers: { get: () => '' }, json: () => Promise.resolve(body) }) };
    calls.push(call);
    if (opts.signal) opts.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
  });
  vm.runInNewContext(code, {
    window: win,
    document: doc,
    location: { hash: '', href: 'http://x/', pathname: '/', search: '' },
    CustomEvent: win.CustomEvent,
    URL,
    fetch,
    setTimeout: (fn) => timers.push(fn),
    clearTimeout() {},
    AbortController,
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  });
  const run = () => { const list = timers.splice(0); list.forEach((fn) => fn()); };
  return { cart: win.aisleCart, calls, run, store };
}

const flush = () => new Promise((r) => setImmediate(r));
const quotes = (calls) => calls.filter((c) => c.url.includes('cart/quote'));

{
  const { cart, calls, run } = boot();
  cart.add(5, 1, { open: false });
  cart.quote();
  run();
  const first = quotes(calls)[0];
  assert.ok(first && first.url.includes('lines=5%3A1'), 'the first quote asks for the one line');
  cart.add(6, 1, { open: false });
  cart.quote();
  first.resolve({ data: { lines: [{ variant: 5 }] } });
  await flush();
  assert.deepEqual(Array.from(cart.lines(), (l) => l.v).sort(), [5, 6], 'a reply for the old lines leaves the new line in the cart');
  run();
  const second = quotes(calls)[1];
  assert.ok(second && second.url.includes('6%3A1'), 'the next quote asks for both lines');
  second.resolve({ data: { lines: [{ variant: 6 }] } });
  await flush();
  assert.deepEqual(Array.from(cart.lines(), (l) => l.v), [6], 'a line the quote no longer knows still leaves');
}

{
  const store = { 'aisle-cart': JSON.stringify([{ v: 9, q: 2 }]), 'aisle-cart-user': '3' };
  const { cart } = boot({ user: '7', store });
  assert.deepEqual(Array.from(cart.lines()), [], 'another account signing in does not keep the last account\'s cart');
}

{
  const store = { 'aisle-cart': JSON.stringify([{ v: 9, q: 2 }]), 'aisle-cart-user': '' };
  const { cart } = boot({ user: '7', store });
  assert.deepEqual(Array.from(cart.lines(), (l) => l.v), [9], 'a guest cart carries over on sign in');
}

{
  const store = { 'aisle-cart': JSON.stringify([{ v: 9, q: 2 }]), 'aisle-cart-user': '7' };
  const { cart } = boot({ user: '', store });
  assert.deepEqual(Array.from(cart.lines()), [], 'signing out clears the cart');
}
console.log('aisle-cart-quote ok');
