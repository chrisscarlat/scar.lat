// Shared header + two-dot menu for the inner pages (logos, gallery, imprint).
// Matches the home page: CHRIS SCARLAT left, two dots right; the menu opens as a
// card on the right (desktop) or a full-screen panel (phone).
(function () {
  var here = location.pathname.replace(/index\.html$/, '');
  var LINKS = [
    ['/', 'HOME'], ['/logos/', 'LOGO DESIGN'], ['/gallery/', 'GALLERY'], ['/music/', 'MUSIC'], ['/globe/', 'GLOBE']
  ];
  var FOOT = [['https://calendar.scar.lat', 'CALENDAR'], ['tel:+491705958989', 'CALL +49'], ['https://linkedin.com/in/scarlat', 'LINKEDIN', true], ['/imprint/', 'IMPRINT'], ['/privacy/', 'PRIVACY']];
  function link(l) {
    var cur = l[0] === here ? ' aria-current="page"' : '';
    var ext = l[2] ? ' target="_blank" rel="noopener"' : '';
    return '<a href="' + l[0] + '"' + cur + ext + '>' + l[1] + '</a>';
  }

  var css = document.createElement('style');
  css.textContent =
    '.sm-frame{position:fixed;top:0;left:0;right:0;z-index:100010;display:flex;align-items:center;justify-content:space-between;padding:30px;' +
      'color:#fff;mix-blend-mode:difference;pointer-events:none;font-family:Geist,Helvetica,Arial,sans-serif;text-transform:uppercase}' +
    '.sm-frame>*{pointer-events:auto}' +
    '.sm-name{font-size:14.4px;font-weight:600;color:inherit;text-decoration:none;letter-spacing:normal}' +
    '.sm-toggle{display:flex;align-items:center;justify-content:center;width:40px;height:40px;padding:8px;margin:-8px;border:0;background:none;color:inherit;cursor:pointer}' +
    '.tg { overflow: visible; transition: transform .8s cubic-bezier(.65,0,.25,1); } .tg circle { transform-box: fill-box; transform-origin: center; transition: transform .8s cubic-bezier(.65,0,.25,1); } .menu-open .tg, .sm-open .tg { transform: rotate(180deg); } .menu-open .tg .d1, .sm-open .tg .d1 { transform: translate(-6px,-2px); } .menu-open .tg .d2, .sm-open .tg .d2 { transform: translate(6px,-2px); } .menu-open .tg .d3, .sm-open .tg .d3 { transform: translate(-6px,2px); } .menu-open .tg .d4, .sm-open .tg .d4 { transform: translate(6px,2px); } @media (hover:hover) and (pointer:fine) { button:hover > .tg { transform: rotate(90deg); } button:hover > .tg circle { transform: scale(1.35); } .menu-open button:hover > .tg, .sm-open button:hover > .tg { transform: rotate(270deg); } .menu-open button:hover > .tg .d1, .sm-open button:hover > .tg .d1 { transform: translate(-7.5px,-3.5px) scale(1.2); } .menu-open button:hover > .tg .d2, .sm-open button:hover > .tg .d2 { transform: translate(7.5px,-3.5px) scale(1.2); } .menu-open button:hover > .tg .d3, .sm-open button:hover > .tg .d3 { transform: translate(-7.5px,3.5px) scale(1.2); } .menu-open button:hover > .tg .d4, .sm-open button:hover > .tg .d4 { transform: translate(7.5px,3.5px) scale(1.2); } } @media (prefers-reduced-motion: reduce) { .tg, .tg circle { transition: none; } } ' +
    '.sm-right{display:flex;align-items:center;gap:18px}' +
    '.sm-globe{display:flex;align-items:center;color:inherit;transition:transform .3s cubic-bezier(.22,1,.36,1)}@media (hover:hover){.sm-globe:hover{transform:rotate(18deg) scale(1.08)}}' +
    '.sm-lang{position:relative}.sm-lang>button{min-width:24px;height:32px;padding:0 4px;border:0;background:none;color:inherit;font:700 13px/1 Geist,Helvetica,Arial,sans-serif;cursor:pointer}' +
    '.sm-lang ul{position:absolute;right:-8px;top:calc(100% + 10px);min-width:150px;margin:0;padding:6px 0;list-style:none;background:#fff;color:#000;border:1px solid rgba(0,0,0,.2);border-radius:12px;box-shadow:0 14px 40px rgba(0,0,0,.28)}.sm-lang ul[hidden]{display:none}' +
    '.sm-lang li button{display:block;width:100%;padding:12px 18px;border:0;background:none;color:inherit;font:500 14px/1.2 Geist,Helvetica,Arial,sans-serif;text-align:left;cursor:pointer;opacity:.7}.sm-lang li button.on,.sm-lang li button:hover{opacity:1}.sm-lang li button.on{font-weight:700}' +
    'html.dark .sm-lang ul{background:#1b1b20;color:#f0f0f2;border-color:rgba(255,255,255,.25)}.sm-langs .sm-frame{mix-blend-mode:normal;color:#16161a}html.dark.sm-langs .sm-frame{color:#f0f0f2}' +
    // book icon: only where Duofy's showOn "landscape-and-foldables" holds (same rule as Duofy, so no flash before it runs)
    '.sm-book{display:none;align-items:center;justify-content:center;width:44px;height:44px;padding:10px;margin:-10px;border:0;background:none;color:inherit;cursor:pointer}' +
    '@media (pointer:coarse) and (orientation:landscape),(pointer:coarse) and (max-width:767.98px) and (min-aspect-ratio:74/100){.sm-book{display:flex}}' +
    '.sm-book:focus-visible,.sm-toggle:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:8px}' +
    '.sm-open .sm-frame{mix-blend-mode:normal;color:#16161a}' +
    '.sm-open .sm-book,.sm-open .sm-theme,.sm-open .sm-name{color:#16161a}' +
    '.sm-open .sm-toggle{color:#16161a}' +
    '.sm-overlay{position:fixed;inset:0;z-index:100008;background:rgba(0,0,0,.4);opacity:0;pointer-events:none;transition:opacity .4s ease}' +
    '.sm-open .sm-overlay{opacity:1;pointer-events:all}' +
    '.sm-panel{position:fixed;z-index:100009;top:20px;right:20px;bottom:20px;width:min(360px,calc(100vw - 40px));border-radius:20px;' +
      'display:flex;flex-direction:column;align-items:flex-start;gap:18px;padding:64px clamp(34px,4vw,60px) 28px;box-sizing:border-box;' +
      'background:rgba(255,255,255,.92);backdrop-filter:blur(26px);-webkit-backdrop-filter:blur(26px);box-shadow:-24px 0 70px rgba(0,0,0,.18);' +
      'transform:translateX(calc(100% + 40px));transition:transform .5s cubic-bezier(.33,1,.68,1);font-family:Geist,Helvetica,Arial,sans-serif;text-transform:uppercase}' +
    '.sm-open .sm-panel{transform:translateX(0)}' +
    '.sm-panel a{color:#000;text-decoration:none;white-space:nowrap;line-height:1.2}.sm-panel a:hover{text-decoration:underline}' +
    '.sm-panel>a{font-size:clamp(26px,2.6vw,34px);font-weight:700;letter-spacing:-.01em}.sm-panel>a:first-child{margin-top:auto}' +
    '.sm-theme{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:32px;height:32px;border:0;background:none;padding:0;color:inherit;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:transform .45s cubic-bezier(.34,1.56,.64,1)}' +
    '.sm-theme:hover{transform:translate(-50%,-50%) scale(1.22) rotate(-14deg)}.sm-theme:active{transform:translate(-50%,-50%) scale(.85) rotate(6deg)}' +
    '.sm-theme svg{position:absolute;width:18px;height:18px;transition:opacity .4s ease,transform .6s cubic-bezier(.34,1.56,.64,1)}' +
    '.sm-theme .sm-moon{opacity:0;transform:rotate(-120deg) scale(.2)}html.dark .sm-theme .sm-sun{opacity:0;transform:rotate(120deg) scale(.2)}html.dark .sm-theme .sm-moon{opacity:1;transform:none}' +
    '.sm-theme:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:8px}' +
    '.sm-foot{margin-top:auto;display:flex;flex-direction:row;flex-wrap:wrap;justify-content:inherit;align-items:baseline;gap:8px 16px}.sm-foot a{font-size:13px}' +
    '@media (max-width:768px){.sm-first{display:none}}' +
    '@media (max-width:1024px){' +
      '.sm-frame{padding:20px;align-items:flex-start}.sm-name{font-size:18px}' +
      '.sm-panel>a{font-size:clamp(30px,9vw,44px)}' +
      '.sm-panel{top:0;right:0;bottom:0;left:0;width:100%;border-radius:0;align-items:center;padding:96px 0 28px;background:rgba(255,255,255,.75);' +
        'backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);box-shadow:none;transform:translateX(100%);transition:transform .3s ease}' +
      '.sm-overlay{display:none}}';
  document.head.appendChild(css);

  var frame = document.createElement('header');
  frame.className = 'sm-frame notranslate';
  frame.setAttribute('translate', 'no');
  // Only a case study has a Back arrow: it returns to the page the case was opened from. Everywhere else the name leads home.
  var CASE = /^\/work\/[^\/]+\//, deep = CASE.test(here), ORIGIN = 'scar-origin';
  if (deep) try {
    var ref = document.referrer ? new URL(document.referrer) : null, nav = (performance.getEntriesByType('navigation')[0] || {}).type;
    if (nav === 'navigate') {
      if (ref && ref.host === location.host && !CASE.test(ref.pathname)) sessionStorage.setItem(ORIGIN, JSON.stringify({ u: ref.pathname + ref.search, n: history.length }));
      else if (!ref || ref.host !== location.host) sessionStorage.removeItem(ORIGIN); // came from outside
    }
  } catch (e) {}
  window.scarBack = function () {
    var o = null; try { o = JSON.parse(sessionStorage.getItem(ORIGIN) || 'null'); } catch (e) {}
    if (o && o.n === history.length && o.n > 1) history.back(); // the page before is the one it was opened from: keeps its scroll position
    else location.href = o ? o.u : '/';
  };
  frame.innerHTML = (deep ? '<a class="sm-name sm-back" href="/" aria-label="Back">&#8249;</a>' : '<a class="sm-name" href="/"><span class="sm-first">CHRIS </span>SCARLAT</a>') +
    '<button type="button" class="sm-theme" aria-label="Toggle light / dark theme"></button>' +
    '<div class="sm-right"><button class="sm-book book-toggle" type="button" aria-label="Open the portfolio as a book" data-duofy-show="landscape-and-foldables">' +
      '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 6.5C10.2 5.1 7.6 4.5 4 4.5v13c3.6 0 6.2.6 8 2 1.8-1.4 4.4-2 8-2v-13c-3.6 0-6.2.6-8 2z"/><path d="M12 6.5v13"/></svg>' +
    '</button>' +
    (here === '/globe/' ? '' : '<a class="sm-globe" href="/globe/" aria-label="Globe view" title="Globe view"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-3 3.2-3 14.8 0 18M12 3c3 3.2 3 14.8 0 18"/></svg></a>') +
    '<div class="sm-lang"><button type="button" aria-haspopup="true" aria-expanded="false" aria-label="Language"></button><ul hidden></ul></div>' +
    '<button class="sm-toggle" type="button" aria-label="Open menu" aria-expanded="false">' +
      '<svg class="tg" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle class="d1" cx="12" cy="8" r="2" fill="currentColor"/><circle class="d2" cx="12" cy="8" r="2" fill="currentColor"/><circle class="d3" cx="12" cy="16" r="2" fill="currentColor"/><circle class="d4" cx="12" cy="16" r="2" fill="currentColor"/></svg>' +
    '</button></div>';
  var bk = frame.querySelector('.sm-back');
  if (bk) bk.addEventListener('click', function (e) { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); window.scarBack(); });
  var overlay = document.createElement('div');
  overlay.className = 'sm-overlay';
  var panel = document.createElement('nav');
  panel.className = 'sm-panel notranslate';
  panel.setAttribute('translate', 'no');
  panel.setAttribute('aria-label', 'Menu');
  var SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>';
  panel.innerHTML = LINKS.map(link).join('') + '<div class="sm-foot">' + FOOT.map(link).join('') + '</div>';
  // light / dark: the choice is kept for the whole site (pages that support html.dark follow it)
  var themeBtn = frame.querySelector('.sm-theme');
  themeBtn.innerHTML = SUN.replace('<svg ','<svg class="sm-sun" ') + MOON.replace('<svg ','<svg class="sm-moon" ');
  function paintTheme() { themeBtn.setAttribute('aria-pressed', document.documentElement.classList.contains('dark') ? 'true' : 'false'); }
  try { var savedTheme = localStorage.getItem('scarlat-theme'); if (savedTheme) document.documentElement.classList.toggle('dark', savedTheme === 'dark'); } catch (e) {}
  paintTheme();
  themeBtn.addEventListener('click', function () { var d = !document.documentElement.classList.contains('dark'); document.documentElement.classList.toggle('dark', d); try { localStorage.setItem('scarlat-theme', d ? 'dark' : 'light'); } catch (e) {} paintTheme(); });
  new MutationObserver(paintTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

  document.body.appendChild(overlay);
  document.body.appendChild(panel);
  document.body.appendChild(frame);

  // language: the letter opens a list with the full names (translate.js does the switching)
  (function () {
    var NAMES = [['en', 'English'], ['de', 'Deutsch'], ['es', 'Espa\u00f1ol'], ['kr', '\ud55c\uad6d\uc5b4'], ['jp', '\u65e5\u672c\u8a9e']];
    var box = frame.querySelector('.sm-lang'), b = box.querySelector('button'), ul = box.querySelector('ul'), cur = 'en';
    try { cur = localStorage.getItem('scarlat-lang') || 'en'; } catch (e) {}
    function paint() { var n = NAMES.filter(function (x) { return x[0] === cur; })[0] || NAMES[0]; b.textContent = n[1].charAt(0); ul.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x.dataset.lang === n[0]); }); }
    function show(on) { ul.hidden = !on; b.setAttribute('aria-expanded', String(on)); document.documentElement.classList.toggle('sm-langs', on); }
    ul.innerHTML = NAMES.map(function (n) { return '<li><button type="button" data-lang="' + n[0] + '">' + n[1] + '</button></li>'; }).join('') + '<li style="padding:8px 18px 10px;font-size:11px;line-height:1.35;opacity:.65;text-transform:none;letter-spacing:0">Translated by Google, which receives your IP address</li>';
    b.addEventListener('click', function () { show(ul.hidden); });
    ul.addEventListener('click', function (e) { var x = e.target.closest('button'); if (!x) return; cur = x.dataset.lang; paint(); show(false); if (window.ScarLang) window.ScarLang.set(cur); else { try { localStorage.setItem('scarlat-lang', cur); } catch (er) {} location.reload(); } });
    document.addEventListener('click', function (e) { if (!ul.hidden && !box.contains(e.target)) show(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !ul.hidden) { e.preventDefault(); e.stopImmediatePropagation(); show(false); } }, true);
    paint();
  })();

  var btn = frame.querySelector('.sm-toggle');
  function set(open) {
    document.documentElement.classList.toggle('sm-open', open);
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); set(!document.documentElement.classList.contains('sm-open')); });
  overlay.addEventListener('click', function () { set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  // ---- Chat: same avatar button as home; the chat itself is the home page in chat-only mode (/?chat),
  // loaded into a side panel on first open so these pages stay light.
  css.textContent +=
    '.sc-toggle{position:fixed;right:20px;bottom:20px;z-index:100011;width:70px;height:70px;padding:0;border-radius:50%;overflow:hidden;cursor:pointer;' +
      'background:rgba(255,255,255,.85);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:2px solid rgba(0,0,0,.1);box-shadow:0 4px 20px rgba(0,0,0,.15);transition:transform .3s ease,box-shadow .3s ease}' +
    '.sc-toggle:hover{transform:scale(1.1) rotate(5deg);box-shadow:0 6px 30px rgba(0,0,0,.25)}' +
    '.sc-toggle img{width:100%;height:100%;object-fit:cover;border-radius:50%;display:block}' +
    '.sc-panel{position:fixed;z-index:100012;top:76px;right:20px;bottom:20px;width:380px;max-width:calc(100vw - 40px);border-radius:20px;overflow:hidden;' +
      'background:rgba(255,255,255,.92);backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px);border:1px solid rgba(0,0,0,.1);box-shadow:0 20px 60px rgba(0,0,0,.18);' +
      'opacity:0;pointer-events:none;transform:translateY(20px) scale(.95);transition:opacity .3s ease,transform .3s ease}' +
    '.sc-open .sc-panel{opacity:1;pointer-events:all;transform:none}' +
    '.sc-panel iframe{width:100%;height:100%;border:0;display:block;background:transparent}' +
    '.sm-panel .sc-toggle{position:static;flex:none;width:64px;height:64px;margin:18px auto 6px;display:block}' +
    '@media (max-width:768px){.sc-toggle{width:56px;height:56px}.sc-panel{top:68px}.sm-panel .sc-toggle{width:60px;height:60px}}';
  var chatBtn = document.createElement('button');
  chatBtn.type = 'button';
  chatBtn.className = 'sc-toggle';
  chatBtn.setAttribute('aria-label', 'Open chat');
  chatBtn.innerHTML = '<img src="https://scar.lat/signature/chris-scarlat.gif" alt="">';
  var chatPanel = document.createElement('div');
  chatPanel.className = 'sc-panel';
  chatPanel.setAttribute('role', 'dialog');
  chatPanel.setAttribute('aria-label', 'Chat with Chris');
  document.body.appendChild(chatPanel);
  // the chat face lives only inside the open menu, above the footer links
  var foot = panel.querySelector('.sm-foot'); panel.insertBefore(chatBtn, foot);
  function setChat(open) {
    if (open && !chatPanel.querySelector('iframe')) {
      var f = document.createElement('iframe');
      f.src = '/?chat';
      f.title = 'Chat with Chris';
      f.setAttribute('allowtransparency', 'true');
      f.addEventListener('load', function () { f.setAttribute('data-ready', '1'); });
      chatPanel.appendChild(f);
    }
    document.documentElement.classList.toggle('sc-open', open);
    chatBtn.setAttribute('aria-label', open ? 'Close chat' : 'Open chat');
    if (open) set(false);
  }
  window.openChat = function () { setChat(true); };
  window.openChatClaim = function (claim) {
    setChat(true);
    var f = chatPanel.querySelector('iframe'); if (!f) return;
    function go() { try { f.contentWindow.postMessage({ type: 'scar-chat-claim', subject: claim.subject, text: claim.text, label: claim.label }, location.origin); } catch (e) {} }
    if (f.getAttribute('data-ready')) go(); else f.addEventListener('load', go, { once: true });
  };
  chatBtn.addEventListener('click', function (e) { e.stopPropagation(); setChat(!document.documentElement.classList.contains('sc-open')); });
  window.addEventListener('message', function (e) { if (e.origin === location.origin && e.data && e.data.type === 'scar-chat-close') setChat(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setChat(false); });
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('[data-open-chat]'); if (a) { e.preventDefault(); setChat(true); } });

  // Duofy book (git submodule vendor/duofy) + the book icon's handler, unless the page already loads them
  if (!document.querySelector('link[href*="duofy.css"]')) {
    var dl = document.createElement('link'); dl.rel = 'stylesheet'; dl.href = '/vendor/duofy/duofy.css?v=1.1.0'; document.head.appendChild(dl);
  }
  if (!document.querySelector('script[src*="duofy.js"]')) {
    var dj = document.createElement('script'); dj.src = '/vendor/duofy/duofy.js?v=1.1.0'; dj.async = false; document.head.appendChild(dj);
  }
  if (!document.querySelector('script[src*="book.js"]')) {
    var bj = document.createElement('script'); bj.src = '/assets/book.js?v=20261127b'; bj.async = false; document.head.appendChild(bj);
  }

  // first-visit privacy bar (shared)
  if (!document.querySelector('script[src*="consent.js"]')) {
    var ck = document.createElement('script'); ck.src = '/assets/consent.js?v=20261229b'; document.head.appendChild(ck);
  }

  // keep clicks / wheel / touches inside the menu from reaching page handlers (gallery canvas, logo deck)
  ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'click'].forEach(function (t) {
    [panel, frame, overlay, chatBtn, chatPanel].forEach(function (el) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
  });
})();
(function(){var s=document.createElement('script');s.src='/assets/bottom-nav.js?v=20261229a';s.defer=true;document.head.appendChild(s);})();
(function(){var s=document.createElement('script');s.src='/assets/translate.js?v=3';s.defer=true;document.head.appendChild(s);})();
(function(){var s=document.createElement('script');s.src='/assets/glare.js?v=2';s.defer=true;document.head.appendChild(s);})();
