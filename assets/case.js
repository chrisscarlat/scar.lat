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

  function enhance(root, scroller) {
    if (!root || root.dataset.enhanced) return;
    root.dataset.enhanced = '1';
    [].forEach.call(root.querySelectorAll('.cs-cmp'), compare);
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
    if (e.key === 'Escape' && document.body.classList.contains('wk-page') && !e.defaultPrevented) window.location.href = '/';
  });

  // before / after: the line follows the cursor with a springy lag, springs back to the middle when you leave;
  // touch and pen drag it, arrow keys move it
  function compare(fig) {
    if (fig.dataset.cmpOn) return; fig.dataset.cmpOn = '1';
    var imgs = fig.querySelectorAll('img'); if (imgs.length < 2) return;
    fig.classList.add('on');
    fig.setAttribute('role', 'slider'); fig.tabIndex = 0;
    fig.setAttribute('aria-label', 'Before and after: move the line to compare');
    fig.setAttribute('aria-valuemin', '0'); fig.setAttribute('aria-valuemax', '100');
    var ui = document.createElement('span'); ui.className = 'cmp-ui'; ui.setAttribute('aria-hidden', 'true');
    ui.innerHTML = '<i class="cmp-tag b">Before</i><i class="cmp-tag a">After</i><i class="cmp-line"></i><i class="cmp-knob"><b>\u2039</b><b>\u203a</b></i>';
    fig.appendChild(ui);
    var p = 50, t = 50, v = 0, raf = 0, down = false;
    function paint() {
      fig.style.setProperty('--p', p.toFixed(2) + '%');
      fig.classList.toggle('lo', p < 14); fig.classList.toggle('hi', p > 86);
      fig.setAttribute('aria-valuenow', String(Math.round(p)));
    }
    function tick() {
      raf = 0;
      v += (t - p) * 0.085; v *= 0.78; p += v;
      if (p < 0) { p = 0; v = 0; } else if (p > 100) { p = 100; v = 0; }
      paint();
      if (Math.abs(t - p) > 0.05 || Math.abs(v) > 0.05) raf = requestAnimationFrame(tick); else { p = t; paint(); }
    }
    function go(x) { t = Math.max(0, Math.min(100, x)); if (reduce) { p = t; paint(); } else if (!raf) raf = requestAnimationFrame(tick); }
    function at(e) { var b = fig.getBoundingClientRect(); return (e.clientX - b.left) / b.width * 100; }
    fig.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { fig.classList.add('hot'); go(at(e)); } });
    fig.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || down) go(at(e)); });
    fig.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { fig.classList.remove('hot'); go(50); } });
    fig.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse') return; down = true; try { fig.setPointerCapture(e.pointerId); } catch (_) {} go(at(e)); });
    var up = function () { down = false; };
    fig.addEventListener('pointerup', up); fig.addEventListener('pointercancel', up);
    fig.addEventListener('keydown', function (e) {
      var k = e.key === 'ArrowLeft' ? -8 : e.key === 'ArrowRight' ? 8 : e.key === 'Home' ? -100 : e.key === 'End' ? 100 : 0;
      if (k) { e.preventDefault(); go(t + k); }
    });
    paint();
  }

  window.ScarCase = { enhance: enhance };
  var page = document.querySelector('.wk-page article.cs');
  if (page) enhance(page, null);
})();
