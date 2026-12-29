// Phones: a fixed menu at the bottom with every main page, the chat last. Loaded on the home page and by site-menu.js.
(function () {
  if (window.CHAT_ONLY || document.querySelector('.bn') || /[?&]chat\b/.test(location.search) || window.top !== window) return;
  var here = location.pathname.replace(/index\.html$/, '');
  var I = {
    home: '<path d="M4 11l8-7 8 7v9h-5.500v-6h-5v6H4z"/>',
    logos: '<circle cx="8" cy="8" r="4"/><path d="M14 4h6v8h-6zM4 20l4-6 4 6zM15 16h5v4h-5z"/>',
    gallery: '<rect x="3.500" y="4.500" width="17" height="15" rx="1.500"/><path d="M4 16l5-5 4 4 2.500-2.500L20 17"/><circle cx="15.500" cy="9" r="1.300"/>',
    music: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="2.500"/><path d="M12 6.500A5.500 5.500 0 0 1 17.500 12"/>',
    globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c-3 3-3 14 0 17M12 3.500c3 3 3 14 0 17"/>',
    chat: '<path d="M4 5h16v11h-8l-4.500 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'
  };
  var L = [['/', 'Home', 'home'], ['/logos/', 'Logos', 'logos'], ['/gallery/', 'Gallery', 'gallery'], ['/music/', 'Music', 'music'], ['/globe/', 'Globe', 'globe']];
  function svg(k) { return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + I[k] + '</svg>'; }
  var css = document.createElement('style');
  css.textContent = '.bn{display:none}' +
    '@media (max-width:768px){:root{--bn:calc(60px + env(safe-area-inset-bottom,0px))}' +
      '.bn{position:fixed;left:0;right:0;bottom:0;z-index:100007;display:flex;box-sizing:border-box;height:var(--bn);padding:0 max(4px,env(safe-area-inset-right,0px)) env(safe-area-inset-bottom,0px) max(4px,env(safe-area-inset-left,0px));' +
        'background:rgba(255,255,255,.94);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#16161a;border-top:1px solid rgba(0,0,0,.12);font-family:Geist,Helvetica,Arial,sans-serif;transition:transform .35s cubic-bezier(.33,1,.68,1),visibility 0s}' +
      '.bn a,.bn button{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;padding:0;margin:0;border:0;background:none;color:inherit;text-decoration:none;font:500 11px/1 Geist,Helvetica,Arial,sans-serif;letter-spacing:0;text-transform:none;opacity:.62;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '.bn [aria-current],.bn button[aria-expanded="true"]{opacity:1;font-weight:700}.bn [aria-current] svg{stroke-width:2.2}' +
      '.bn a:focus-visible,.bn button:focus-visible{outline:2px solid currentColor;outline-offset:-4px;border-radius:10px;opacity:1}' +
      '.bn.bn-dark{background:rgba(22,22,26,.94);color:#f4f4f6;border-color:rgba(255,255,255,.16)}' +
      // out of the way while something fills the screen
      'body.zoom-mode .bn,body.gravity-on .bn,body.cs-open .bn,.sm-open .bn,.bn-hide .bn{transform:translateY(105%);visibility:hidden;transition:transform .3s ease,visibility 0s .3s}' +
      'body>footer,.wk-page footer{margin-bottom:var(--bn)!important}' +
      '.sc-panel{bottom:calc(var(--bn) + 10px)!important}.ck-bar,.ck-note{bottom:calc(var(--bn) + 12px)!important}body.zoom-mode .ck-bar,body.zoom-mode .ck-note{bottom:calc(16px + env(safe-area-inset-bottom,0px))!important}' +
      'html.bn-chat:not(.chat-only) .chat-widget{display:block!important}html.bn-chat .chat-widget .chat-toggle{display:none!important}html.bn-chat .chat-widget .chat-window{bottom:calc(var(--bn) + 10px)!important;height:auto!important;max-height:none!important}}' +
    '@media (prefers-reduced-motion:reduce){.bn{transition:none!important}}@media print{.bn{display:none!important}}';
  document.head.appendChild(css);
  var nav = document.createElement('nav');
  nav.className = 'bn notranslate'; nav.setAttribute('translate', 'no'); nav.setAttribute('aria-label', 'Main pages');
  nav.innerHTML = L.map(function (l) { return '<a href="' + l[0] + '"' + (l[0] === here ? ' aria-current="page"' : '') + '>' + svg(l[2]) + '<span>' + l[1] + '</span></a>'; }).join('') +
    '<button type="button" aria-expanded="false">' + svg('chat') + '<span>Chat</span></button>';
  document.body.appendChild(nav);
  var chat = nav.querySelector('button'), de = document.documentElement;

  // home has the chat itself; the other pages open it in a panel (site-menu.js)
  var own = document.querySelector('.chat-widget');
  function isOpen() { return own ? own.classList.contains('open') : de.classList.contains('sc-open'); }
  function paint() { var o = isOpen(); chat.setAttribute('aria-expanded', String(o)); if (own) { if (o) de.classList.add('bn-chat'); else de.classList.remove('bn-chat'); } }
  new MutationObserver(paint).observe(own || de, { attributes: true, attributeFilter: ['class'] });
  chat.addEventListener('click', function () {
    if (isOpen()) { if (own) own.classList.remove('open'); else window.postMessage({ type: 'scar-chat-close' }, location.origin); }
    else if (window.openChat) window.openChat();
  });
  // the home menu covers the page: hide the bar under it
  var fr = document.querySelector('.frame');
  if (fr) { var m = function () { de.classList.toggle('bn-hide', fr.classList.contains('menu-open')); }; new MutationObserver(m).observe(fr, { attributes: true, attributeFilter: ['class'] }); m(); }
  // dark bar on dark pages, whatever makes them dark
  function tone() { var c = (getComputedStyle(document.body).backgroundColor.match(/[\d.]+/g) || []).map(Number); nav.classList.toggle('bn-dark', c.length > 2 && c[3] !== 0 ? c[0] + c[1] + c[2] < 300 : de.classList.contains('dark')); }
  tone(); new MutationObserver(function () { tone(); setTimeout(tone, 700); }).observe(de, { attributes: true, attributeFilter: ['class'] });
  // taps on the bar never reach the page behind it
  ['pointerdown', 'mousedown', 'touchstart', 'wheel', 'click'].forEach(function (t) { nav.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
})();
