// Home page: two views of the projects, the grid (index-v2.js, which skips the grid when scarView is cloth but still runs menu and chat) and the cloth posters (cloth.js). Half of the visits get each one.
// Runs in <head> before anything is drawn. The pick lasts for the visit (sessionStorage); tapping the switch in the header is remembered.
// ?view=cloth or ?view=grid forces one. Nothing is sent anywhere.
(function () {
  var q = location.search, de = document.documentElement, K = 'scar-view', m = q.match(/[?&]view=(cloth|grid)\b/), v;
  function get(s) { try { var x = window[s].getItem(K); return x === 'cloth' || x === 'grid' ? x : null; } catch (e) { return null; } }
  function put(s, x) { try { window[s].setItem(K, x); } catch (e) {} }
  // these always need the grid: chat-only embeds, links to one project in the grid, the gravity test, less motion, search engines
  var only = /[?&](chat|gravity)\b/.test(q) || /^#case=/.test(location.hash) || window.top !== window ||
    matchMedia('(prefers-reduced-motion: reduce)').matches || !window.WebGL2RenderingContext || /bot|crawl|spider|slurp/i.test(navigator.userAgent);
  if (only) v = 'grid';
  else { v = m ? m[1] : get('localStorage') || get('sessionStorage') || (Math.random() < .5 ? 'cloth' : 'grid'); put('sessionStorage', v); }
  window.scarView = v;
  window.scarViewSet = function (x, keep) { put('sessionStorage', x); if (keep) put('localStorage', x); location.replace(location.pathname); };
  if (v === 'cloth') {
    de.classList.add('cloth');
    document.write('<link rel="stylesheet" href="/assets/cloth.css?v=20270101a"><script src="/assets/cloth.js?v=20270101a" defer><\/script>');
  }
  if (only) return;
  document.addEventListener('DOMContentLoaded', function () {
    var box = document.querySelector('.frame .frame-right'); if (!box) return;
    var to = v === 'cloth' ? 'grid' : 'cloth', b = document.createElement('button');
    b.type = 'button'; b.className = 'view-btn'; b.title = to === 'grid' ? 'Grid view' : 'Cloth view'; b.setAttribute('aria-label', b.title);
    b.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      (to === 'grid' ? '<rect x="4" y="4" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="1"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="1"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="1"/>'
        : '<path d="M5 4h14v14c-2.300 2.700-4.700 2.700-7 .8s-4.700-1.900-7 .8z"/><path d="M9.700 8v6M14.300 8v7"/>') + '</svg>';
    b.addEventListener('click', function (e) { e.stopPropagation(); window.scarViewSet(to, true); });
    box.insertBefore(b, box.firstChild);
    var s = document.createElement('style');
    s.textContent = '.frame .view-btn{order:-2;display:flex;align-items:center;justify-content:center;width:44px;height:44px;margin:-10px;padding:10px;box-sizing:border-box;border:0;background:none;color:inherit;cursor:pointer;opacity:.9}' +
      '.frame .view-btn:hover{opacity:1}.frame .view-btn:focus-visible{outline:2px solid currentColor;border-radius:8px}body.zoom-mode .view-btn{opacity:0;pointer-events:none}' +
      // room for the new button: on phones the globe is in the bottom menu; the open language list needs the space too
      '@media (max-width:768px){.frame .frame-right .globe-link{display:none!important}}.frame-right:has(.header-lang:hover,.header-lang:focus-within) :is(.view-btn,.globe-link){opacity:0!important;pointer-events:none}';
    document.head.appendChild(s);
  });
})();
