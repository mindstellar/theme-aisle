/*
 * Aisle orders. Buy again fills the cart. Pay now and Cancel are core's order-actions script; this
 * hands it Aisle's words and toast and restyles a cancelled card.
 */
(function () {
  'use strict';

  var T = {};
  try {
    var raw = document.getElementById('aisle-orders-i18n');
    if (raw) T = JSON.parse(raw.textContent || '{}') || {};
  } catch (e) { /* core's English words stay */ }

  /* Core reads its words from data-t-* on the orders box. */
  var WORDS = { cancelled: 'cancelled', cancel_ok: 'cancel-ok', cancel_no: 'cancel-no', pay_no: 'pay-no' };
  document.querySelectorAll('[data-orders]').forEach(function (box) {
    Object.keys(WORDS).forEach(function (k) {
      if (typeof T[k] === 'string' && T[k]) box.setAttribute('data-t-' + WORDS[k], T[k]);
    });
  });

  function say(text) {
    if (typeof window.aisleToast === 'function') window.aisleToast(text);
  }

  document.addEventListener('osc:toast', function (e) {
    if (e.detail && e.detail.message) say(e.detail.message);
  });

  /* Core clears the card; Aisle's pill colour for Cancelled is a class. */
  document.addEventListener('osc:order-cancelled', function (e) {
    var pill = e.target && e.target.querySelector ? e.target.querySelector('[data-status-pill]') : null;
    if (pill) pill.className = 'status off';
  });

  /* Buy again: [{v, q}] with whole numbers only, so nothing else reaches the cart. */
  function buyAgain(btn) {
    var list = [];
    try { list = JSON.parse(btn.getAttribute('data-buy-again') || '[]'); } catch (e) { /* bad value */ }
    var lines = (Array.isArray(list) ? list : []).filter(function (l) {
      return l && Number.isInteger(l.v) && l.v > 0 && Number.isInteger(l.q) && l.q > 0 && l.q <= 20;
    });
    if (!lines.length || !window.aisleCart) { say(T.again_no || 'Those items are no longer available'); return; }
    lines.forEach(function (l) { window.aisleCart.add(l.v, l.q); });
    say(T.again_ok || 'Items added to your cart');
    if (typeof window.aisleCart.open === 'function') window.aisleCart.open();
  }

  document.addEventListener('click', function (e) {
    var again = e.target && e.target.closest ? e.target.closest('[data-buy-again]') : null;
    if (again) { e.preventDefault(); buyAgain(again); }
  });
})();
