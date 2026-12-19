/* BrandingPulse chrome — pill menu, floating CTA, footer clock. Shared by every page. */
(function () {
  var top = document.getElementById('bp-top');
  var pill = document.getElementById('bp-pill');
  var plus = document.getElementById('bp-plus');
  var scrim = document.getElementById('bp-scrim');
  var fab = document.getElementById('bp-fab');

  /* ---------- + menu ---------- */
  function setOpen(open) {
    if (!pill) return;
    pill.classList.toggle('open', open);
    plus.setAttribute('aria-expanded', String(open));
    plus.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (scrim) scrim.classList.toggle('on', open);
    syncFab();
  }
  if (plus) plus.addEventListener('click', function () { setOpen(!pill.classList.contains('open')); });
  if (scrim) scrim.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pill && pill.classList.contains('open')) { setOpen(false); plus.focus(); } });
  if (pill) pill.querySelectorAll('.bp-menu a').forEach(function (a) { a.addEventListener('click', function () { setOpen(false); }); });

  /* ---------- glass tint: dark content under the pill turns it dark ---------- */
  function lum(c) {
    var m = c.match(/[\d.]+/g); if (!m) return null;
    var a = m[3] === undefined ? 1 : +m[3]; if (a < .5) return null;
    var f = function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
    return .2126 * f(+m[0]) + .7152 * f(+m[1]) + .0722 * f(+m[2]);
  }
  function darkAt(x, y) {
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (top && top.contains(el)) continue;
      if (fab && fab.contains(el)) continue;
      for (var n = el; n && n !== document.documentElement; n = n.parentElement) {
        if (n.matches && n.matches('.plan.pop')) return true;
        var L = lum(getComputedStyle(n).backgroundColor);
        if (L !== null) return L < .22;
      }
      return false;
    }
    return false;
  }
  var tick = 0;
  function paint() {
    tick = 0;
    if (!pill || pill.classList.contains('open')) return;
    var r = pill.getBoundingClientRect();
    var y = r.top + 26, d = 0;
    [.2, .5, .8].forEach(function (p) { if (darkAt(r.left + r.width * p, y)) d++; });
    pill.classList.toggle('dark', d >= 2);
  }
  function queue() { if (!tick) tick = requestAnimationFrame(paint); }

  /* ---------- floating "Start a project": appears on scroll-up only ---------- */
  var onOrder = /^\/order\/?$/.test(location.pathname);
  var hideEls = Array.prototype.slice.call(document.querySelectorAll('#pricing, #cta, .sx-cta, .bp-foot'));
  var seen = new Set();
  /* shown only while the visitor scrolls back up; reading downward hides it */
  var lastY = scrollY, goingUp = false;
  function trackDir() {
    var y = scrollY, d = y - lastY;
    if (Math.abs(d) < 6) return;          // ignore tiny jitter
    goingUp = d < 0; lastY = y;
  }
  function syncFab() {
    if (!fab) return;
    var past = scrollY > innerHeight * .8;
    var show = !onOrder && past && goingUp && seen.size === 0 && !(pill && pill.classList.contains('open'));
    fab.classList.toggle('on', show);
    fab.setAttribute('tabindex', show ? '0' : '-1');
    fab.setAttribute('aria-hidden', String(!show));
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
      syncFab();
    }, { rootMargin: '0px 0px -12% 0px' });
    hideEls.forEach(function (el) { io.observe(el); });
  }

  addEventListener('scroll', function () { trackDir(); queue(); syncFab(); }, { passive: true });
  addEventListener('resize', queue);
  addEventListener('load', queue);
  setInterval(queue, 700);
  queue(); syncFab();

  /* ---------- footer: studio clock + year ---------- */
  var clk = document.getElementById('bp-clock');
  if (clk) {
    var fmt;
    try { fmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Istanbul' }); } catch (e) {}
    var t = function () { if (fmt) clk.textContent = fmt.format(new Date()) + ' TRT'; };
    t(); setInterval(t, 15000);
  }
  var yr = document.getElementById('bp-yr');
  if (yr) yr.textContent = new Date().getFullYear();
  var back = document.getElementById('bp-back');
  if (back) back.addEventListener('click', function (e) { e.preventDefault(); scrollTo({ top: 0, behavior: 'smooth' }); });
})();
