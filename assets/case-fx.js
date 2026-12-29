/* Case pages, two scroll effects, built with GSAP + ScrollTrigger (shared with nothing else on the page, loaded once):
   1. key-fact cards: a pinned stage, the stack rises, flips with an elastic settle into a tilted fan, the cards fly off one by one.
   2. elastic pull to the next case: scrolling past the end raises a panel in the next case's colour whose top edge stretches like a drop.
   Approach of 1 after Abir Biswas (https://codepen.io/a6ir/pen/zxwxXZE), of 2 after Enrichr-Dev (https://codepen.io/Enrichr-Dev/pen/vExvabr). */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* arriving through a pull: the page rises from below over the colour of the panel and settles with an elastic curve */
  var root = document.documentElement;
  if (root.classList.contains('fx-arrive')) {
    try { sessionStorage.removeItem('scar-arrive'); } catch (e) {}
    var clear = function () { root.classList.remove('fx-arrive'); root.style.background = ''; };
    if (reduce || !window.gsap) clear();
    else {
      var m = document.querySelector('main');
      gsap.set(m, { y: innerHeight });
      root.classList.remove('fx-arrive');
      gsap.to(m, { y: 0, duration: 1.4, ease: 'elastic.out(1,0.6)', clearProps: 'transform', onComplete: function () { root.style.background = ''; } });
    }
  }
  if (reduce) return;                       /* static row of cards, plain Next case link */
  gsap.registerPlugin(ScrollTrigger);
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- 1. cards ---------- */
  var sec = document.querySelector('[data-cards]');
  if (false && sec) (function () { /* replaced by the swipe carousel in case.js */
    var front = sec.querySelector('.cs3-front'), list = sec.querySelector('.cs3-list'), cards = [].slice.call(list.children);
    var n = cards.length; if (n < 2) return;
    sec.classList.add('on');
    var fw = document.createElement('div'); fw.className = 'cs3-front-w'; front.parentNode.insertBefore(fw, front); fw.appendChild(front); front.removeAttribute('aria-hidden');
    var TILT = [-9, 7, -4, 10, -7], FLY = [-46, 52, -40, 48, -55];
    var inner = cards.map(function (li) { return li.firstElementChild; });
    gsap.set(inner, { rotationY: -180 });
    gsap.set(front, { rotationY: 0 });
    var flipped = false;
    function flip(to) {
      if (to === flipped) return; flipped = to;
      gsap.to(inner, { rotationY: to ? 0 : -180, rotationZ: function (i) { return to ? TILT[i % TILT.length] : 0; }, duration: 1.1, ease: 'elastic.out(1,0.5)', overwrite: true, stagger: { each: .04, from: 'end' } });
      gsap.to(front, { rotationY: to ? 180 : 0, duration: .9, ease: 'power3.out', overwrite: true });
    }
    var E_END = .22, FLIP_AT = .38, D_START = .58;
    function render(p) {
      var vh = innerHeight, e = clamp(p / E_END, 0, 1), ee = 1 - Math.pow(1 - e, 3);
      var all = [fw].concat(cards);
      all.forEach(function (el, k) {
        var y = (1 - ee) * vh * .7 + (k ? 0 : 0), rz = 0, op = 1;
        if (k > 0) {                                  /* dismiss: the top card first */
          var order = n - k;                          /* last card is on top, leaves first */
          var d = clamp((p - D_START) / (1 - D_START) * n - order, 0, 1);
          y += -d * vh * 1.35; rz = d * FLY[(k - 1) % FLY.length]; op = 1 - clamp((d - .6) / .4, 0, 1);
        } else if (p > FLIP_AT) op = 1;
        gsap.set(el, { y: y, rotation: rz, autoAlpha: op });
      });
      sec.querySelector('.cs3-h').style.opacity = String(1 - clamp((p - D_START) / .15, 0, 1) * 1);
      flip(p >= FLIP_AT);
    }
    ScrollTrigger.create({
      trigger: sec, start: 'top top', end: function () { return '+=' + Math.round(innerHeight * (3 + n * .8)); },
      pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: function (self) { render(self.progress); }, onRefresh: function (self) { render(self.progress); }
    });
    render(0);
  })();

  /* ---------- 2. elastic pull: down the page to the next case, up the page back to where you came from ---------- */
  var end = document.querySelector('[data-end]');
  var FROM = null;
  try { FROM = JSON.parse(sessionStorage.getItem('scar-from') || 'null'); } catch (e) {}
  if (FROM && FROM.next !== location.pathname) FROM = null;

  /* elastic-out with the curve of the reference: amplitude 1.2, period 0.3 */
  var EA = 1.2, EP = .3, E3 = EP / (2 * Math.PI) * Math.asin(1 / EA), E2 = 2 * Math.PI / EP;
  var elasticOut = function (t) { return t === 0 ? 0 : t === 1 ? 1 : EA * Math.pow(2, -10 * t) * Math.sin((t - E3) * E2) + 1; };
  var vh = innerHeight; addEventListener('resize', function () { vh = innerHeight; });
  var busy = false;
  var atBottom = function () { return Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2; };
  var atTop = function () { return scrollY <= 0; };

  /* One pull. dir = 1: panel rises from the bottom (scroll down). dir = -1: panel drops from the top (scroll up). */
  function makePull(panel, dir, atEdge, go) {
    var path = panel.querySelector('path'), body = panel.querySelector('.cs-panel-body');
    var E = { pull: 0, s: 0, v: 0 }, W = 1000, THR = .3, timer = 0, touchY = null, loop = 0;
    function draw() {
      var rise = E.pull, s = E.s, k = 160, m = Math.min(k + 140, s);
      panel.style.transform = 'translate3d(0,' + (dir * (vh - rise)) + 'px,0)';
      /* dir 1: sides at the bottom of the svg, the middle runs up. dir -1: the svg is flipped, so the middle runs down. */
      path.setAttribute('d', 'M0,' + k + ' L' + W + ',' + k + ' C' + W + ',' + k + ' ' + (W * .78) + ',' + (k - m) + ' ' + (W / 2) + ',' + (k - m) + ' C' + (W * .22) + ',' + (k - m) + ' 0,' + k + ' 0,' + k + ' Z');
      body.style.pointerEvents = rise > vh * .6 ? 'auto' : 'none';
    }
    function tick() {
      var target = E.pull > 0 ? Math.min(240, E.pull * .5 + 12) : 0;
      E.v += (target - E.s) * .16; E.v *= .8; E.s += E.v; draw();
      if (E.pull > .5 || Math.abs(E.v) > .05 || Math.abs(E.s - target) > .5) loop = requestAnimationFrame(tick); else { loop = 0; E.s = 0; E.pull = 0; draw(); }
    }
    function run() { if (!loop) loop = requestAnimationFrame(tick); }
    function release() {
      if (busy) return;
      if (E.pull > vh * THR) return commit();
      gsap.killTweensOf(E);
      var from = E.pull, o = { t: 0 };
      gsap.to(o, { t: 1, duration: 1.3, ease: elasticOut, onUpdate: function () { E.pull = Math.max(0, from * (1 - o.t)); run(); }, onComplete: function () { E.pull = 0; run(); } });
    }
    function commit() {
      busy = true; gsap.killTweensOf(E);
      var from = E.pull, to = vh + 40, o = { t: 0 };
      gsap.to(o, { t: 1, duration: .45, ease: 'power3.in', onUpdate: function () { E.pull = from + (to - from) * o.t; E.s = E.s * (1 - o.t); run(); }, onComplete: function () { E.s = 0; draw(); go(); } });
    }
    function add(d) { if (busy) return; gsap.killTweensOf(E); E.pull = clamp(E.pull + d, 0, vh * .95); run(); clearTimeout(timer); timer = setTimeout(release, 140); }
    /* dir 1 wants deltaY > 0 at the bottom; dir -1 wants deltaY < 0 at the top */
    addEventListener('wheel', function (e) {
      if (busy) { e.preventDefault(); return; }
      var d = e.deltaY * dir;
      if (d > 0 && atEdge()) { e.preventDefault(); add(d * .55); }
      else if (E.pull > 0 && d < 0) { e.preventDefault(); add(d * .9); }
    }, { passive: false });
    addEventListener('touchstart', function (e) { touchY = atEdge() ? e.touches[0].clientY : null; }, { passive: true });
    addEventListener('touchmove', function (e) {
      var y = e.touches[0].clientY;
      if (touchY === null) { if (atEdge()) touchY = y; return; }
      var d = (touchY - y) * dir; touchY = y;
      if (d > 0 || E.pull > 0) { if (e.cancelable) e.preventDefault(); add(d * 1.1); }
    }, { passive: false });
    addEventListener('touchend', function () { if (touchY !== null || E.pull > 0) { clearTimeout(timer); release(); } touchY = null; });
    /* at the end, the arrow-down key goes on as well (a fresh press, not one that is still held from scrolling) */
    if (dir === 1) addEventListener('keydown', function (e) { if (e.key === 'ArrowDown' && !e.repeat && !busy && atEdge() && !(e.target.closest && e.target.closest('input, textarea, select, [role="menu"]'))) { e.preventDefault(); commit(); } });
    addEventListener('pageshow', function (e) { if (e.persisted) { busy = false; E.pull = 0; E.s = 0; draw(); } });
    draw();
  }

  /* tapping the next case is the same step as scrolling into it */
  document.addEventListener('click', function (e) { var k = e.target.closest && e.target.closest('.cs-keep a'); if (!k || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); location.replace(k.href); });
  if (end) {
    var panel = end.querySelector('.cs-panel'), next = end.getAttribute('data-next');
    end.classList.add('on'); document.body.classList.add('fx-end');
    makePull(panel, 1, atBottom, function () {
      try {
        sessionStorage.setItem('scar-from', JSON.stringify({ u: location.pathname, next: next, n: end.dataset.curName, c: end.dataset.curC, t: end.dataset.curT, f: end.dataset.curF }));
        sessionStorage.setItem('scar-arrive', JSON.stringify({ p: next, c: end.dataset.nextC }));
      } catch (e) {}
      location.replace(next); /* not a new step in the history: Back leaves the cases, not one by one */
    });
  }
  if (FROM) {
    var top = document.createElement('div');
    top.className = 'cs-panel cs-ptop'; top.setAttribute('aria-hidden', 'true');
    top.style.cssText = '--nc:' + FROM.c + ';--nt:' + FROM.t + (FROM.f ? ';--nf:' + FROM.f : '');
    top.innerHTML = '<svg class="cs-panel-edge" viewBox="0 0 1000 160" preserveAspectRatio="none"><path d=""/></svg><div class="cs-panel-body"><small>Previous case</small><b></b></div>';
    top.querySelector('b').textContent = FROM.n;
    document.body.appendChild(top);
    document.body.classList.add('fx-end');
    makePull(top, -1, atTop, function () {
      try { sessionStorage.removeItem('scar-from'); sessionStorage.setItem('scar-arrive', JSON.stringify({ p: FROM.u, c: FROM.c })); } catch (e) {}
      location.replace(FROM.u);
    });
  }
})();
