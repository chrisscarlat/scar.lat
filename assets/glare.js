/* Soft moving glare on cards and panels: follows the pointer / finger with eased motion,
   and drifts slowly on its own when nothing touches it. Opt in with [data-glare]. */
(function () {
  if (window.ScarGlare) return; window.ScarGlare = true;
  var SEL = '.card, .cs-card, .vh-card, .lg-info, .why, .lg-detail .d-mark, .sm-panel, .sc-panel, .chat-window, .rec .front, [data-glare]';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = document.createElement('style');
  css.textContent =
    '.gl-sheen{position:absolute;inset:0;border-radius:inherit;pointer-events:none;z-index:4;overflow:hidden;opacity:var(--go,.8);transition:opacity .6s ease;' +
    'background:radial-gradient(circle at var(--gx,50%) var(--gy,22%),rgba(255,255,255,var(--ga,.22)) 0,rgba(255,255,255,calc(var(--ga,.22)*.35)) 28%,rgba(255,255,255,0) 58%)}' +
    '.gl-sheen.lt{background:radial-gradient(circle at var(--gx,50%) var(--gy,22%),rgba(255,255,255,.85) 0,rgba(255,255,255,.25) 26%,rgba(255,255,255,0) 52%),radial-gradient(circle at calc(100% - var(--gx,50%)) calc(100% - var(--gy,22%)),rgba(0,0,0,.07),rgba(0,0,0,0) 60%)}' +
    '@media (prefers-reduced-motion:reduce){.gl-sheen{transition:none}}';
  document.head.appendChild(css);
  var items = [], seen = new WeakSet(), running = false, t0 = performance.now();
  function lum(el) {
    var m = (getComputedStyle(el).backgroundColor || '').match(/[\d.]+/g);
    if (!m || m.length < 3 || (m.length > 3 && +m[3] === 0)) return 0;
    return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255;
  }
  function add(el) {
    if (seen.has(el)) return; seen.add(el);
    var cs = getComputedStyle(el); if (cs.position === 'static') el.style.position = 'relative';
    var s = document.createElement('i'); s.className = 'gl-sheen' + (lum(el) > .6 ? ' lt' : ''); s.setAttribute('aria-hidden', 'true');
    el.appendChild(s);
    var it = { el: el, s: s, x: 50, y: 22, tx: 50, ty: 22, touched: 0, vis: true, ph: Math.random() * 6 };
    function move(e) { var r = el.getBoundingClientRect(); if (!r.width) return; it.tx = (e.clientX - r.left) / r.width * 100; it.ty = (e.clientY - r.top) / r.height * 100; it.touched = performance.now(); }
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerdown', move, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (en) { it.vis = en[0].isIntersecting; }).observe(el);
    items.push(it); if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function tick(now) {
    for (var i = items.length - 1; i >= 0; i--) {
      var it = items[i];
      if (!it.el.isConnected) { items.splice(i, 1); continue; }
      if (!it.vis) continue;
      if (now - it.touched > 1800) { var t = (now - t0) / 1000 + it.ph; it.tx = 50 + Math.sin(t * .45) * 34; it.ty = 24 + Math.cos(t * .33) * 14; }
      var k = reduce ? 1 : .09;
      it.x += (it.tx - it.x) * k; it.y += (it.ty - it.y) * k;
      it.s.style.setProperty('--gx', it.x.toFixed(1) + '%'); it.s.style.setProperty('--gy', it.y.toFixed(1) + '%');
    }
    requestAnimationFrame(tick);
  }
  function scan(root) { (root.querySelectorAll ? root.querySelectorAll(SEL) : []).forEach(add); if (root.matches && root.matches(SEL)) add(root); }
  function start() { scan(document); new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) scan(n); }); }); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
