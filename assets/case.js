/* Case study animations, shared by the /work/ pages and the case sheet in the project viewer.
   ScarCase.enhance(root, scroller): splits the title into letters and the text into lines, then reveals
   everything as it scrolls into view. Links draw their underline in on hover. Esc / X on a stand-alone page go home. */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function splitChars(el) {
    if (el.dataset.done) return;
    el.dataset.done = '1';
    var text = el.textContent;
    el.setAttribute('aria-label', text);
    el.textContent = '';
    var i = 0;
    text.split(/(\s+)/).forEach(function (part) {
      if (!part) return;
      if (/^\s+$/.test(part)) { el.appendChild(document.createTextNode(' ')); return; }
      var w = document.createElement('span');
      w.className = 'wd'; w.setAttribute('aria-hidden', 'true');
      part.split('').forEach(function (c) {
        var ch = document.createElement('span'); ch.className = 'ch';
        var s = document.createElement('span'); s.textContent = c; s.style.setProperty('--i', i++);
        ch.appendChild(s); w.appendChild(ch);
      });
      el.appendChild(w);
    });
  }

  function splitLines(el) {
    var src = el.dataset.src || (el.dataset.src = el.textContent.trim());
    el.setAttribute('aria-label', src);
    el.textContent = '';
    var words = src.split(/\s+/), spans = [];
    words.forEach(function (w, k) {
      var s = document.createElement('span'); s.textContent = w; s.style.display = 'inline-block';
      el.appendChild(s); if (k < words.length - 1) el.appendChild(document.createTextNode(' '));
      spans.push(s);
    });
    var lines = [], top = null;
    spans.forEach(function (s) {
      var t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 3) { lines.push([]); top = t; }
      lines[lines.length - 1].push(s.textContent);
    });
    el.textContent = '';
    lines.forEach(function (l, k) {
      var m = document.createElement('span'); m.className = 'ln-m'; m.setAttribute('aria-hidden', 'true');
      var i = document.createElement('span'); i.className = 'ln-i'; i.style.setProperty('--i', k); i.textContent = l.join(' ');
      m.appendChild(i); el.appendChild(m);
    });
  }

  // key facts: a swipe carousel of big cards; tap a card to turn it and see the front (name and the topics)
  function factCards(sec) {
    if (sec.dataset.carousel) return; sec.dataset.carousel = '1';
    var list = sec.querySelector('.cs3-list'), fr = sec.querySelector('.cs3-front span');
    if (!list) return;
    var name = fr ? fr.textContent : '';
    var items = [].slice.call(list.children);
    var topics = items.map(function (li) { var s = li.querySelector('small'); return s ? s.textContent : (li.querySelector('blockquote') ? 'Quote' : ''); }).filter(Boolean);
    items.forEach(function (li, i) {
      var back = li.firstElementChild; if (!back) return;
      var fl = document.createElement('div'); fl.className = 'cs3-fl';
      var face = document.createElement('div'); face.className = 'cs3-face';
      face.innerHTML = '<b></b><ul>' + topics.map(function (t, k) { return '<li' + (k === i ? ' class="here"' : '') + '></li>'; }).join('') + '</ul>';
      face.querySelector('b').textContent = name;
      [].forEach.call(face.querySelectorAll('li'), function (el, k) { el.textContent = topics[k]; });
      li.insertBefore(fl, back); fl.appendChild(back); fl.appendChild(face);
      li.tabIndex = 0; li.setAttribute('role', 'button'); li.setAttribute('aria-label', 'Turn the card');
      var flip = function () { fl.classList.toggle('flipped'); };
      li.addEventListener('click', flip);
      li.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
    });
    var hint = document.createElement('p'); hint.className = 'cs3-hint'; hint.textContent = 'Swipe the cards \u00b7 tap to turn';
    sec.querySelector('.cs3-stage').insertAdjacentElement('afterend', hint);
  }
  function enhance(root, scroller) {
    if (!root || root.dataset.enhanced) return;
    root.dataset.enhanced = '1';
    var kf = root.querySelector('[data-cards]'); if (kf) factCards(kf);
    [].forEach.call(root.querySelectorAll('.cs-cmp'), compare);
    [].forEach.call(root.querySelectorAll('figure'), figCard);
    [].forEach.call(root.querySelectorAll('[data-car]'), carousel);
    var holder = root.closest('.cs-sheet') || document.documentElement;
    holder.classList.add('cs-js');
    var reveal = [].slice.call(root.querySelectorAll('[data-rev]'));
    var show = function (el) { el.classList.add('in'); };
    if (reduce || !window.IntersectionObserver) { reveal.forEach(show); return; }
    var run = function () {
      root.querySelectorAll('[data-chars]').forEach(splitChars);
      root.querySelectorAll('[data-lines]').forEach(function (el) { if (!el.dataset.src || !el.querySelector('.ln-m')) splitLines(el); });
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) { show(e.target); io.unobserve(e.target); } });
      }, { root: scroller && scroller !== document.documentElement ? scroller : null, threshold: 0, rootMargin: '0px 0px -6% 0px' });
      reveal.forEach(function (el) { io.observe(el); });
      // lines depend on the width: re-split when it changes (already visible ones stay shown)
      var w0 = root.clientWidth, t;
      window.addEventListener('resize', function () {
        clearTimeout(t);
        t = setTimeout(function () {
          if (Math.abs(root.clientWidth - w0) < 2) return;
          w0 = root.clientWidth;
          root.querySelectorAll('[data-lines]').forEach(function (el) {
            var wasIn = el.closest('.in'); splitLines(el);
            if (wasIn) el.querySelectorAll('.ln-i').forEach(function (i) { i.style.transition = 'none'; i.style.transform = 'none'; });
          });
        }, 250);
      });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run); else run();
  }

  // links: the line draws in from the left on hover and leaves to the right
  function lineOf(a) { return a && a.querySelector && a.querySelector('.lk-l'); }
  function setLine(a, x, t) { var l = lineOf(a); if (!l) return; l.style.setProperty('--t', t); l.style.setProperty('--x', x); }
  document.addEventListener('pointerenter', function (e) {
    var a = e.target; if (!(a && a.classList && a.classList.contains('lk')) || e.pointerType !== 'mouse') return;
    setLine(a, '-101%', 'none'); void a.offsetWidth; setLine(a, '0%', 'transform .8s cubic-bezier(.16,1,.3,1)');
  }, true);
  document.addEventListener('pointerleave', function (e) {
    var a = e.target; if (!(a && a.classList && a.classList.contains('lk')) || e.pointerType !== 'mouse') return;
    setLine(a, '101%', 'transform .5s cubic-bezier(.16,1,.3,1)');
  }, true);

  // a stand-alone case page: Esc goes home, like closing the viewer
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && document.body.classList.contains('wk-page') && !e.defaultPrevented) { if (window.scarBack) window.scarBack(); else window.location.href = '/'; }
  });

  // ---- cards: a card continues the colours at the edges of its image ----
  var EDGE = {}, cv = document.createElement('canvas'); cv.width = cv.height = 48;
  function mid(a) { a.sort(function (x, y) { return x - y; }); return a[a.length >> 1]; }
  function strip(x, m, sx, sy, sw, sh) { // the typical colour of one edge, how lively it is, how much of it is see-through
    var w = sw > sh ? 48 : 1, h = 49 - w; // along the edge: 48 samples
    x.clearRect(0, 0, 48, 48); x.drawImage(m, sx, sy, sw, sh, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h).data, c = [[], [], []], clear = 0, dev = 0, i;
    for (i = 0; i < d.length; i += 4) { if (d[i + 3] < 200) clear++; else { c[0].push(d[i]); c[1].push(d[i + 1]); c[2].push(d[i + 2]); } }
    if (clear > 9) return { clear: true };
    var all = c.map(function (k) { return k.slice(); }), rgb = c.map(mid);
    all.forEach(function (k, n) { k.forEach(function (v) { dev += Math.abs(v - rgb[n]); }); });
    return { rgb: rgb, busy: dev / (all[0].length * 3) > 7 };
  }
  function lum(c) { return (c[0] * .299 + c[1] * .587 + c[2] * .114) / 255; }
  function edges(m) {
    var key = m.currentSrc || m.src; if (EDGE[key]) return EDGE[key];
    var w = m.naturalWidth || m.videoWidth, h = m.naturalHeight || m.videoHeight, o = null; if (!w || !h || m.readyState < 2) return null;
    try {
      var x = cv.getContext('2d', { willReadFrequently: true }), q = Math.min(2, w, h);
      o = { t: strip(x, m, 0, 0, w, q), b: strip(x, m, 0, h - q, w, q), l: strip(x, m, 0, 0, q, h), r: strip(x, m, w - q, 0, q, h) };
      if (o.t.clear || o.b.clear || o.l.clear || o.r.clear) { // cut-out image: a white card, or a dark one when the image itself is light
        x.clearRect(0, 0, 48, 48); x.drawImage(m, 0, 0, 48, 48);
        var d = x.getImageData(0, 0, 48, 48).data, s = 0, n = 0;
        for (var i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { s += lum([d[i], d[i + 1], d[i + 2]]); n++; }
        o.flat = n && s / n > .72 ? [22, 22, 26] : [255, 255, 255];
      }
    } catch (e) { o = null; } // an image from another site: no colour to read
    if (o) EDGE[key] = o;
    return o;
  }
  function css(c) { return 'rgb(' + c.join(',') + ')'; }
  // gx, gy: free space in px beside / above and below the image; at: where the middle of the image is (0 to 1)
  function paint(card, m, gx, gy, at) {
    var o = edges(m), side = gx > gy, a, b, fade;
    if (!o) { card._c = [243, 242, 239]; card.style.background = css(card._c); return; }
    if (o.flat) { a = b = o.flat; }
    else { a = (side ? o.l : o.t).rgb; b = (side ? o.r : o.b).rgb; fade = [(side ? o.l : o.t).busy, (side ? o.r : o.b).busy]; }
    card._c = a.map(function (v, i) { return Math.round((v + b[i]) / 2); });
    var p = (side ? .5 : at || .5) * 100;
    card.style.background = 'linear-gradient(to ' + (side ? 'right' : 'bottom') + ',' + css(a) + ' ' + p + '%,' + css(b) + ' ' + p + '%)';
    // photos have no single edge colour: their edge melts into the card
    var on = fade && (fade[0] || fade[1]) && Math.max(gx, gy) > 6;
    var mask = on ? 'linear-gradient(to ' + (side ? 'right' : 'bottom') + ',' + (fade[0] ? 'transparent,#000 7%' : '#000') + ',' + (fade[1] ? '#000 93%,transparent' : '#000') + ')' : '';
    m.style.webkitMaskImage = mask; m.style.maskImage = mask;
  }
  // Before and After never share a background: when they are close, the whole Before card is shaded
  function contrast(root) {
    var b = root.querySelector('.ba-card.b'), a = root.querySelector('.ba-card.a'); if (!a || !b || !a._c || !b._c) return;
    var d = Math.hypot(a._c[0] - b._c[0], a._c[1] - b._c[1], a._c[2] - b._c[2]);
    b.classList.toggle('dim', d < 60 && lum(b._c) > .4); b.classList.toggle('lift', d < 60 && lum(b._c) <= .4);
  }
  function front(root, v) {
    root.setAttribute('data-front', v);
    [].forEach.call(root.querySelectorAll('.ba-sw button'), function (x) { x.setAttribute('aria-pressed', String(x.dataset.v === v)); });
  }
  function toggle(root) {
    var s = document.createElement('div'); s.className = 'ba-sw notranslate'; s.setAttribute('translate', 'no'); s.setAttribute('role', 'group'); s.setAttribute('aria-label', 'Compare');
    s.innerHTML = '<button type="button" data-v="b">Before</button><button type="button" data-v="a">After</button>'; return s;
  }
  window.ScarCard = { paint: paint, contrast: contrast, front: front, toggle: toggle };
  function whenLoaded(img, fn) { if (img.complete && img.naturalWidth) fn(); else img.addEventListener('load', fn); }

  // case study images: the frame takes the edge colour of its image
  function figCard(fig) {
    var img = fig.querySelector('img'); if (!img || fig.closest('.cs-cmp, .cs-phones')) return;
    fig.classList.add('ba-fig');
    var fit = function () { if (img.naturalWidth && fig.clientWidth) paint(fig, img, fig.clientWidth - img.offsetWidth, fig.clientHeight - img.offsetHeight); };
    whenLoaded(img, fit); window.addEventListener('resize', fit);
  }

  // before / after: two stacked cards, the switch (or a tap on the cards) brings the other one to the front
  function compare(fig) {
    if (fig.dataset.cmpOn) return; fig.dataset.cmpOn = '1';
    var imgs = [].slice.call(fig.querySelectorAll('img')); if (imgs.length < 2) return;
    fig.classList.add('on');
    var cards = imgs.slice(0, 2).map(function (img, i) {
      var c = document.createElement('div'); c.className = 'ba-card ' + (i ? 'a' : 'b'); fig.appendChild(c); c.appendChild(img); return c;
    });
    fig.appendChild(toggle(fig)); front(fig, 'a');
    function fit() {
      cards.forEach(function (c) { var m = c.firstChild; if (m.naturalWidth && c.clientWidth) paint(c, m, c.clientWidth - m.offsetWidth, c.clientHeight - m.offsetHeight); });
      contrast(fig);
    }
    imgs.forEach(function (m) { m.loading = 'eager'; whenLoaded(m, fit); }); window.addEventListener('resize', fit);
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('.ba-sw button');
      if (b) front(fig, b.dataset.v); else if (e.target.closest('.ba-card')) front(fig, fig.getAttribute('data-front') === 'a' ? 'b' : 'a');
    });
  }

  // screens carousel: drag it, or just move the cursor to the left / right side and it scrolls that way;
  // a thin line underneath shows how many screens there are and which ones you see
  var curs;
  function cursor() {
    if (curs) return curs;
    curs = document.createElement('div'); curs.className = 'cs-curs'; curs.setAttribute('aria-hidden', 'true');
    var a = 'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24"';
    curs.innerHTML = '<span>Drag</span><svg class="l" ' + a + '><path d="M19 12H5M11 6l-6 6 6 6"/></svg><svg class="r" ' + a + '><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
    document.body.appendChild(curs); return curs;
  }
  function carousel(car) {
    if (car.dataset.carOn) return; car.dataset.carOn = '1';
    var track = car.querySelector('.cs-phones'), figs = [].slice.call(track.children).filter(function (n) { return n.tagName === 'FIGURE'; });
    if (figs.length < 2) return;
    car.classList.add('on');
    track.tabIndex = 0; track.setAttribute('role', 'group'); track.setAttribute('aria-label', 'Screens, ' + figs.length + ' in total. Drag, or use the arrow keys.');
    var bar = document.createElement('div'); bar.className = 'cs-bar'; bar.setAttribute('aria-hidden', 'true');
    var segs = document.createElement('div'); segs.className = 'cs-segs';
    var thumb = document.createElement('b'), count = document.createElement('span'); count.className = 'cs-count';
    figs.forEach(function (_, k) { if (k) { var t = document.createElement('i'); t.style.left = (k / figs.length * 100) + '%'; segs.appendChild(t); } });
    segs.appendChild(thumb); bar.appendChild(segs); bar.appendChild(count); car.appendChild(bar);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    function edge() { // first screen lines up with the text column
      var sec = car.closest('.cs-sec') || car.parentNode, l = sec.getBoundingClientRect().left;
      var e = car.classList.contains('on') && document.body.classList.contains('wk-page') ? l : 0;
      car.style.setProperty('--edge', Math.max(e, 0) + 'px');
    }
    function max() { return track.scrollWidth - track.clientWidth; }
    function sync() {
      var sw = track.scrollWidth, cw = track.clientWidth, sl = track.scrollLeft, m = max();
      var w = Math.min(1, cw / sw);
      thumb.style.width = (w * 100) + '%'; thumb.style.left = (m > 0 ? sl / m * (1 - w) * 100 : 0) + '%';
      var tl = track.getBoundingClientRect().left, first = figs.length, last = -1;
      figs.forEach(function (f, k) { var r = f.getBoundingClientRect(); if (r.right > tl + 12 && r.left < tl + cw - 12) { first = Math.min(first, k); last = Math.max(last, k); } });
      if (last < 0) { first = 0; last = 0; }
      if (m > 0 && sl >= m - 2) last = figs.length - 1;
      count.textContent = (first === last ? pad(first + 1) : pad(first + 1) + '–' + pad(last + 1)) + ' / ' + pad(figs.length);
    }
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', function () { edge(); sync(); });
    edge(); sync(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { edge(); sync(); });
    track.addEventListener('load', sync, true);

    // clicking / dragging the line moves the carousel
    var sd = false;
    function toBar(e) { var b = segs.getBoundingClientRect(), w = Math.min(1, track.clientWidth / track.scrollWidth); var f = (e.clientX - b.left) / b.width; track.scrollLeft = Math.max(0, Math.min(1, (f - w / 2) / (1 - w))) * max(); }
    segs.addEventListener('pointerdown', function (e) { sd = true; segs.setPointerCapture(e.pointerId); toBar(e); });
    segs.addEventListener('pointermove', function (e) { if (sd) toBar(e); });
    segs.addEventListener('pointerup', function () { sd = false; }); segs.addEventListener('pointercancel', function () { sd = false; });

    track.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
      e.preventDefault(); track.scrollBy({ left: d * (figs[0].offsetWidth + 16), behavior: reduce ? 'auto' : 'smooth' });
    });

    if (!window.matchMedia('(hover: hover)').matches) return; // touch: plain native swipe
    var c = cursor(), cx = -100, cy = -100, tx = -100, ty = -100, inside = false, zone = 0, drag = null, moved = false, raf = 0, last = 0;
    function look() { c.classList.toggle('l', !drag && zone < 0); c.classList.toggle('r', !drag && zone > 0); c.classList.toggle('grab', !!drag); }
    function loop(now) {
      raf = 0; var dt = Math.min(48, now - (last || now)) / 16.7; last = now;
      cx += (tx - cx) * Math.min(1, .28 * dt); cy += (ty - cy) * Math.min(1, .28 * dt);
      c.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
      if (inside && zone && !drag && !reduce) track.scrollLeft += zone * 15 * dt; // the nearer the edge, the faster
      if (inside || Math.abs(tx - cx) > .5 || Math.abs(ty - cy) > .5) raf = requestAnimationFrame(loop); else last = 0;
    }
    function wake() { if (!raf) raf = requestAnimationFrame(loop); }
    function setZone(e) {
      var b = track.getBoundingClientRect(), f = (e.clientX - b.left) / b.width, edgeZone = .3;
      zone = f < edgeZone ? -(edgeZone - f) / edgeZone : f > 1 - edgeZone ? (f - (1 - edgeZone)) / edgeZone : 0;
      if (zone < 0 && track.scrollLeft <= 0) zone = 0; if (zone > 0 && track.scrollLeft >= max() - 1) zone = 0;
      c.dataset.z = zone; look();
    }
    track.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'mouse') return; inside = true; tx = cx = e.clientX; ty = cy = e.clientY; c.classList.add('show'); setZone(e); wake(); });
    track.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'mouse') return; inside = false; zone = 0; c.classList.remove('show'); look(); });
    track.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return; tx = e.clientX; ty = e.clientY;
      if (drag) { var dx = e.clientX - drag.x; if (Math.abs(dx) > 3) moved = true; track.scrollLeft = drag.s - dx; } else setZone(e);
      wake();
    });
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, s: track.scrollLeft }; moved = false; car.classList.add('drag'); track.setPointerCapture(e.pointerId); look();
    });
    var end = function () { if (!drag) return; drag = null; car.classList.remove('drag'); look(); };
    track.addEventListener('pointerup', end); track.addEventListener('pointercancel', end);
    // the zone keeps updating while the carousel scrolls under a still cursor
    track.addEventListener('scroll', function () { if (inside && !drag && !(zone > 0 && track.scrollLeft >= max() - 1) && !(zone < 0 && track.scrollLeft <= 0)) return; if (inside && !drag) { if (track.scrollLeft <= 0 && zone < 0) zone = 0; if (track.scrollLeft >= max() - 1 && zone > 0) zone = 0; look(); } }, { passive: true });
  }

  // elastic pull past the end: the strip stretches, and at full stretch the next project opens
  function pullNext(el) {
    var bg = el.querySelector('.cs-pull-bg'), card = document.querySelector('.cs-card.next img');
    if (card && card.getAttribute('src')) bg.style.setProperty('--pull-img', 'url("' + card.getAttribute('src') + '")');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var pull = 0, MAX = 340, timer = 0, go = false, ty = null;
    var bottom = function () { return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3; };
    function set(v) {
      pull = Math.max(0, v);
      el.style.setProperty('--pull', Math.round(pull * 1.1) + 'px');
      el.style.setProperty('--pp', Math.min(1, pull / MAX).toFixed(3));
      if (pull > 0) window.scrollTo(0, document.documentElement.scrollHeight);
      if (pull >= MAX && !go) { go = true; el.classList.add('go'); setTimeout(function () { location.href = el.href; }, 420); }
    }
    function release() {
      if (go) return;
      el.classList.add('back'); set(0);
      setTimeout(function () { el.classList.remove('back'); }, 650);
    }
    function add(d) {
      if (go) return;
      el.classList.remove('back');
      // resistance grows as it stretches
      set(pull + d * (1 - 0.55 * Math.min(1, pull / MAX)));
      clearTimeout(timer); timer = setTimeout(release, 260);
    }
    window.addEventListener('wheel', function (e) {
      if (go) { e.preventDefault(); return; }
      if (e.deltaY > 0 && bottom()) { e.preventDefault(); add(e.deltaY * 0.6); }
      else if (e.deltaY < 0 && pull > 0) { e.preventDefault(); add(e.deltaY * 0.6); }
    }, { passive: false });
    window.addEventListener('touchstart', function (e) { ty = bottom() ? e.touches[0].clientY : null; }, { passive: true });
    window.addEventListener('touchmove', function (e) {
      if (ty === null) { if (bottom()) ty = e.touches[0].clientY; return; }
      var d = ty - e.touches[0].clientY; ty = e.touches[0].clientY;
      if (d > 0 || pull > 0) { add(d * 0.9); }
    }, { passive: true });
    window.addEventListener('touchend', function () { ty = null; clearTimeout(timer); release(); }, { passive: true });
    window.addEventListener('pageshow', function () { go = false; el.classList.remove('go'); set(0); });
  }

  // darken the backdrop of each screens carousel as it scrolls through the middle of the window
  var cars = [], dkTick = false;
  function dkUpdate() {
    dkTick = false;
    var vh = window.innerHeight;
    cars.forEach(function (c) {
      var r = c.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - vh / 2);
      var k = Math.max(0, Math.min(1, 1 - d / (vh * 0.55 + r.height * 0.1)));
      k = k * k * (3 - 2 * k);
      c.style.setProperty('--dk', k.toFixed(3));
      c.classList.toggle('dk', k > 0.5);
    });
  }
  function dkInit() {
    cars = [].slice.call(document.querySelectorAll('.cs-car.on'));
    if (!cars.length) return;
    var q = function () { if (!dkTick) { dkTick = true; requestAnimationFrame(dkUpdate); } };
    window.addEventListener('scroll', q, { passive: true }); window.addEventListener('resize', q); dkUpdate();
  }
  setTimeout(dkInit, 0);

  window.ScarCase = { enhance: enhance };
  var pl = document.querySelector('[data-pull]'); if (pl) pullNext(pl);
  var page = document.querySelector('.wk-page article.cs');
  if (page) enhance(page, null);
})();
