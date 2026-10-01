/* SKETCH·A·GAME — small shared runtime. Reads config.js and fills in the
   things that differ between "written" and "launched". No dependencies. */
(function () {
  var C = window.SAG || {};
  var trader = C.trader || {};

  /* --- contact address, in one place --- */
  var email = C.contactEmail || '';
  document.querySelectorAll('[data-mailto]').forEach(function (a) {
    var subject = a.getAttribute('data-mailto');
    a.href = 'mailto:' + email + (subject ? '?subject=' + encodeURIComponent(subject) : '');
    if (!a.dataset.keepText) a.textContent = email;
  });

  /* --- trader details ---
     The legal pages ship with the literal marker TODO_TRADER_ADDRESS so a grep
     catches an unlaunched site. Once config.js carries a real address we swap
     it in at render time, so there is only ever one place to edit. */
  var addr = trader.address || '';
  if (addr && addr.indexOf('TODO') === -1) {
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var hits = [], n;
    while ((n = walk.nextNode())) if (n.nodeValue.indexOf('TODO_TRADER_ADDRESS') !== -1) hits.push(n);
    hits.forEach(function (t) { t.nodeValue = t.nodeValue.split('TODO_TRADER_ADDRESS').join(addr); });
  }
  var nameEl = document.getElementById('t-name');
  if (nameEl && trader.name) nameEl.textContent = trader.name;

  /* --- buy buttons ---
     A button with data-buy="ruleYearly" points at that Stripe Payment Link.
     With no link configured it says so plainly rather than being a dead href. */
  document.querySelectorAll('[data-buy]').forEach(function (b) {
    var link = (C.stripe || {})[b.getAttribute('data-buy')];
    if (link) {
      b.href = link;
      b.removeAttribute('aria-disabled');
      return;
    }
    b.classList.add('off');
    b.setAttribute('aria-disabled', 'true');
    b.href = email ? 'mailto:' + email + '?subject=' + encodeURIComponent('I want to claim a land') : '#';
    // The button keeps its price. A single note next to it explains why it emails.
    var group = b.closest('.buys') || b.parentNode;
    var note = group && group.querySelector('.soon');
    if (note) note.hidden = false;
  });

  /* --- footer year --- */
  document.querySelectorAll('[data-year]').forEach(function (e) {
    e.textContent = new Date().getFullYear();
  });
})();
