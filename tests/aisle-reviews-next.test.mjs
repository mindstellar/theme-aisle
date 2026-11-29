// Checks the Show more link test in js/aisle-reviews.js for both URL styles. Use: node tests/aisle-reviews-next.test.mjs
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const code = readFileSync(new URL('../js/aisle-reviews.js', import.meta.url), 'utf8');
const win = {};
win.window = win;
vm.runInNewContext(code, { window: win, document: { querySelector: () => null }, location: { href: 'http://shop.test/item/7' }, URL });
const same = win.aisleReviewsSameApi;
const pretty = { url: 'http://shop.test/api/v1' };
const plain = { url: 'http://shop.test/index.php?page=api&path=v1' };

assert.equal(same(pretty, 'http://shop.test/api/v1/listings/7/comments?cursor=abc'), true, 'a friendly next link passes');
assert.equal(same(pretty, 'http://evil.test/api/v1/listings/7/comments'), false, 'another site is refused');
assert.equal(same(pretty, 'http://shop.test/apix/v1/listings/7/comments'), false, 'another path is refused');
assert.equal(same(plain, 'http://shop.test/index.php?page=api&path=v1/listings/7/comments&cursor=abc'), true, 'a next link with friendly URLs off passes');
assert.equal(same(plain, 'http://shop.test/index.php?path=v1/listings/7/comments&page=2&page=api'), true, 'a page number before page=api passes');
assert.equal(same(plain, 'http://shop.test/index.php?page=api&path=v1/listings/7/comments&page=search'), false, 'a link PHP routes elsewhere is refused');
assert.equal(same(plain, 'http://evil.test/index.php?page=api&path=v1/listings/7/comments'), false, 'another site is refused with friendly URLs off');
assert.equal(same(plain, 'http://shop.test/other.php?page=api&path=v1/listings/7/comments'), false, 'another script is refused');
assert.equal(same(plain, 'http://shop.test/index.php?page=api&path=v2/listings'), false, 'another API version is refused');
console.log('aisle-reviews-next ok');
