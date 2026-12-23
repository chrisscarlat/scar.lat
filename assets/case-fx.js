/* Case pages, two scroll effects, built with GSAP + ScrollTrigger (shared with nothing else on the page, loaded once):
   1. key-fact cards: a pinned stage, the stack rises, flips with an elastic settle into a tilted fan, the cards fly off one by one.
   2. elastic pull to the next case: scrolling past the end raises a panel in the next case's colour whose top edge stretches like a drop.
   Approach of 1 after Abir Biswas (https://codepen.io/a6ir/pen/zxwxXZE), of 2 after Enrichr-Dev (https://codepen.io/Enrichr-Dev/pen/vExvabr). */
(function () {
  'use strict';
  if (!window.gsap || !window.ScrollTrigger) return;
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;                       /* static row of cards, plain Next case link */
  gsap.registerPlugin(ScrollTrigger);
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- 1. cards ---------- */
  var sec = document.querySelector('[data-cards]');
  if (sec) (function () {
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

  /* ---------- 2. elastic pull to the next case ---------- */
  var end = document.querySelector('[data-end]');
  if (end) (function () {
    var panel = end.querySelector('.cs-panel'), path = panel.querySelector('path'), next = end.getAttribute('data-next');
    end.classList.add('on'); document.body.classList.add('fx-end');
    var W = 1000, E = { pull: 0, s: 0, v: 0 }, vh = innerHeight, THR = .3, busy = false, lastWheel = 0, timer = 0, touchY = null, loop = 0;
    /* elastic-out with the curve of the reference: amplitude 1.2, period 0.3 */
    var EA = 1.2, EP = .3, E3 = EP / (2 * Math.PI) * Math.asin(1 / EA), E2 = 2 * Math.PI / EP;
    var elasticOut = function (t) { return t === 0 ? 0 : t === 1 ? 1 : EA * Math.pow(2, -10 * t) * Math.sin((t - E3) * E2) + 1; };
    function draw() {
      var rise = E.pull, s = E.s;                                  /* rise: px the panel covers; s: how far the middle runs ahead */
      panel.style.transform = 'translate3d(0,' + (vh - rise) + 'px,0)';
      var k = 160, y = k - 0;                                      /* svg is 160px tall, sides at its bottom */
      var m = Math.min(k + 140, s);                                /* middle peak above the sides */
      path.setAttribute('d', 'M0,' + k + ' L' + W + ',' + k + ' L' + W + ',' + k + ' C' + W + ',' + k + ' ' + (W * .78) + ',' + (k - m) + ' ' + (W / 2) + ',' + (k - m) + ' C' + (W * .22) + ',' + (k - m) + ' 0,' + k + ' 0,' + k + ' Z');
      panel.querySelector('.cs-panel-body').style.pointerEvents = rise > vh * .6 ? 'auto' : 'none';
    }
    function tick() {                                              /* the middle follows the pull with a spring, so it wobbles */
      var target = E.pull > 0 ? Math.min(160 + 80, E.pull * .5 + 12) : 0;
      E.v += (target - E.s) * .16; E.v *= .8; E.s += E.v; draw();
      if (E.pull > .5 || Math.abs(E.v) > .05 || Math.abs(E.s - target) > .5) loop = requestAnimationFrame(tick); else { loop = 0; E.s = 0; E.pull = 0; draw(); }
    }
    function run() { if (!loop) loop = requestAnimationFrame(tick); }
    function atEnd() { return Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2; }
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
      gsap.to(o, { t: 1, duration: .45, ease: 'power3.in', onUpdate: function () { E.pull = from + (to - from) * o.t; E.s = E.s * (1 - o.t); run(); },
        onComplete: function () { E.s = 0; draw(); location.assign(next); } });
    }
    function add(d) { if (busy) return; gsap.killTweensOf(E); E.pull = clamp(E.pull + d, 0, vh * .95); run(); clearTimeout(timer); timer = setTimeout(release, 140); }
    addEventListener('wheel', function (e) {
      if (busy) { e.preventDefault(); return; }
      if (e.deltaY > 0 && atEnd()) { e.preventDefault(); add(e.deltaY * .55); }
      else if (E.pull > 0 && e.deltaY < 0) { e.preventDefault(); add(e.deltaY * .9); }
    }, { passive: false });
    addEventListener('touchstart', function (e) { touchY = atEnd() ? e.touches[0].clientY : null; }, { passive: true });
    addEventListener('touchmove', function (e) {
      var y = e.touches[0].clientY;
      if (touchY === null) { if (atEnd()) touchY = y; return; }
      var d = touchY - y; touchY = y;
      if (d > 0 || E.pull > 0) { if (e.cancelable) e.preventDefault(); add(d * 1.1); }
    }, { passive: false });
    addEventListener('touchend', function () { if (touchY !== null || E.pull > 0) { clearTimeout(timer); release(); } touchY = null; });
    addEventListener('resize', function () { vh = innerHeight; draw(); });
    addEventListener('pageshow', function (e) { if (e.persisted) { busy = false; E.pull = 0; E.s = 0; draw(); } });
    draw();
  })();
})();
