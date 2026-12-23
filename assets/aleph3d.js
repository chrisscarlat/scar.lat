/* Aleph Alpha home tile: the mark as a thick white 3D object on black, slowly spinning and turning toward the cursor.
   Layers of the same SVG stacked in depth (no library). */
(function () {
  var VB = "26.10 23.53 97.82 102.94", PATHS = ["M34.67 106.43l-5.55-13.55C36.33 89.92 41 82.98 41 75.18s-4.71-14.82-11.99-17.75l5.46-13.59c12.86 5.17 21.18 17.47 21.18 31.34s-8.23 26.04-20.97 31.26z", "M57.6 123.55l-8.68-11.8a45.59 45.59 0 0 0 8.61-8.27l11.44 9.14c-3.3 4.13-7.12 7.8-11.38 10.93z", "M82.23 75.17c0-18.95-9.21-37.04-24.64-48.39l-8.68 11.8c11.69 8.6 18.67 22.27 18.67 36.59 0 19.01 9.15 37.1 24.48 48.38l8.68-11.8c-11.6-8.53-18.52-22.21-18.52-36.58z", "M92.08 46.94l-11.46-9.12c3.44-4.32 7.45-8.15 11.93-11.38l8.57 11.88a45.268 45.268 0 0 0-9.03 8.62z", "M115.03 106.52c-12.36-5.51-20.35-17.82-20.35-31.35s7.86-25.63 20.02-31.2l6.11 13.32c-6.97 3.2-11.48 10.22-11.48 17.89s4.58 14.81 11.67 17.97l-5.97 13.38z"];
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var stages = [], mx = 0, my = 0, seen = 0, raf = 0;

  function svg(fill) {
    return '<svg viewBox="' + VB + '" aria-hidden="true"><g fill="' + fill + '">' + PATHS.map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</g></svg>';
  }
  function mount(img) {
    var box = img.parentElement;
    if (!box || box.querySelector('.a3d')) return;
    box.style.position = 'relative'; box.style.background = '#000';
    img.style.opacity = '0';
    var st = document.createElement('div'); st.className = 'a3d'; st.setAttribute('aria-hidden', 'true');
    var m = document.createElement('div'); m.className = 'a3d-m';
    var N = 30, h = '';
    for (var i = 0; i < N; i++) {
      var edge = i === 0 || i === N - 1;
      h += '<div class="a3d-l" data-i="' + i + '">' + svg(edge ? '#fff' : (i % 2 ? '#cfcfcf' : '#e6e6e6')) + '</div>';
    }
    m.innerHTML = h; st.appendChild(m); box.appendChild(st);
    var o = { box: box, st: st, m: m, layers: m.children, yaw: 0, ox: 0, oy: 0, on: true, w: 0 };
    stages.push(o);
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { o.on = e[0].isIntersecting; }).observe(box);
    layout(o); start();
  }
  function layout(o) {
    var w = o.box.getBoundingClientRect().width || 222; if (o.w === w) return; o.w = w;
    var depth = w * 0.56 * 0.12;                       /* as thick as the strokes of the mark */
    var n = o.layers.length;
    for (var i = 0; i < n; i++) o.layers[i].style.transform = 'translateZ(' + ((i / (n - 1) - .5) * depth).toFixed(2) + 'px)';
    o.st.style.perspective = (w * 3.2) + 'px';
  }
  function tick(t) {
    raf = requestAnimationFrame(tick);
    var calm = seen && t - seen > 3500, k = calm ? 0 : 1;   /* cursor quiet for 3.5 s: back to the slow spin */
    stages.forEach(function (o) {
      if (!o.on) return;
      layout(o);
      var r = o.box.getBoundingClientRect();
      var dx = Math.max(-1.4, Math.min(1.4, (mx - (r.left + r.width / 2)) / (innerWidth * .45)));
      var dy = Math.max(-1.4, Math.min(1.4, (my - (r.top + r.height / 2)) / (innerHeight * .45)));
      o.fk = (o.fk || 0) + (k - (o.fk || 0)) * .05;                      /* how much it faces the cursor */
      var spin = (t * .012) % 360;                                     /* ~12 deg per second */
      var ty = spin * (1 - o.fk) + (dx * 38) * o.fk;
      var tx = (-dy * 22) * o.fk + Math.sin(t / 2600) * 6 * (1 - o.fk);
      var dyaw = ((ty - o.yaw + 540) % 360) - 180;                      /* shortest way round */
      o.yaw += dyaw * (o.fk > .5 ? .09 : 1); o.tilt = (o.tilt || 0) + (tx - (o.tilt || 0)) * .09;
      o.m.style.transform = 'rotateX(' + o.tilt.toFixed(2) + 'deg) rotateY(' + o.yaw.toFixed(2) + 'deg)';
    });
  }
  function start() {
    if (raf) return;
    if (reduce) { stages.forEach(function (o) { layout(o); o.m.style.transform = 'rotateX(-8deg) rotateY(-28deg)'; }); return; }
    raf = requestAnimationFrame(tick);
  }
  addEventListener('pointermove', function (e) { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; seen = performance.now(); }, { passive: true });

  function scan() {
    document.querySelectorAll('img').forEach(function (i) { if (/aleph-alpha\/logo-symbol-bw/.test(i.getAttribute('src') || '') && !i.dataset.a3d) { i.dataset.a3d = 1; mount(i); } });
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('DOMContentLoaded', scan); scan();
})();

/* Wide client logos get a little more size so the wall reads evenly (they sit in a square box).
   Done with a stylesheet rule per file, because the wall script rewrites inline styles. */
(function () {
  var st = document.createElement('style'); document.head.appendChild(st); var done = {};
  function fit(im) {
    var f = (im.getAttribute('src') || '').split('/').pop().split('?')[0], ar = im.naturalWidth / (im.naturalHeight || 1);
    if (!f || done[f] || ar <= 1.25) return; done[f] = 1;
    st.appendChild(document.createTextNode('.logo-item img[src$="' + f + '"]{scale:' + Math.min(1.7, 1 + (ar - 1.25) * .45).toFixed(2) + '}'));
  }
  function scan() {
    document.querySelectorAll('.logo-item img').forEach(function (im) {
      if (im.dataset.fit) return; im.dataset.fit = 1;
      if (im.complete && im.naturalWidth) fit(im); else im.addEventListener('load', function () { fit(im); }, { once: true });
    });
  }
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  addEventListener('DOMContentLoaded', scan); scan();
})();
