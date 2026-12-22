var RV_PLAY='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l12-7.5z"/></svg>',RV_PAUSE='<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg>',RV_REPLAY='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5"/></svg>';
/* Brand reveal: plays a brand's identity as a ~30 s sequence, flat and full width.
   Data-driven: one JSON config per brand (assets/brands/<slug>.json). Web Animations API only, no libraries.
   Usage: ScarReveal.mount(hostElement, '/assets/brands/aleph-alpha.json', { short: false })
          ScarReveal.trace(element, '/assets/brands/aleph-alpha.json')   (light hover outline)
          ScarReveal.wipes(containerElement, cfg)                         (mark-shaped section transitions) */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  var RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(.7,0,.2,1)', OUT = 'cubic-bezier(.16,1,.3,1)', SPR = 'cubic-bezier(.34,1.56,.64,1)', IN = 'cubic-bezier(.7,0,.9,.4)';
  var cache = {};
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function $(t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; }
  function load(url) { return cache[url] || (cache[url] = fetch(url).then(function (r) { return r.json(); })); }
  function prim(cfg) { return (cfg.colors.filter(function (c) { return c.role === 'primary'; })[0] || cfg.colors[0]).hex; }
  // a lighter, more delicate version of a colour, leaning towards white (hover on the logos page)
  function tint(hex, k) { var n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(v + (255 - v) * k); }); return '#' + c.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function dark(cfg) { if (cfg.dark) return cfg.dark; var c = cfg.colors.filter(function (c) { return c.role === 'dark'; })[0]; return c ? c.hex : '#111'; }
  function markSVG(cfg, cls, extra) {
    var m = cfg.mark;
    var defs = cfg.gradient ? '<defs><linearGradient id="rv-gr" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="' + cfg.gradient.from + '"/><stop offset="1" stop-color="' + cfg.gradient.to + '"/></linearGradient></defs>' : '';
    return '<svg class="' + cls + '" viewBox="' + m.viewBox + '" aria-hidden="true" focusable="false">' + defs +
      m.paths.map(function (d, i) { return '<path data-i="' + i + '" pathLength="1" d="' + d + '"/>'; }).join('') + (extra || '') + '</svg>';
  }

  /* ---------- the sequence ---------- */
  function Reveal(host, cfg, opts) {
    opts = opts || {};
    var short = !!opts.short, K = opts.speed || (short ? 0.34 : 1), IP = !!opts.inplace, P = IP ? tint(prim(cfg), .55) : prim(cfg), D = IP ? '#000' : dark(cfg);
    var G = cfg.gradient, PB = G ? 'linear-gradient(' + (G.angle || '45deg') + ',' + G.from + ',' + G.to + ')' : P, FILL = G ? 'url(#rv-gr)' : P, INK = cfg.iconInk || D;
    var stage = host.querySelector('.rv-stage');
    var tok = 0, paused = false, cur = null, started = false;
    var steps = (opts.steps || (short && !opts.full ? cfg.short : cfg.steps)).slice();
    var T = function (ms) { return Math.max(40, ms * K); };

    function A(e, kf, o) {
      var a = e.animate(kf, Object.assign({ duration: 600, easing: EASE, fill: 'both' }, o || {}));
      if (paused) a.pause();
      return a.finished;
    }
    function wait(ms) { var a = stage.animate([{ opacity: 1 }, { opacity: 1 }], { duration: ms }); if (paused) a.pause(); return a.finished; }
    function scene(bg, cls) { var s = $('div', 'rv-sc ' + (cls || '')); s.style.background = IP ? 'transparent' : bg; return s; }
    // put a new scene on top, run its entry motion, then drop the old one (a cut on motion, never a fade)
    async function enter(s, kf, o) {
      var old = cur; stage.appendChild(s); cur = s;
      if (kf) await A(s, kf, o);
      if (old && old.parentNode) old.remove();
    }
    // layer revealed by a slanted edge travelling left to right; returns when done
    function diag(layer, ms, shadow) {
      var f = []; for (var i = 0; i <= 10; i++) { var x = -12 + 124 * i / 10; f.push({ clipPath: 'polygon(0 0,' + x + '% 0,' + (x - 12) + '% 100%,0 100%)' }); }
      var p = [A(layer, f, { duration: ms, easing: 'cubic-bezier(.65,0,.25,1)' })];
      if (shadow) {
        var sh = $('div', 'rv-edge'); sh.style.background = shadow; layer.parentNode.appendChild(sh);
        p.push(A(sh, [{ left: '-12%' }, { left: '112%' }], { duration: ms, easing: 'cubic-bezier(.65,0,.25,1)' }).then(function () { sh.remove(); }));
      }
      return Promise.all(p);
    }
    function markScene(bg) { var s = scene(bg, 'rv-mk'); s.innerHTML = '<div class="rv-grid"></div>' + markSVG(cfg, 'rv-mark', '<g class="rv-anc"></g>'); return s; }
    function paths(s) { return [].slice.call(s.querySelectorAll('.rv-mark > path')); }
    function ordered(s) { var p = paths(s); return (cfg.mark.draw.order || p.map(function (_, i) { return i; })).map(function (i) { return p[i]; }); }
    function ensureMark() { if (!cur || !cur.classList.contains('rv-mk')) { var s = markScene(D); stage.appendChild(s); if (cur) cur.remove(); cur = s; } return cur; }
    // deepest point inside the biggest stroke, so the close-up fills the screen
    function inner(path) {
      var b = path.getBBox(), best = null, bd = 1e9, bestR = 0, tx = b.x + b.width * cfg.mark.focus[0], ty = b.y + b.height * cfg.mark.focus[1];
      [0.12, 0.09, 0.07, 0.05, 0.035].forEach(function (rf) {
        if (best) return;
        var r = Math.min(b.width, b.height) * rf;
        for (var i = 0; i <= 28; i++) for (var j = 0; j <= 28; j++) {
          var x = b.x + b.width * i / 28, y = b.y + b.height * j / 28, ok = true;
          for (var a = 0; a < 8 && ok; a++) ok = path.isPointInFill(new DOMPoint(x + r * Math.cos(a * .785), y + r * Math.sin(a * .785)));
          if (ok && path.isPointInFill(new DOMPoint(x, y))) { var d = (x - tx) * (x - tx) + (y - ty) * (y - ty); if (d < bd) { bd = d; best = [x, y]; bestR = r; } }
        }
      });
      return best ? { x: best[0], y: best[1], r: bestR } : { x: tx, y: ty, r: Math.min(b.width, b.height) * 0.05 };
    }

    var S = {
      /* 1 construction: slanted grid, anchor points, fill in the primary colour, one stroke left as glowing outline */
      construction: async function () {
        var s = markScene(D); stage.appendChild(s); if (cur) cur.remove(); cur = s;
        var svg = s.querySelector('.rv-mark'), g = s.querySelector('.rv-anc'), ps = ordered(s);
        ps.forEach(function (p) { p.style.fill = FILL; p.style.fillOpacity = 0; p.style.stroke = 'rgba(255,255,255,.55)'; });
        paths(s).forEach(function (p) {
          var L = p.getTotalLength();
          for (var j = 0; j < 8; j++) { var pt = p.getPointAtLength(L * j / 8), c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', pt.x); c.setAttribute('cy', pt.y); c.setAttribute('r', 1.15); g.appendChild(c); }
        });
        var grid = s.querySelector('.rv-grid'), cir = null, cc = cfg.mark.circles;
        if (cc) { // construction on two sets of concentric circles, drawn all over; the shapes are where the rings overlap
          grid.style.display = 'none';
          cir = document.createElementNS(NS, 'g'); cir.setAttribute('class', 'rv-cir');
          cc.centers.forEach(function (c, k) { cc.radii.forEach(function (r) {
            var e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', c[0]); e.setAttribute('cy', c[1]); e.setAttribute('r', r); e.setAttribute('pathLength', 1);
            e.style.stroke = k ? P : 'rgba(255,255,255,.7)'; e.style.strokeDasharray = 1; e.style.strokeDashoffset = 1; cir.appendChild(e); }); });
          svg.insertBefore(cir, svg.firstChild); s.__cir = cir;
          await A(svg, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 });
          await Promise.all([].slice.call(cir.children).map(function (e, i) { return A(e, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: T(1300), delay: (i % 4) * T(170), easing: 'cubic-bezier(.5,0,.2,1)' }); }));
          await wait(T(250));
        }
        if (!cc) await Promise.all([A(grid, [{ opacity: 0, transform: 'scale(1.15)' }, { opacity: 1, transform: 'none' }], { duration: T(900), easing: OUT }),
          A(svg, [{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: T(900), easing: OUT })]);
        await Promise.all([].slice.call(g.children).map(function (c, i) { return A(c, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 260, delay: i * T(14), easing: SPR }); }));
        await wait(T(150));
        if (cir) A(cir, [{ opacity: 1 }, { opacity: .35 }], { duration: T(600) });
        for (var i = 0; i < ps.length - 1; i++) await A(ps[i], [{ fillOpacity: 0 }, { fillOpacity: 1 }], { duration: T(380), easing: OUT });
        ps[ps.length - 1].style.filter = 'drop-shadow(0 0 1.4px ' + P + ')'; ps[ps.length - 1].style.stroke = P;
        await wait(T(350));
      },
      /* 2 outline: the mark becomes a single glowing stroke drawn along its contour, each shape from its own start */
      outline: async function () {
        var s = ensureMark(), ps = ordered(s);
        s.querySelector('.rv-grid').style.opacity = opts.inplace ? 0 : .35; if (s.__cir) A(s.__cir, [{ opacity: .35 }, { opacity: 0 }], { duration: T(500) });
        ps.forEach(function (p) { p.style.stroke = P; p.style.strokeWidth = 2.4; p.style.filter = 'drop-shadow(0 0 3px ' + P + ')'; });
        var a = s.querySelector('.rv-anc'); if (a) A(a, [{ opacity: 1 }, { opacity: 0 }], { duration: T(300) });
        await Promise.all(ps.map(function (p) { return A(p, [{ fillOpacity: +getComputedStyle(p).fillOpacity || 0 }, { fillOpacity: 0 }], { duration: T(320) }); }));
        await ps.reduce(function (pr, p, i) {
          return pr.then(function () { p.style.strokeDasharray = 1; return A(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: T(620), easing: 'cubic-bezier(.5,0,.2,1)' }); });
        }, Promise.resolve());
        await wait(T(250));
      },
      /* 3 close-up: push into the big stroke until it fills the screen */
      closeup: async function () {
        var s = ensureMark(), svg = s.querySelector('.rv-mark'), ps = paths(s), big = ps[cfg.mark.wipePath || 0];
        var pt = inner(big), vb = cfg.mark.viewBox.split(' ').map(Number);
        var ox = (pt.x - vb[0]) / vb[2] * 100, oy = (pt.y - vb[1]) / vb[3] * 100;
        svg.style.transformOrigin = ox + '% ' + oy + '%';
        var pxu = svg.getBoundingClientRect().height / vb[3], diag_ = Math.hypot(stage.clientWidth, stage.clientHeight) / 2;
        var sc = Math.max(8, diag_ / (pt.r * pxu)) * 1.12;
        s.style.overflow = 'hidden'; // the zoom stays inside the frame
        ps.forEach(function (p) { p.style.fill = FILL; });
        await Promise.all(ps.map(function (p) { return A(p, [{ fillOpacity: +getComputedStyle(p).fillOpacity || 0 }, { fillOpacity: 1 }], { duration: T(350) }); }));
        await A(svg, [{ transform: 'scale(1)', filter: 'blur(0)' }, { transform: 'scale(' + sc + ')', filter: 'blur(2px)' }], { duration: T(1100), easing: IN });
        s.style.background = PB; // the frame is now the primary colour
      },
      /* 4 icon: the mark settles in a rounded app-icon square with a soft overshoot, a shadow copy snaps clean */
      icon: async function () {
        var s = scene(D, 'rv-ic');
        s.innerHTML = '<div class="rv-grid" style="opacity:.25"></div><div class="rv-icon" style="background:' + PB + (IP ? ';box-shadow:0 0 60px ' + P + '55' : '') + '"><div class="rv-ish">' + markSVG(cfg, 'rv-mark', '').replace('<svg', '<svg style="fill:' + INK + '"') + '</div>' + markSVG(cfg, 'rv-mark', '').replace('<svg', '<svg style="fill:' + INK + '"') + '</div>';
        var icon = s.querySelector('.rv-icon'), sh = s.querySelector('.rv-ish');
        sh.querySelector('svg').style.fill = 'rgba(36,37,41,.35)';
        var big = Math.max(stage.clientWidth, stage.clientHeight) / (stage.clientHeight * .3) * 1.4;
        icon.style.transform = 'scale(' + big + ')'; icon.style.borderRadius = '0';
        var old = cur; stage.appendChild(s); cur = s;
        var a = [A(icon, [{ transform: 'scale(' + big + ')', borderRadius: '0%' }, { transform: 'scale(1)', borderRadius: '22%' }], { duration: T(900), easing: SPR })];
        if (old) setTimeout(function () { if (old.parentNode) old.remove(); }, T(60));
        await Promise.all(a);
        await A(sh, [{ transform: 'translate(7%,7%)' }, { transform: 'translate(0,0)' }], { duration: T(420), easing: OUT });
        sh.style.opacity = 0;
        await wait(T(500));
      },
      /* 8 wipe: a diagonal band in the primary colour sweeps across and reveals the tagline in large type on dark */
      wipe: async function () {
        var s = scene(D, 'rv-tg');
        s.innerHTML = '<div class="rv-big" style="color:#fff">' + esc(cfg.tagline) + '</div>';
        var t = s.querySelector('.rv-big'), band = $('div', 'rv-band'); band.style.background = P; s.appendChild(band);
        t.style.clipPath = 'polygon(0 0,-12% 0,-24% 100%,0 100%)';
        var old = cur; stage.appendChild(s); cur = s;
        var f = []; for (var i = 0; i <= 10; i++) { var x = -12 + 124 * i / 10; f.push({ clipPath: 'polygon(0 0,' + x + '% 0,' + (x - 12) + '% 100%,0 100%)' }); }
        await Promise.all([A(t, f, { duration: T(1100), easing: 'cubic-bezier(.65,0,.25,1)' }), A(band, [{ left: '-12%' }, { left: '112%' }], { duration: T(1100), easing: 'cubic-bezier(.65,0,.25,1)' })]);
        if (old) old.remove(); band.remove();
        await wait(T(900));
      },
      /* 9 palette: three diagonal stripes, then names and values fade in */
      palette: async function () {
        var s = scene('#161616', 'rv-pal');
        var cols = cfg.colors.slice(0, 3), h = '<div class="rv-stripes">';
        cols.forEach(function (c) {
          var light = c.hex.toUpperCase() === '#FFFFFF' || c.hex.toUpperCase() === P.toUpperCase();
          h += '<div class="rv-stripe" style="background:' + c.hex + ';color:' + (light ? D : '#fff') + '"><div class="rv-sin"><b>' + esc(c.name) + '</b><span>HEX ' + esc(c.hex) + '</span><span>RGB ' + esc(c.rgb) + '</span><span>CMYK ' + esc(c.cmyk) + '</span></div></div>';
        });
        s.innerHTML = h + '</div>';
        var old = cur; stage.appendChild(s); cur = s;
        var st = [].slice.call(s.querySelectorAll('.rv-stripe')), ins = [].slice.call(s.querySelectorAll('.rv-sin'));
        ins.forEach(function (e) { e.style.opacity = 0; });
        await Promise.all(st.map(function (e, i) { return A(e, [{ transform: 'translateY(120%)' }, { transform: 'none' }], { duration: T(800), delay: i * T(140), easing: OUT }); }));
        if (old) old.remove();
        await Promise.all(ins.map(function (e, i) { return A(e, [{ opacity: 0, translate: '0 14px' }, { opacity: 1, translate: '0 0' }], { duration: T(500), delay: i * T(120), easing: OUT }); }));
        await wait(T(900));
      },
      /* 10 palette exit: the white stripe sweeps over the others until the screen is white */
      paletteExit: async function () {
        var s = cur, w = $('div', 'rv-sweep'); w.style.background = '#fff'; s.appendChild(w);
        await A(w, [{ transform: 'translateX(100%) skewX(-12deg)' }, { transform: 'translateX(0) skewX(-12deg)' }], { duration: T(800), easing: 'cubic-bezier(.65,0,.25,1)' });
        s.innerHTML = ''; s.style.background = '#fff'; s.className = 'rv-sc';
      },
      /* 11 typography: font name rises letter by letter from a masked baseline, then the weight specimen */
      type: async function () {
        var s = scene('#fff', 'rv-ty'), f = cfg.font;
        s.style.color = IP ? '#fff' : D; s.style.fontFamily = f.stack;
        s.innerHTML = '<div class="rv-fname" aria-hidden="false">' + f.name.split('').map(function (c) { return '<span class="rv-m"><i>' + esc(c) + '</i></span>'; }).join('') + '</div>' +
          '<ul class="rv-wts">' + f.weights.map(function (w) { return '<li><span style="font-weight:' + w[1] + '">Aa European Sovereign AI</span><small>' + esc(w[0]) + '</small></li>'; }).join('') + '</ul>';
        var old = cur; if (old && old.parentNode) { s.style.opacity = 1; } stage.appendChild(s); cur = s; if (old) old.remove();
        var ls = [].slice.call(s.querySelectorAll('.rv-m i')), li = [].slice.call(s.querySelectorAll('.rv-wts li'));
        li.forEach(function (e) { e.style.opacity = 0; });
        await Promise.all(ls.map(function (e, i) { return A(e, [{ transform: 'translateY(105%)' }, { transform: 'none' }], { duration: T(700), delay: i * T(60), easing: OUT }); }));
        await Promise.all(li.map(function (e, i) { return A(e, [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: T(500), delay: i * T(110), easing: OUT }); }));
        await wait(T(1100));
      },
      /* 12 tagline: dark type on white; a soft diagonal shadow sweeps across and the screen inverts */
      tagline: async function () {
        var s = scene('#fff', 'rv-tl'), f = cfg.font;
        s.style.fontFamily = f.stack;
        s.innerHTML = '<div class="rv-big" style="color:' + (IP ? '#fff' : D) + '">' + esc(cfg.tagline) + '</div><div class="rv-inv" style="background:' + (IP ? P : D) + '"><div class="rv-big" style="color:' + (IP ? '#000' : '#fff') + '">' + esc(cfg.tagline) + '</div></div>';
        var inv = s.querySelector('.rv-inv'); inv.style.clipPath = 'polygon(0 0,-12% 0,-24% 100%,0 100%)';
        var old = cur; stage.appendChild(s); cur = s;
        await A(s, [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: T(700), easing: OUT });
        if (old) old.remove();
        await wait(T(700));
        await diag(inv, T(1100), 'linear-gradient(90deg,transparent,rgba(0,0,0,.28),transparent)');
        await wait(T(800));
      },
      /* 13 phone: flat phone with the brand's real screens, scrolling, a diagonal glow in the primary colour passes */
      phone: async function () {
        var scr = (cfg.phone && cfg.phone.screens) || []; if (!scr.length) return;
        var s = scene(D, 'rv-ph');
        s.innerHTML = '<div class="rv-phone"><div class="rv-scr">' + scr.map(function (u) { return '<img src="' + esc(u) + '" alt="">'; }).join('') + '</div></div>';
        var old = cur; stage.appendChild(s); cur = s;
        await A(s.querySelector('.rv-phone'), [{ transform: 'translateY(110%)' }, { transform: 'none' }], { duration: T(800), easing: OUT });
        if (old) old.remove();
        var sc = s.querySelector('.rv-scr'), dy = sc.scrollHeight - sc.parentNode.clientHeight, glow = $('div', 'rv-glow'); glow.style.background = 'linear-gradient(100deg,transparent 30%,' + P + '66 50%,transparent 70%)'; s.appendChild(glow);
        await Promise.all([A(sc, [{ transform: 'none' }, { transform: 'translateY(-' + Math.max(0, dy) + 'px)' }], { duration: T(2600), easing: 'cubic-bezier(.45,0,.3,1)' }), A(glow, [{ transform: 'translateX(-100%)' }, { transform: 'translateX(100%)' }], { duration: T(1800), delay: T(500), easing: 'linear' })]);
        glow.remove(); await wait(T(300));
      },
      /* 16 pattern: fast zoom with blur into the mark repeated in two rows, the top row in negative */
      pattern: async function () {
        var s = scene(PB, 'rv-pt'), n = 7;
        function row(neg) {
          var r = '<div class="rv-row ' + (neg ? 'neg' : '') + '" style="background:' + (neg ? D : PB) + '"><div class="rv-rt">';
          for (var i = 0; i < n * 2; i++) r += markSVG(cfg, 'rv-pm', '').replace('<svg', '<svg style="fill:' + (neg ? FILL : D) + '"');
          return r + '</div></div>';
        }
        s.innerHTML = row(true) + row(false);
        var old = cur; stage.appendChild(s); cur = s;
        await A(s, [{ transform: 'scale(5)', filter: 'blur(14px)' }, { transform: 'scale(1)', filter: 'blur(0)' }], { duration: T(900), easing: OUT });
        if (old) old.remove();
        var rs = s.querySelectorAll('.rv-rt');
        await Promise.all([A(rs[0], [{ transform: 'translateX(0)' }, { transform: 'translateX(-14.28%)' }], { duration: T(2200), easing: 'linear' }), A(rs[1], [{ transform: 'translateX(-14.28%)' }, { transform: 'translateX(0)' }], { duration: T(2200), easing: 'linear' })]);
      },
      /* 17 brand board: pull back to a wide grid of tiles showing the work, drifting slowly sideways */
      board: async function () {
        if (!cfg.board || !cfg.board.length) return;
        var s = scene('#fff', 'rv-bd');
        s.innerHTML = '<div class="rv-strip">' + cfg.board.concat(cfg.board).map(function (b, i) { return '<div class="rv-tile"><img loading="lazy" src="' + esc(b.src) + '" alt="' + esc(b.alt) + '"></div>'; }).join('') + '</div>';
        var old = cur; stage.appendChild(s); cur = s;
        await A(s, [{ transform: 'scale(2.6)', filter: 'blur(10px)' }, { transform: 'scale(1)', filter: 'blur(0)' }], { duration: T(1000), easing: OUT });
        if (old) old.remove();
        var st = s.querySelector('.rv-strip');
        await A(st, [{ transform: 'translateX(0)' }, { transform: 'translateX(-30%)' }], { duration: T(3600), easing: 'linear' });
      },
      /* 18 hero: zoom into one tile until it fills the screen */
      hero: async function () {
        if (!cfg.hero) return;
        var s = scene('#fff', 'rv-hr');
        s.innerHTML = '<img src="' + esc(cfg.hero.image) + '" alt="' + esc(cfg.hero.alt || '') + '">';
        var old = cur; stage.appendChild(s); cur = s;
        await A(s.firstChild, [{ clipPath: 'inset(32% 36% 32% 36%)', transform: 'scale(1.5)' }, { clipPath: 'inset(0)', transform: 'scale(1)' }], { duration: T(1200), easing: OUT });
        if (old) old.remove();
        await wait(T(1000));
      },
      /* 19 mark: dark on the primary colour; a light sweep turns it to the primary colour on dark, with a little depth */
      mark: async function () {
        var s = scene(PB, 'rv-fin');
        function lay(bg, fg) { return '<div class="rv-lay" style="background:' + bg + '">' + markSVG(cfg, 'rv-mark rv-3d', '').replace('<svg', '<svg style="fill:' + fg + '"') + '</div>'; }
        s.innerHTML = lay(PB, INK) + lay(D, FILL);
        var top = s.lastChild; top.style.clipPath = 'polygon(0 0,-12% 0,-24% 100%,0 100%)';
        var old = cur; stage.appendChild(s); cur = s;
        await A(s, [{ transform: 'scale(1.6)', filter: 'blur(8px)' }, { transform: 'none', filter: 'blur(0)' }], { duration: T(700), easing: OUT });
        if (old) old.remove();
        await wait(T(500));
        await diag(top, T(1000), 'linear-gradient(90deg,transparent,rgba(255,255,255,.55),transparent)');
        await wait(T(600));
      },
      /* 20 end card: wordmark in the primary colour, tagline small, the mark's stroke pattern drawn across the bottom */
      end: async function () {
        var s = scene(D, 'rv-end'); s.style.fontFamily = cfg.font.stack;
        var row = ''; for (var i = 0; i < 9; i++) row += markSVG(cfg, 'rv-em', '');
        s.innerHTML = '<div class="rv-wm" style="color:' + P + '">' + esc(cfg.name) + '</div><p class="rv-sub">' + esc(cfg.tagline) + (cfg.url ? ' &nbsp;·&nbsp; ' + esc(cfg.url) : '') + '</p><div class="rv-frieze" style="color:' + P + '">' + row + '</div>';
        var old = cur; stage.appendChild(s); cur = s;
        var wm = s.querySelector('.rv-wm'), sub = s.querySelector('.rv-sub'), ps = [].slice.call(s.querySelectorAll('.rv-em path'));
        ps.forEach(function (p) { p.style.strokeDasharray = 1; p.style.strokeDashoffset = 1; });
        await A(wm, [{ transform: 'translateY(40%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: T(800), easing: OUT });
        if (old) old.remove();
        A(sub, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: T(600), easing: OUT });
        await Promise.all(ps.map(function (p, i) { return A(p, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: T(900), delay: Math.floor(i / 5) * T(120), easing: 'cubic-bezier(.5,0,.2,1)' }); }));
      }
    };

    async function run() {
      var my = ++tok; stage.innerHTML = ''; cur = null; setUI('playing');
      try {
        for (var i = 0; i < steps.length; i++) { if (my !== tok) return; var f = S[steps[i]]; if (f) await f(); }
        if (my === tok) { setUI('done'); if (opts.onDone) opts.onDone(); }
      } catch (err) { /* cancelled by replay */ }
    }
    function setUI(st) {
      host.setAttribute('data-state', st);
      var b = host.querySelector('.rv-pp'); if (b) { var on = st === 'playing' && !paused; b.innerHTML = on ? RV_PAUSE : RV_PLAY; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); b.setAttribute('aria-pressed', paused ? 'true' : 'false'); }
    }
    function allAnims() { return stage.getAnimations({ subtree: true }); }
    function pause() { paused = true; allAnims().forEach(function (a) { a.pause(); }); setUI(host.getAttribute('data-state')); }
    function resume() {
      if (host.getAttribute('data-state') === 'done') return replay();
      paused = false; allAnims().forEach(function (a) { a.play(); }); setUI('playing');
    }
    function replay() { paused = false; tok++; allAnims().forEach(function (a) { a.cancel(); }); started = true; run(); }
    return { run: function () { if (!started) { started = true; run(); } }, pause: pause, resume: resume, replay: replay, toggle: function () { if (host.getAttribute('data-state') === 'playing' && !paused) pause(); else resume(); }, stop: function () { tok++; allAnims().forEach(function (a) { a.cancel(); }); } };
  }

  /* ---------- static pieces (also the reduced-motion final state) ---------- */
  function specHTML(cfg) {
    return '<dl class="rv-spec"><div><dt>Tagline</dt><dd>' + esc(cfg.tagline) + '</dd></div><div><dt>Typeface</dt><dd>' + esc(cfg.font.name) + ', ' + cfg.font.weights.map(function (w) { return esc(w[0]); }).join(', ') + '</dd></div>' +
      cfg.colors.map(function (c) { return '<div><dt>' + esc(c.name) + '</dt><dd><i class="rv-sw" style="background:' + c.hex + '"></i>' + esc(c.hex) + ' · RGB ' + esc(c.rgb) + ' · CMYK ' + esc(c.cmyk) + '</dd></div>'; }).join('') + '</dl>' +
      (cfg.colorsNote ? '<p class="rv-note">' + esc(cfg.colorsNote) + '</p>' : '');
  }
  function board(cfg) {
    return '<div class="rv-gal" role="list">' + cfg.board.map(function (b, i) { return '<button class="rv-gt" role="listitem" type="button" data-src="' + esc(b.src) + '" data-alt="' + esc(b.alt) + '"><img loading="lazy" src="' + esc(b.src) + '" alt="' + esc(b.alt) + '"></button>'; }).join('') + '</div>';
  }
  function lightbox(host, rv) {
    host.addEventListener('click', function (e) {
      var t = e.target.closest('.rv-gt, .rv-tile'); if (!t) return;
      var img = t.querySelector('img'), src = t.getAttribute('data-src') || img.currentSrc || img.src;
      var lb = $('div', 'rv-lb', '<img alt="' + esc(img.alt) + '" src="' + esc(src) + '"><button type="button" aria-label="Close image">×</button>');
      function close() { lb.remove(); document.removeEventListener('keydown', k); if (rv && wasPlaying) rv.resume(); }
      function k(ev) { if (ev.key === 'Escape') close(); }
      var wasPlaying = rv && host.getAttribute('data-state') === 'playing' && !host.querySelector('.rv-pp[aria-pressed="true"]');
      if (wasPlaying) rv.pause();
      lb.addEventListener('click', close); document.addEventListener('keydown', k); document.body.appendChild(lb); lb.querySelector('button').focus();
    });
  }

  function mount(host, url, opts) {
    opts = opts || {};
    return load(url).then(function (cfg) {
      host.style.setProperty('--rv-p', prim(cfg)); host.style.setProperty('--rv-d', dark(cfg));
      var h = '';
      if (!opts.short) h += '<div class="rv-bar"><h2 class="rv-h">Brand identity</h2><div class="rv-ctl"><button type="button" class="rv-pp" aria-label="Pause">' + RV_PAUSE + '</button><button type="button" class="rv-rp" aria-label="Replay">' + RV_REPLAY + '</button></div></div>';
      h += '<div class="rv-stage" aria-hidden="true"></div>';
      if (!opts.short) h += specHTML(cfg) + '<h3 class="rv-h3">Brand board</h3>' + board(cfg) + '<p class="rv-cap">Mockups shown here are concepts, not photographs of real client work.</p>';
      host.classList.add('rv'); host.innerHTML = h;
      if (opts.short) host.classList.add('rv-short');
      if (RM) { // reduced motion: final state only
        var st = host.querySelector('.rv-stage'); st.classList.add('rv-static');
        st.innerHTML = '<div class="rv-static-in" style="background:' + dark(cfg) + '"><div class="rv-wm" style="color:' + prim(cfg) + ';font-family:' + cfg.font.stack + '">' + esc(cfg.name) + '</div><p class="rv-sub" style="font-family:' + cfg.font.stack + '">' + esc(cfg.tagline) + '</p></div>';
        var c = host.querySelector('.rv-ctl'); if (c) c.remove();
        lightbox(host, null); return null;
      }
      var rv = Reveal(host, cfg, opts);
      var pp = host.querySelector('.rv-pp'), rp = host.querySelector('.rv-rp');
      if (pp) pp.onclick = rv.toggle; if (rp) rp.onclick = rv.replay;
      lightbox(host, rv);
      if (opts.autoplay === false) return rv;
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); rv.run(); } }, { threshold: .35 });
      io.observe(host.querySelector('.rv-stage'));
      return rv;
    });
  }

  /* light hover touch: only the mark's outline drawing in the brand colour, under a second */
  function trace(target, url) {
    if (RM || !matchMedia('(hover:hover)').matches) return;
    var on = null;
    target.addEventListener('mouseenter', function () {
      load(url).then(function (cfg) {
        if (on) return;
        var o = $('div', 'rv-tr'), P = prim(cfg);
        o.innerHTML = markSVG(cfg, 'rv-trm', ''); o.style.color = P;
        target.appendChild(o); on = o;
        [].forEach.call(o.querySelectorAll('path'), function (p, i) { p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 650, delay: i * 70, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'both' }); });
      });
    });
    target.addEventListener('mouseleave', function () { if (on) { var o = on; on = null; o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished.then(function () { o.remove(); }); } });
  }


  /* logos page: hovering a logo plays the short reveal right on the logo: the outline traces the logo's own edge
     in place, then the tile carries on with the icon and end card. Leaves when the mouse leaves. */
  function hoverCard(target, url) {
    if (RM || !matchMedia('(hover:hover) and (pointer:fine)').matches) return;
    var ov = null, rv = null, timer = 0;
    var item = target.closest('.lg-item');
    function dim(on) { document.body.classList.toggle('rv-dim', on); if (item) item.classList.toggle('rv-me', on); }
    function kill() {
      clearTimeout(timer); timer = 0; dim(false);
      if (!ov) return; var o = ov, r = rv; ov = null; rv = null;
      if (r && r.then) r.then(function (x) { if (x) x.stop(); });
      o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, fill: 'both' }).finished.then(function () { o.remove(); }, function () { o.remove(); });
    }
    target.addEventListener('mouseenter', function () {
      dim(true); // the other logos soften a little while this one plays
      timer = setTimeout(function () {
        if (ov) return;
        // a transparent stage over the page that always fits on screen; the first steps sit exactly on the logo
        var r = target.getBoundingClientRect(), S = Math.min(innerWidth, innerHeight) * .46, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var L = Math.max(6, Math.min(cx - S / 2, innerWidth - S - 6)), T = Math.max(6, Math.min(cy - S / 2, innerHeight - S - 6));
        ov = $('div', 'rv-in');
        ov.style.cssText = 'left:' + L + 'px;top:' + T + 'px;width:' + S + 'px;height:' + S + 'px;--mk:' + (r.width * .84) + 'px;--ox:' + (cx - (L + S / 2)) + 'px;--oy:' + (cy - (T + S / 2)) + 'px';
        document.body.appendChild(ov);
        rv = mount(ov, url, { short: true, inplace: true, full: true, speed: .42 });
      }, 120);
    });
    target.addEventListener('mouseleave', kill);
  }

  /* section transitions: one stroke of the logo draws across the page between sections, in the brand colours */
  function wipes(root, url) {
    if (RM) return;
    load(url).then(function (cfg) {
      var secs = [].slice.call(root.querySelectorAll('.cs-sec')), P = prim(cfg), io = new IntersectionObserver(function (en) {
        en.forEach(function (x) {
          if (!x.isIntersecting) return; io.unobserve(x.target);
          var p = x.target.querySelector('path'); p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: 1100, easing: 'cubic-bezier(.65,0,.25,1)', fill: 'both' });
        });
      }, { threshold: .6 });
      secs.slice(1).forEach(function (s, i) {
        var d = $('div', 'rv-wipe'), vb = cfg.mark.viewBox.split(' ').map(Number), big = cfg.mark.paths[cfg.mark.wipePath || 0];
        d.setAttribute('aria-hidden', 'true');
        // the long stroke of the mark, stretched thin across the page; colour alternates between the brand colours
        d.innerHTML = '<svg viewBox="' + cfg.mark.viewBox + '" preserveAspectRatio="none"><path pathLength="1" stroke-dasharray="1" stroke-dashoffset="1" d="' + big + '" style="stroke:' + (i % 2 ? dark(cfg) : P) + '"/></svg>';
        s.parentNode.insertBefore(d, s); io.observe(d);
      });
    });
  }

  window.ScarReveal = { mount: mount, trace: trace, hoverCard: hoverCard, wipes: wipes, load: load };
})();
