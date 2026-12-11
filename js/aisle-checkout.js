/*
 * Aisle checkout. The summary, delivery and payment choices are painted from GET cart/quote; the
 * browser sends variant ids, quantities, the address and method ids, never a price. A signed-in
 * buyer places with POST account/orders and an Idempotency-Key, so a double click or a retry makes
 * one order. A guest posts a form to core's guest checkout with the form's CSRF and captcha fields.
 */
(function () {
  'use strict';

  /* The line about unpaid bank transfer orders. Blocking once the buyer holds as many as allowed. */
  function openOrdersNotice(open, T) {
    var count = open ? Number(open.count) : 0;
    var limit = open ? Number(open.limit) : 0;
    if (!(count >= 1) || !(limit > 0)) return { text: '', blocking: false };
    var tpl = count === 1 ? T.open_one : T.open_many;
    return { text: String(tpl).replace('%1$d', count).replace('%2$d', limit), blocking: count >= limit };
  }
  window.aisleOpenOrdersNotice = openOrdersNotice;

  /* Core's address script marks each field required or disabled and flags a bad postcode; this reads that. */
  function addressFieldProblem(f, T) {
    if (f.disabled) return '';
    if (f.required && !f.value) return T.required;
    return f.validationMessage || '';
  }
  window.aisleAddressFieldProblem = addressFieldProblem;

  /* A postcode goes to the quote once it looks whole: core's country pattern when its script runs, else a loose shape. */
  function postcodeSendable(pc, coreChecks, validationMessage) {
    if (!pc) return false;
    return coreChecks ? !validationMessage : /^[A-Za-z0-9 -]{3,10}$/.test(pc);
  }
  window.aislePostcodeSendable = postcodeSendable;

  /* The limit is on unpaid bank transfer orders only, so other gateways get no line. */
  function openOrdersFor(quote, gateway, T) {
    return quote && gateway === 'offline' && !needsNoPayment(quote) ? openOrdersNotice(quote.open_orders, T) : { text: '', blocking: false };
  }
  window.aisleOpenOrdersFor = openOrdersFor;

  /* An order cannot go through without a clean quote for the chosen delivery and payment, or while the open-orders limit blocks it. */
  function placeBlocked(s) {
    return !s.quote || !!s.stale || !!s.problems || !!s.openBlock;
  }
  window.aislePlaceBlocked = placeBlocked;

  /* A quote with a total of 0 asks for no payment method. An older core does not say, so one is needed. */
  function needsNoPayment(quote) { return !!quote && quote.needs_payment === false; }

  /* The Place order button also waits for a gateway, unless none is needed, and for a request in flight. */
  function canPlace(s) {
    return !s.busy && (!!s.gateway || needsNoPayment(s.quote)) && !placeBlocked(s);
  }
  window.aisleCanPlace = canPlace;

  /* The values to send for the extra fields the shop asks for: asked ids only, trimmed, blanks left out. */
  function fieldsBody(defs, vals) {
    var out = {};
    (defs || []).forEach(function (d) {
      var v = vals && typeof vals[d.id] === 'string' ? vals[d.id].trim() : '';
      if (v) out[d.id] = v;
    });
    return out;
  }
  window.aisleFieldsBody = fieldsBody;

  function fieldProblem(def, value, T) {
    return def.required && !String(value || '').trim() ? T.required : '';
  }
  window.aisleFieldProblem = fieldProblem;

  /* Earlier answers from the buyer's last order, for the fields asked now. */
  function fieldsPrefill(defs, order) {
    var out = {};
    var old = order && Array.isArray(order.fields) ? order.fields : [];
    (defs || []).forEach(function (d) {
      old.forEach(function (f) {
        if (f && f.id === d.id && typeof f.value === 'string' && f.value) out[d.id] = f.value;
      });
    });
    return out;
  }
  window.aisleFieldsPrefill = fieldsPrefill;

  /* The guest's order: the signed-in body without the saved-address keys, which a guest has none of. */
  function guestOrder(payload) {
    var out = JSON.parse(JSON.stringify(payload || {}));
    if (out.address) { delete out.address.id; delete out.address.save; }
    return out;
  }
  window.aisleGuestOrder = guestOrder;

  /* The form fields a guest post carries: e-mail, the order as JSON and the request id, then the CSRF and captcha fields the page holds. */
  var GUEST_KEEP = ['CSRFName', 'CSRFToken', 'cf-turnstile-response', 'g-recaptcha-response'];
  function guestFields(payload, email, requestId, inputs) {
    var out = [['email', String(email || '').trim()], ['order', JSON.stringify(guestOrder(payload))], ['request_id', String(requestId || '')]];
    (inputs || []).forEach(function (i) {
      if (i && GUEST_KEEP.indexOf(i.name) > -1 && typeof i.value === 'string') out.push([i.name, i.value]);
    });
    return out;
  }
  window.aisleGuestFields = guestFields;

  /* Whether the security check holds an answer. */
  function captchaAnswered(inputs) {
    return (inputs || []).some(function (i) {
      return i && (i.name === 'cf-turnstile-response' || i.name === 'g-recaptcha-response') && typeof i.value === 'string' && i.value !== '';
    });
  }
  window.aisleCaptchaAnswered = captchaAnswered;

  /* A web answer that is not a 422 may carry its words in errors[] (a refused CSRF check) instead of detail. */
  function replyDetail(json, fallback) {
    var j = json || {};
    if (typeof j.detail === 'string' && j.detail) return j.detail;
    var e = Array.isArray(j.errors) ? j.errors[0] : null;
    return e && typeof e.message === 'string' && e.message ? e.message : fallback;
  }
  window.aisleReplyDetail = replyDetail;

  /* Where a guest goes once placed: the gateway's page, else the order page (core's order_url, our own origin only). */
  function guestTarget(json, origin) {
    var d = json || {};
    var next = d.next || null;
    if (next && next.kind === 'redirect' && typeof next.payload === 'string' && /^https?:\/\//i.test(next.payload)) return next.payload;
    try {
      var u = new URL(String(d.order_url || ''), origin);
      if (u.origin !== new URL(origin).origin || (u.protocol !== 'http:' && u.protocol !== 'https:')) return '';
      u.searchParams.set('placed', '1');
      if (next && next.kind === 'html') u.searchParams.set('pay', '1');
      return u.href;
    } catch (e) { return ''; }
  }
  window.aisleGuestTarget = guestTarget;

  /* A used captcha answer is spent, so a refused post needs a new one. */
  function resetCaptcha(win) {
    try {
      if (win.turnstile && typeof win.turnstile.reset === 'function') win.turnstile.reset();
      if (win.grecaptcha && typeof win.grecaptcha.reset === 'function') win.grecaptcha.reset();
    } catch (e) { /* the widget draws a new one on its own */ }
  }
  window.aisleResetCaptcha = resetCaptcha;

  /* The e-mail must look like one before anything is sent; core checks it again. */
  function emailProblem(v, T) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim()) ? '' : T.email_bad;
  }
  window.aisleEmailProblem = emailProblem;

  var form = document.querySelector('[data-checkout]');
  if (!form) return;
  var guest = !!form.getAttribute('data-guest-url');

  var T = {
    required: 'This field is required.', free: 'Free', empty: 'Your cart is empty.', back: 'Back to the shop', qty: 'Qty %d',
    left: 'Only %d left', sold: 'Sold out', fix_cart: 'Some items need your attention. Change them in your cart.',
    no_pay: 'No payment method is available right now.', free_pay: 'No payment needed.', fee: '+%s', placing: 'Placing your order…', place: 'Place order',
    failed: 'We could not place your order. Please try again.', quote_fail: 'We could not price your cart. Please try again.',
    unavail: 'That payment method is not available. Pick another.', see_orders: 'See your orders', redirect: 'Taking you to payment…',
    coupon_bad: 'Enter a valid coupon code.', offline: 'You are offline. Check your connection and try again.',
    slow: 'Too many tries. Wait a minute and try again.',
    open_one: 'You have %1$d unpaid bank transfer order. You can hold %2$d at once.',
    open_many: 'You have %1$d unpaid bank transfer orders. You can hold %2$d at once.',
    open_blocked: 'Pay for or cancel an unpaid bank transfer order first.', retry: 'Try again', includes: 'Includes %1$s %2$s', tax_name: 'Tax',
    tax_later: 'Tax is worked out once you enter your address.',
    email_bad: 'Enter a valid e-mail address.', captcha: 'Complete the security check, then place your order.',
    bank_off: 'Not available: this e-mail has an unpaid bank transfer order.'
  };
  try {
    var raw = document.getElementById('aisle-checkout-i18n');
    if (raw) Object.assign(T, JSON.parse(raw.textContent || '{}'));
  } catch (e) { /* keep defaults */ }

  var FIELDS = ['name', 'phone', 'line1', 'line2', 'postcode', 'city', 'state', 'country'];
  var elShip = form.querySelector('[data-shipping]');
  var elPay = form.querySelector('[data-gateways]');
  var elFreePay = form.querySelector('[data-free-pay]');
  var elLines = form.querySelector('[data-lines]');
  var elTotals = form.querySelector('[data-totals]');
  var elAlert = form.querySelector('[data-alert]');
  var elGwErr = form.querySelector('[data-gateway-err]');
  var elTopErr = form.querySelector('[data-top-err]');
  var elOpen = form.querySelector('[data-open-orders]');
  var elTop = form.querySelector('[data-co-top]');
  var elTopTotal = form.querySelector('[data-co-top-total]');
  var btn = form.querySelector('[data-place]');
  var btnText = btn.querySelector('span');
  var elCoupon = form.querySelector('[data-coupon]');
  var elCouponIn = form.querySelector('[data-coupon-input]');
  var elCouponErr = form.querySelector('[data-coupon-err]');
  var elCouponOk = form.querySelector('[data-coupon-ok]');
  var elTaxNote = form.querySelector('[data-tax-note]');
  var elSecure = form.querySelector('[data-secure]');
  var elExtra = form.querySelector('[data-extra-fields]');
  var elFreeAccount = form.querySelector('[data-free-account]');
  var elCaptcha = form.querySelector('[data-captcha]');
  /* The e-mail core said already holds an unpaid bank transfer order; bank transfer is off while it stays typed. */
  var bankFor = '';
  var bankNote = '';

  var quote = null;
  var shipping = '';
  var gateway = '';
  var busy = false;
  var openBlock = false;
  var seq = 0;
  var ctl = null;
  var coupon = savedCoupon();
  var couponMsg = '';
  /* A refused order's message, kept while the quote is fetched again. */
  var placeErr = '';
  /* The country and state the shown quote was priced for. */
  var quotedPlace = null;
  /* The delivery and payment the shown quote was priced for. */
  var quotedShip = '';
  var quotedGateway = '';
  var fieldMsg = { postcode: false, country: false };
  var timer = 0;
  /* The saved address chosen in core's address picker; '' for a typed one. */
  var addressId = pickedAddress();
  /* Extra fields the shop asks for (from the quote), what the buyer typed, and the shape last drawn. */
  var fieldDefs = [];
  var fieldVals = {};
  var fieldSig = '';
  var prefilled = false;

  /* ---------- helpers ---------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function fill(tpl, v) { return String(tpl).replace('%d', v).replace('%s', v); }

  function toInt(n) {
    if (typeof n === 'number') return Number.isInteger(n) ? n : 0;
    return typeof n === 'string' && /^\d{1,10}$/.test(n) ? parseInt(n, 10) : 0;
  }

  function amountText(a) {
    if (a && typeof a === 'object') return String(a.formatted || a.amount || '');
    return a === undefined || a === null ? '' : String(a);
  }

  /* A discount line comes signed ("-₹320" or "₹-320"); the page adds its own minus. */
  function unsigned(a) { return amountText(a).replace(/^([^\d\-−]*)[-−]\s*/, '$1'); }

  function amountNum(a) {
    var n = parseFloat(a && typeof a === 'object' ? a.amount : a);
    return isFinite(n) ? n : 0;
  }

  function safeUrl(u) {
    if (typeof u !== 'string' || u === '') return '';
    try {
      var p = new URL(u, location.href);
      return p.protocol === 'http:' || p.protocol === 'https:' ? p.href : '';
    } catch (e) { return ''; }
  }

  function apiConfig() {
    var m = document.querySelector('meta[name="shopclass-api"]');
    if (!m) return null;
    try {
      var d = JSON.parse(m.getAttribute('content') || '');
      return d && d.url && d.token ? d : null;
    } catch (e) { return null; }
  }

  function endpoint(c, path) { return String(c.url).replace(/\/+$/, '') + '/' + path; }

  function pickedAddress() {
    var r = form.querySelector('[data-address-picker] input[type=radio]:checked');
    return r ? String(r.value) : '';
  }

  function saveAddress() {
    var box = form.elements.save_address;
    return !!(box && box.checked && !box.closest('[hidden]'));
  }

  function savedCoupon() {
    return window.aisleCart && window.aisleCart.coupon ? window.aisleCart.coupon() : '';
  }

  /* The cart keeps the applied code, so a reload or the drawer prices with it too. */
  function keepCoupon(code) {
    coupon = code;
    if (window.aisleCart && window.aisleCart.setCoupon) window.aisleCart.setCoupon(code);
  }

  function cartLines() {
    return window.aisleCart ? window.aisleCart.lines() : [];
  }

  function later() {
    clearTimeout(timer);
    timer = setTimeout(runQuote, 500);
  }

  function postcodeOff() {
    var f = form.elements.postcode;
    return !f || f.disabled;
  }

  /* A field core's address script disabled is not part of this country's address, so it sends nothing. */
  function value(name) {
    var f = form.elements[name];
    return f && !f.disabled ? String(f.value).trim() : '';
  }

  /* ---------- quote ---------- */

  function runQuote() {
    var list = cartLines();
    if (ctl) ctl.abort();
    if (!list.length) {
      quote = null;
      paint();
      return;
    }
    var c = apiConfig();
    if (!c) {
      showAlert(T.quote_fail);
      return;
    }
    ctl = new AbortController();
    var mine = ++seq;
    btn.disabled = !canPlace(placeState(busy));
    var forPlace = ships() ? taxPlace() : '';
    var sentShip = shipping;
    var sentGateway = gateway;
    var url = new URL(endpoint(c, 'cart/quote'), location.href);
    url.searchParams.set('lines', list.map(function (l) { return l.v + ':' + l.q; }).join(','));
    if (shipping) url.searchParams.set('shipping', shipping);
    if (gateway) url.searchParams.set('gateway', gateway);
    if (ships()) {
      var cc = value('country');
      var st = value('state');
      var ci = value('city');
      var pc = value('postcode');
      if (/^[A-Za-z]{2}$/.test(cc)) url.searchParams.set('country', cc.toUpperCase());
      if (st) url.searchParams.set('state', st.slice(0, 100));
      if (ci) url.searchParams.set('city', ci.slice(0, 100));
      if (!postcodeOff() && postcodeSendable(pc, !!document.getElementById('osc-address-formats'), form.elements.postcode.validationMessage)) url.searchParams.set('postcode', pc);
    }
    if (coupon) url.searchParams.set('coupon', coupon);
    var headers = { Accept: 'application/json' };
    headers[c.header] = c.token;
    fetch(url.toString(), { headers: headers, signal: ctl.signal, credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) { var bad = new Error('status ' + r.status); bad.status = r.status; throw bad; }
      return r.json();
    }).then(function (body) {
      if (mine !== seq) return;
      var d = body && (body.data || body);
      if (!d || !Array.isArray(d.lines)) throw new Error('bad quote');
      quote = d;
      fieldDefs = cleanFieldDefs(d.checkout_fields);
      loadPrefill();
      quotedPlace = forPlace;
      quotedShip = pricedShip(d, sentShip);
      quotedGateway = sentGateway;
      showAlert(placeErr);
      placeErr = '';
      takeFieldProblems(d);
      paint();
      /* The first payment method was picked after this quote, so its fee is not in the total yet. */
      if (stale()) runQuote();
    }).catch(function (err) {
      if (mine !== seq || (err && err.name === 'AbortError')) return;
      quote = null;
      showAlert(failText(err && err.status, T.quote_fail), true);
      paint();
    });
  }

  /* ---------- painting ---------- */

  /* Core prices the first delivery method when the one asked for is not offered. */
  function pricedShip(d, sent) {
    var methods = Array.isArray(d.shipping_methods) ? d.shipping_methods : [];
    if (methods.some(function (m) { return String(m.id) === sent; })) return sent;
    return methods.length ? String(methods[0].id) : '';
  }

  function stale() { return !!quote && (quotedShip !== shipping || quotedGateway !== gateway); }

  /* A cart of downloads only has no address or delivery step. */
  function ships() { return !quote || quote.needs_shipping !== false; }

  function paintSteps() {
    var n = 0;
    form.querySelectorAll('[data-step]').forEach(function (sec) {
      var step = sec.getAttribute('data-step');
      sec.hidden = (!ships() && (step === 'address' || step === 'delivery')) || (step === 'details' && !fieldDefs.length);
      var num = sec.querySelector('h2 i');
      if (!sec.hidden && num) num.textContent = String(++n);
    });
  }

  function showAlert(text, retry) {
    elAlert.textContent = text || '';
    elAlert.hidden = !text;
    if (text && retry) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'linkbtn';
      b.setAttribute('data-quote-retry', '');
      b.textContent = T.retry;
      elAlert.appendChild(document.createTextNode(' '));
      elAlert.appendChild(b);
    }
  }

  /* The words for a failed request: offline and rate limits get their own line. */
  function failText(status, fallback) {
    if (window.navigator && navigator.onLine === false) return T.offline;
    return status === 429 ? T.slow : fallback;
  }

  function problemList() { return quote && Array.isArray(quote.problems) ? quote.problems : []; }

  /* A problem with a pointer belongs to a field; one without belongs to a cart line. */
  function pointerOf(p) { return p && typeof p.pointer === 'string' ? p.pointer : ''; }

  function takeFieldProblems(d) {
    var list = Array.isArray(d.problems) ? d.problems : [];
    var bad = list.filter(function (p) { return pointerOf(p) === '/coupon'; })[0];
    if (bad) {
      /* A refused code is dropped, so the shopper can order without it. */
      couponMsg = String(bad.message || T.coupon_bad);
      keepCoupon('');
    }
    ['postcode', 'country'].forEach(function (name) {
      var hit = list.filter(function (p) { return pointerOf(p) === '/address/' + name; })[0];
      if (hit && addressId) {
        /* The fields are hidden behind a saved address, so the alert carries it. */
        showAlert(String(hit.message || T.required));
      } else if (hit) {
        setError(name, String(hit.message || T.required));
        fieldMsg[name] = true;
      } else if (fieldMsg[name]) {
        setError(name, '');
        fieldMsg[name] = false;
      }
    });
  }

  function hasProblems() {
    if (!quote) return true;
    var blocking = problemList().some(function (p) { var at = pointerOf(p); return at !== '/coupon'; });
    if (blocking) return true;
    return quote.lines.some(function (l) { return l && l.available === false; });
  }

  function lineProblems() {
    return problemList().some(function (p) { return !pointerOf(p); }) || quote.lines.some(function (l) { return l && l.available === false; });
  }

  function paintLines() {
    elLines.textContent = '';
    if (!quote) {
      if (!cartLines().length) {
        elLines.appendChild(el('p', 'co-note', T.empty));
        var shop = safeUrl(form.getAttribute('data-shop'));
        if (shop) {
          var back = el('a', 'btn btn-ghost', T.back);
          back.href = shop;
          elLines.appendChild(back);
        }
      }
      return;
    }
    quote.lines.forEach(function (l) {
      var row = el('div', 'sline');
      var im = el('div', 'im');
      var listing = l.listing || {};
      var photo = window.aisleCart && window.aisleCart.photoUrl ? window.aisleCart.photoUrl(listing.photo) : '';
      if (photo) {
        var img = el('img');
        img.src = photo;
        img.alt = '';
        img.width = 56;
        img.height = 64;
        img.loading = 'lazy';
        im.appendChild(img);
      } else {
        /* No photo: the order card's tinted tile with the box icon. */
        im.className = 'im ph';
        var box = el('span');
        box.innerHTML = '<svg class="ico" aria-hidden="true"><use href="#i-box"/></svg>';
        im.appendChild(box);
      }
      im.appendChild(el('em', '', String(toInt(l.qty))));
      var mid = el('div');
      mid.appendChild(el('b', '', String(listing.title || '')));
      var opts = l.options && typeof l.options === 'object' ? Object.keys(l.options).map(function (k) { return l.options[k]; }).join(' · ') : '';
      if (opts) mid.appendChild(el('small', 'v', opts));
      var bad = l.available === false;
      if (bad) {
        var left = toInt(l.stock_left);
        mid.appendChild(el('small', 'v low', left > 0 ? fill(T.left, left) : T.sold));
      }
      row.appendChild(im);
      row.appendChild(mid);
      row.appendChild(el('span', 'num' + (bad ? ' struck' : ''), amountText(l.amount)));
      elLines.appendChild(row);
    });
  }

  function radio(name, id, checked, title, sub, right) {
    var lab = el('label', 'radio');
    var inp = el('input');
    inp.type = 'radio';
    inp.name = name;
    inp.value = id;
    inp.checked = checked;
    lab.appendChild(inp);
    var span = el('span', '', title);
    if (sub) span.appendChild(el('small', '', sub));
    lab.appendChild(span);
    lab.appendChild(el('b', 'num', right || ''));
    return lab;
  }

  function paintChoices() {
    var focus = document.activeElement && document.activeElement.type === 'radio' ? document.activeElement.name + '=' + document.activeElement.value : '';
    elShip.textContent = '';
    elPay.textContent = '';
    if (!quote) return;
    var methods = Array.isArray(quote.shipping_methods) ? quote.shipping_methods : [];
    if (!methods.some(function (m) { return String(m.id) === shipping; })) {
      shipping = methods.length ? String(methods[0].id) : '';
    }
    methods.forEach(function (m) {
      var cost = amountNum(m.amount) > 0 ? amountText(m.amount) : T.free;
      elShip.appendChild(radio('ship', String(m.id), String(m.id) === shipping, String(m.label || ''), String(m.eta || ''), cost));
    });
    if (needsNoPayment(quote)) {
      elGwErr.hidden = true;
      return restoreFocus(focus);
    }
    var gws = Array.isArray(quote.gateways) ? quote.gateways : [];
    if (!gws.some(function (g) { return String(g.id) === gateway; })) {
      gateway = gws.length ? String(gws[0].id) : '';
    }
    gws.forEach(function (g) {
      var fee = amountNum(g.fee) > 0 ? fill(T.fee, amountText(g.fee)) : '';
      elPay.appendChild(radio('pay', String(g.id), String(g.id) === gateway, String(g.name || ''), '', fee));
    });
    if (bankBlocked()) {
      var bank = elPay.querySelector('input[value="offline"]');
      if (bank) {
        bank.disabled = true;
        bank.checked = false;
        bank.closest('label').setAttribute('aria-disabled', 'true');
        var sub = bank.closest('label').querySelector('small');
        if (!sub) { sub = el('small'); bank.closest('label').querySelector('span').appendChild(sub); }
        sub.textContent = T.bank_off;
        if (gateway === 'offline') {
          var other = gws.filter(function (g) { return String(g.id) !== 'offline'; })[0];
          gateway = other ? String(other.id) : '';
          var pick = other ? elPay.querySelector('input[value="' + gateway + '"]') : null;
          if (pick) pick.checked = true;
        }
      }
    }
    if (!gws.length) elPay.appendChild(el('p', 'co-note', T.no_pay));
    restoreFocus(focus);
  }

  function restoreFocus(focus) {
    if (!focus) return;
    var again = form.querySelector('input[type=radio][name="' + focus.split('=')[0] + '"][value="' + focus.split('=')[1] + '"]');
    if (again) again.focus();
  }

  function emailValue() { return guest && form.elements.email ? String(form.elements.email.value).trim().toLowerCase() : ''; }

  function bankBlocked() { return guest && bankFor !== '' && bankFor === emailValue(); }

  /* A guest cannot place a free order and a hidden security check asks nothing: the account notice replaces Place order. */
  function paintGuest() {
    if (!guest) return;
    var free = needsNoPayment(quote);
    if (elFreeAccount) elFreeAccount.hidden = !free;
    if (elCaptcha) elCaptcha.hidden = free;
    btn.hidden = free;
  }

  /* Written only when it changes, so a screen reader hears it once. */
  function paintFreePay() {
    var text = needsNoPayment(quote) ? T.free_pay : '';
    if (elFreePay && elFreePay.textContent !== text) elFreePay.textContent = text;
  }

  function row(label, a, cls) {
    var r = el('div', 'sumrow' + (cls ? ' ' + cls : ''));
    r.appendChild(el('span', '', label));
    r.appendChild(el('span', 'num', a));
    return r;
  }

  function paintTotals() {
    elTotals.textContent = '';
    if (elTop) elTop.hidden = true;
    if (!quote || !quote.totals) return;
    var t = quote.totals;
    if (elTop && elTopTotal) { elTopTotal.textContent = amountText(t.total); elTop.hidden = false; }
    elTotals.appendChild(row(labels.subtotal, amountText(t.subtotal)));
    if (ships() && Array.isArray(quote.shipping_methods) && quote.shipping_methods.length) {
      elTotals.appendChild(row(labels.delivery, amountNum(t.shipping) > 0 ? amountText(t.shipping) : T.free));
    }
    var mine = couponLine();
    if (mine) elTotals.appendChild(elCouponOk);
    (quote.discounts || []).forEach(function (d) {
      if (d !== mine) elTotals.appendChild(row(String(d.label || labels.discount), '−' + unsigned(d.amount)));
    });
    var added = (quote.taxes || []).filter(function (x) { return x && x.included !== true; });
    if (added.length && !taxKnown()) {
      elTotals.appendChild(row(labels.tax, amountText(t.tax)));
    } else {
      added.forEach(function (x) { elTotals.appendChild(row(String(x.label || labels.tax), amountText(x.amount))); });
    }
    (quote.fees || []).forEach(function (x) { elTotals.appendChild(row(String(x.label || labels.fee), amountText(x.amount))); });
    elTotals.appendChild(row(labels.total, amountText(t.total), 'total'));
  }

  /* The discount line the applied code produced: its label starts with the code. */
  function couponLine() {
    if (!coupon || !quote) return null;
    var list = Array.isArray(quote.discounts) ? quote.discounts : [];
    for (var i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].label || '').indexOf(coupon) === 0) return list[i];
    }
    return null;
  }

  function paintCoupon() {
    var line = couponLine();
    elCoupon.hidden = !!line;
    elCouponOk.hidden = !line;
    elCouponOk.querySelector('[data-coupon-label]').textContent = line ? String(line.label) : '';
    elCouponOk.querySelector('[data-coupon-amt]').textContent = line ? '−' + unsigned(line.amount) : '';
    elCouponErr.textContent = couponMsg;
    elCouponErr.hidden = !couponMsg;
    if (couponMsg) elCouponIn.setAttribute('aria-invalid', 'true'); else elCouponIn.removeAttribute('aria-invalid');
  }

  /* Which tax applies hangs on the country and state; a country with no state field sends none. */
  function taxPlace() { return /^[A-Za-z]{2}$/.test(value('country')) ? value('country').toUpperCase() + '|' + value('state') : ''; }
  function taxKnown() { return !ships() || (!!quotedPlace && quotedPlace === taxPlace()); }

  /* "Includes GST ₹76.12" from the taxes already inside the prices. */
  function paintTaxNote() {
    var names = [];
    var sum = 0;
    ((quote && quote.taxes) || []).forEach(function (x) {
      if (!x || x.included !== true) return;
      var n = String(x.label || '').replace(/\s*[\d.,]+\s*%\s*$/, '') || T.tax_name;
      if (names.indexOf(n) < 0) names.push(n);
      sum += amountNum(x.amount);
    });
    var any = names.length || ((quote && quote.taxes) || []).some(function (x) { return x && x.included !== true; });
    if (any && !taxKnown()) { elTaxNote.textContent = T.tax_later; elTaxNote.hidden = false; return; }
    if (!names.length) { elTaxNote.hidden = true; elTaxNote.textContent = ''; return; }
    var inc = quote.totals && quote.totals.tax_included;
    var amt = amountNum(inc) > 0 ? amountText(inc) : String(sum);
    elTaxNote.textContent = String(T.includes).replace('%1$s', names.join(' + ')).replace('%2$s', amt);
    elTaxNote.hidden = false;
  }

  var labels = { subtotal: 'Subtotal', delivery: 'Delivery', discount: 'Discount', tax: 'Tax', fee: 'Fee', total: 'Total' };
  try {
    var lj = document.getElementById('aisle-checkout-i18n');
    var lo = lj ? JSON.parse(lj.textContent || '{}') : {};
    ['subtotal', 'delivery', 'discount', 'tax', 'fee', 'total'].forEach(function (k) { if (lo['l_' + k]) labels[k] = lo['l_' + k]; });
  } catch (e) { /* keep defaults */ }

  function paintPriceNotes() {
    var box = form.querySelector('[data-price-notes]');
    if (!box) return;
    box.textContent = '';
    var notes = quote && window.aisleCart && window.aisleCart.priceNotes ? window.aisleCart.priceNotes(quote.lines) : [];
    box.hidden = !notes.length;
    if (notes.length) box.appendChild(window.aisleCart.noticeNode(notes));
  }

  function paintOpenOrders() {
    if (bankBlocked() && bankNote && elOpen) {
      openBlock = false;
      elOpen.textContent = bankNote;
      elOpen.hidden = false;
      elOpen.classList.add('is-blocking');
      elOpen.setAttribute('role', 'alert');
      return;
    }
    var n = openOrdersFor(quote, gateway, T);
    openBlock = n.blocking;
    btn.title = n.blocking ? T.open_blocked : '';
    if (!elOpen) return;
    elOpen.textContent = '';
    elOpen.hidden = !n.text;
    elOpen.classList.toggle('is-blocking', n.blocking);
    if (n.blocking) elOpen.setAttribute('role', 'alert'); else elOpen.removeAttribute('role');
    if (!n.text) return;
    elOpen.appendChild(document.createTextNode(n.text + ' '));
    var url = safeUrl(form.getAttribute('data-orders-url'));
    if (url) {
      var a = document.createElement('a');
      a.href = url;
      a.textContent = T.see_orders;
      elOpen.appendChild(a);
    }
  }

  function cleanFieldDefs(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (f) { return f && /^[a-z0-9_]{1,32}$/.test(String(f.id)); }).slice(0, 8).map(function (f) {
      return {
        id: String(f.id), label: String(f.label || f.id), required: f.required === true, max: Math.min(toInt(f.max) || 64, 100),
        help: String(f.help || ''), autocomplete: String(f.autocomplete || '')
      };
    });
  }

  /* The last order's answers fill empty fields once, so a returning buyer need not retype a tax number. */
  function loadPrefill() {
    if (prefilled || !fieldDefs.length) return;
    var c = apiConfig();
    if (!c) return;
    prefilled = true;
    var headers = { Accept: 'application/json' };
    headers[c.header] = c.token;
    var url = new URL(endpoint(c, 'account/orders'), location.href);
    url.searchParams.set('limit', '1');
    fetch(url.toString(), { headers: headers, credentials: 'same-origin' }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (j) {
      var list = j && (j.data || j);
      var last = Array.isArray(list) ? list[0] : null;
      var old = fieldsPrefill(fieldDefs, last);
      Object.keys(old).forEach(function (id) {
        if (fieldVals[id]) return;
        fieldVals[id] = old[id];
        var input = elExtra && elExtra.querySelector('[name="field_' + id + '"]');
        if (input && !input.value) input.value = old[id];
      });
    }).catch(function () { /* no prefill */ });
  }

  /* Drawn again only when the shop's list of fields changes, so typing is never lost. */
  function paintFields() {
    if (!elExtra) return;
    var sig = JSON.stringify(fieldDefs);
    if (sig === fieldSig) return;
    fieldSig = sig;
    elExtra.textContent = '';
    fieldDefs.forEach(function (d) {
      var box = el('div', 'field full');
      box.setAttribute('data-field', 'f-' + d.id);
      var id = 'co-field-' + d.id;
      var lab = el('label', '', d.label + (d.required ? ' *' : ''));
      lab.setAttribute('for', id);
      var input = el('input');
      input.id = id;
      input.name = 'field_' + d.id;
      input.type = 'text';
      input.maxLength = d.max;
      input.value = fieldVals[d.id] || '';
      if (d.autocomplete) input.setAttribute('autocomplete', d.autocomplete);
      if (d.required) input.setAttribute('aria-required', 'true');
      box.appendChild(lab);
      box.appendChild(input);
      if (d.help) {
        var help = el('small', 'help', d.help);
        help.id = id + '-help';
        input.setAttribute('aria-describedby', help.id);
        box.appendChild(help);
      }
      var err = el('span', 'err');
      err.hidden = true;
      box.appendChild(err);
      elExtra.appendChild(box);
    });
  }

  function paint() {
    paintFields();
    paintSteps();
    paintPriceNotes();
    paintLines();
    paintChoices();
    paintFreePay();
    paintGuest();
    paintOpenOrders();
    paintTotals();
    paintCoupon();
    paintTaxNote();
    /* Only a card gateway takes payment details; bank transfer and cash on delivery do not. */
    if (elSecure) elSecure.hidden = !gateway || needsNoPayment(quote) || gateway === 'offline' || gateway === 'cod';
    if (quote && lineProblems()) showAlert(T.fix_cart);
    else if (quote) {
      var ship = problemList().filter(function (p) { return pointerOf(p) === '/shipping_method'; })[0];
      if (ship) showAlert(String(ship.message || T.failed));
    }
    btn.disabled = !canPlace(placeState(busy));
  }

  /* ---------- fields ---------- */

  function fieldBox(name) { return form.querySelector('[data-field="' + name + '"]'); }

  function setError(name, text) {
    var box = fieldBox(name);
    if (!box) return false;
    var err = box.querySelector('.err');
    var input = box.querySelector('input, select');
    box.classList.toggle('bad', !!text);
    if (err) {
      err.textContent = text || '';
      err.hidden = !text;
      if (!err.id) err.id = 'co-err-' + name;
    }
    if (input) {
      if (text) { input.setAttribute('aria-invalid', 'true'); if (err) input.setAttribute('aria-describedby', err.id); }
      else { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); }
    }
    return true;
  }

  function validateFields() {
    var first = '';
    fieldDefs.forEach(function (d) {
      var msg = fieldProblem(d, fieldVals[d.id], T);
      setError('f-' + d.id, msg);
      if (msg && !first) first = d.id;
    });
    if (first) {
      var input = elExtra && elExtra.querySelector('[name="field_' + first + '"]');
      if (input) input.focus();
    }
    return !first;
  }

  function validate() {
    if (guest) {
      var bad = emailProblem(form.elements.email.value, T);
      setError('email', bad);
      if (bad) { form.elements.email.focus(); return false; }
    }
    if (!validateFields()) return false;
    if (addressId) return true;
    var first = '';
    FIELDS.forEach(function (n) {
      var f = form.elements[n];
      var msg = ships() && f ? addressFieldProblem({
        value: String(f.value).trim(), required: !!f.required, disabled: !!f.disabled, validationMessage: f.validationMessage || ''
      }, T) : '';
      setError(n, msg);
      if (msg && !first) first = n;
    });
    if (first) {
      var f = form.elements[first];
      if (f) f.focus();
    }
    return !first;
  }

  /* ---------- place ---------- */

  function body() {
    var out = {
      lines: cartLines().map(function (l) { return { variant: l.v, qty: l.q }; }),
      address: !ships() ? {} : addressId ? { id: addressId } : {
        name: value('name'), phone: value('phone'), line1: value('line1'), line2: value('line2'), city: value('city'),
        state: value('state'), postcode: value('postcode'), country: value('country'), save: saveAddress()
      },
      gateway: needsNoPayment(quote) ? undefined : gateway || undefined,
      coupon: coupon || undefined
    };
    if (ships()) out.shipping_method = shipping;
    var extra = fieldsBody(fieldDefs, fieldVals);
    if (Object.keys(extra).length) out.fields = extra;
    return out;
  }

  /* The same order data reuses its key, so a retry after a dropped answer cannot place twice. */
  function keyFor(payload) {
    var sig = JSON.stringify(payload);
    var key = '';
    try {
      var saved = JSON.parse(sessionStorage.getItem('aisle-co-key') || 'null');
      if (saved && saved.sig === sig && typeof saved.key === 'string') key = saved.key;
    } catch (e) { /* new key */ }
    if (!key) {
      key = window.crypto && crypto.randomUUID ? crypto.randomUUID() : 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
      try { sessionStorage.setItem('aisle-co-key', JSON.stringify({ sig: sig, key: key })); } catch (e) { /* works without it */ }
    }
    return key;
  }

  function placeState(on) {
    return { busy: on, quote: quote, stale: stale(), problems: !quote || hasProblems(), gateway: gateway, openBlock: openBlock };
  }

  function setBusy(on) {
    busy = on;
    btn.disabled = !canPlace(placeState(on));
    btn.setAttribute('aria-busy', on ? 'true' : 'false');
    btnText.textContent = on ? T.placing : T.place;
  }

  /* A guest's order is a form post: the CSRF and captcha fields the page holds go with it, so core can check both. */
  function placeGuest() {
    var payload = body();
    var email = String(form.elements.email.value).trim();
    var inputs = Array.prototype.slice.call(form.elements);
    if (elCaptcha && !captchaAnswered(inputs)) { showAlert(T.captcha); return; }
    var fields = guestFields(payload, email, keyFor(Object.assign({ email: email.toLowerCase() }, payload)), inputs);
    var data = new FormData();
    fields.forEach(function (f) { data.append(f[0], f[1]); });
    setBusy(true);
    showAlert('');
    fetch(form.getAttribute('data-guest-url'), { method: 'POST', headers: { Accept: 'application/json' }, credentials: 'same-origin', body: data })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, json: j }; }); })
      .then(function (res) {
        if (res.status === 201) { guestSuccess(res.json); return; }
        resetCaptcha(window);
        failure(res);
      })
      .catch(function () { resetCaptcha(window); setBusy(false); showAlert(failText(0, T.failed)); });
  }

  function guestSuccess(json) {
    try { sessionStorage.removeItem('aisle-co-key'); } catch (e) { /* ignore */ }
    var to = guestTarget(json, location.href);
    if (window.aisleCart) window.aisleCart.clear();
    if (!to) { setBusy(false); showAlert(T.failed); return; }
    var next = json && json.next;
    if (next && next.kind === 'redirect' && !needsNoPayment(quote)) btnText.textContent = T.redirect;
    location.assign(to);
  }

  function place() {
    if (guest) { placeGuest(); return; }
    var c = apiConfig();
    if (!c) { showAlert(T.failed); return; }
    var payload = body();
    var headers = { Accept: 'application/json', 'Content-Type': 'application/json', 'Idempotency-Key': keyFor(payload) };
    headers[c.header] = c.token;
    setBusy(true);
    showAlert('');
    fetch(endpoint(c, 'account/orders'), { method: 'POST', headers: headers, credentials: 'same-origin', body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return null; }).then(function (j) { return { status: r.status, json: j }; }); })
      .then(function (res) {
        if (res.status === 201 || res.status === 200) { success(res.json); return; }
        failure(res);
      })
      .catch(function () { setBusy(false); showAlert(failText(0, T.failed)); });
  }

  function failure(res) {
    setBusy(false);
    var j = res.json || {};
    var detail = replyDetail(j, T.failed);
    if (res.status !== 422) {
      showAlert(failText(res.status, detail));
      return;
    }
    var errs = Array.isArray(j.errors) ? j.errors : Array.isArray(j.problems) ? j.problems : [];
    function note(text) { placeErr = text; showAlert(text); }
    var shown = false;
    var refresh = false;
    elGwErr.hidden = true;
    if (elTopErr) elTopErr.hidden = true;
    errs.forEach(function (e) {
      var p = String(e && e.pointer || '');
      var m = /^\/address\/(\w+)/.exec(p);
      if (m && (addressId || m[1] === 'id')) {
        note(String(e.message || T.failed));
        shown = true;
        refresh = true;
      } else if (m) {
        var name = m[1];
        if (setError(name, String(e.message || T.required))) {
          if (!shown && form.elements[name]) form.elements[name].focus();
          shown = true;
        }
      } else if (/^\/fields\/[a-z0-9_]+$/.test(p)) {
        var fid = p.slice(8);
        if (setError('f-' + fid, String(e.message || T.required))) {
          var fin = elExtra && elExtra.querySelector('[name="field_' + fid + '"]');
          if (!shown && fin) fin.focus();
          shown = true;
        }
      } else if (p === '/coupon') {
        couponMsg = String(e.message || T.coupon_bad);
        keepCoupon('');
        shown = true;
        refresh = true;
      } else if (p === '/contact/email' || p === '/email') {
        setError('email', String(e.message || T.email_bad));
        if (!shown && form.elements.email) form.elements.email.focus();
        shown = true;
      } else if (p === '/captcha') {
        note(String(e.message || T.captcha));
        shown = true;
      } else if (p === '/shipping_method') {
        note(String(e.message || T.failed));
        shown = true;
        refresh = true;
      } else if (p === '/gateway') {
        var many = e.code === 'too_many_open' && e.message;
        if (many && guest) {
          /* The line stays above the form for as long as the e-mail is the same, with bank transfer switched off. */
          bankFor = emailValue();
          bankNote = String(e.message);
          paintOpenOrders();
          if (elOpen) { elOpen.scrollIntoView({ block: 'center' }); }
          shown = true;
          refresh = true;
          return;
        }
        var target = many && elTopErr ? elTopErr : elGwErr;
        target.textContent = many ? String(e.message) + ' ' : String((e.code === 'required' && e.message) || T.unavail);
        var ordersUrl = many ? safeUrl(form.getAttribute('data-orders-url')) : '';
        if (ordersUrl) {
          var a = document.createElement('a');
          a.href = ordersUrl;
          a.textContent = T.see_orders;
          target.appendChild(a);
        }
        target.hidden = false;
        if (many && target === elTopErr) {
          target.scrollIntoView({ block: 'center' });
          target.focus({ preventScroll: true });
        }
        shown = true;
        refresh = true;
      } else if (/^\/lines\//.test(p)) {
        refresh = true;
      }
    });
    if (!shown) note(String((errs[0] && errs[0].message) || detail));
    if (refresh) {
      try { sessionStorage.removeItem('aisle-co-key'); } catch (e) { /* ignore */ }
      runQuote();
    }
  }

  function success(json) {
    var d = (json && json.data) || json || {};
    var next = d.next || (json && json.next) || null;
    var id = toInt(d.id);
    try { sessionStorage.removeItem('aisle-co-key'); } catch (e) { /* ignore */ }
    if (window.aisleCart) window.aisleCart.clear();

    if (next && next.kind === 'redirect') {
      var url = safeUrl(next.payload);
      if (url) {
        if (!needsNoPayment(quote)) btnText.textContent = T.redirect;
        location.assign(url);
        return;
      }
    }

    /* The order's own page shows how to pay and survives a refresh; a gateway that draws its own
       form there gets pay=1 so the page opens it at once. */
    var tpl = form.getAttribute('data-order-url') || '';
    var to = id && tpl ? safeUrl(tpl.replace('{id}', String(id)) + (next && next.kind === 'html' ? '&pay=1' : '')) : '';
    location.assign(to || safeUrl(form.getAttribute('data-orders-url')) || location.href);
  }

  /* ---------- events ---------- */

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    if (!validate()) return;
    if (placeBlocked(placeState(false))) { paint(); return; }
    place();
  });

  /* Enter in an address field does not place the order; only the Place order button does. */
  form.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key === 'Enter' && t && t.tagName === 'INPUT' && t.type !== 'submit' && t.type !== 'button') e.preventDefault();
  });

  form.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-quote-retry]')) { e.preventDefault(); showAlert(''); runQuote(); }
  });

  form.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || !t.name) return;
    if (t.name === 'ship') { shipping = t.value; runQuote(); }
    else if (t.name === 'pay') { gateway = t.value; elGwErr.hidden = true; runQuote(); }
    else if (t.name === 'country') { runQuote(); }
    else if (t.name === 'postcode' || t.name === 'state' || t.name === 'city') { later(); }
  });

  function applyCoupon() {
    var code = elCouponIn.value.replace(/\s+/g, '').toUpperCase();
    if (!/^[A-Z0-9-]{1,40}$/.test(code)) {
      couponMsg = T.coupon_bad;
      paintCoupon();
      return;
    }
    couponMsg = '';
    keepCoupon(code);
    runQuote();
  }

  form.querySelector('[data-coupon-apply]').addEventListener('click', applyCoupon);
  elCouponIn.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); applyCoupon(); }
  });
  elCouponIn.addEventListener('input', function () {
    if (couponMsg) { couponMsg = ''; paintCoupon(); }
  });
  form.querySelector('[data-coupon-remove]').addEventListener('click', function () {
    keepCoupon('');
    couponMsg = '';
    elCouponIn.value = '';
    runQuote();
    elCouponIn.focus();
  });

  form.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.name && FIELDS.indexOf(t.name) > -1) { setError(t.name, ''); fieldMsg[t.name] = false; }
    if (guest && t && t.name === 'email') { setError('email', ''); if (bankFor && !bankBlocked()) paint(); }
    if (t && (t.name === 'postcode' || t.name === 'state' || t.name === 'city')) later();
    if (t && /^field_[a-z0-9_]+$/.test(t.name || '')) {
      var key = t.name.slice(6);
      fieldVals[key] = t.value;
      setError('f-' + key, '');
    }
  });

  /* Core's picker filled the fields from a saved address, or cleared them for a new one. */
  form.addEventListener('osc:address', function (e) {
    addressId = e.detail && e.detail.id ? String(e.detail.id) : '';
    FIELDS.forEach(function (n) { setError(n, ''); fieldMsg[n] = false; });
    showAlert('');
    runQuote();
  });

  /* Core swapped the State field or its rules for the chosen country. */
  form.addEventListener('osc:address-country', function () { later(); });

  document.addEventListener('aisle:prices', paintPriceNotes);
  document.addEventListener('aisle:cart', function () { if (!busy) runQuote(); });

  paint();
  if (window.aisleCart) {
    /* Wait for the signed-in cart to merge, then price what is there. */
    var go = window.aisleCart.quote ? window.aisleCart.quote() : Promise.resolve();
    Promise.resolve(go).then(runQuote);
  } else {
    runQuote();
  }
})();
