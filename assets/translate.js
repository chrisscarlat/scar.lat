/* Language on the inner pages (case studies, globe, logos, gallery, music, imprint).
   The home page picks a language; here it carries on: the saved choice (localStorage "scarlat-lang") translates the page,
   and a small language row in the menu footer / page footer lets you change it. Same Google widget as the home page. */
(function () {
  if (window.ScarLang || document.getElementById('google_translate_element')) return; /* home page has its own */
  var LANG = { en: 'en', de: 'de', kr: 'ko', jp: 'ja', es: 'es' };
  var LABEL = { en: 'EN', de: 'DE', es: 'ES', kr: '한국어', jp: '日本語' };
  var saved = 'en';
  try { saved = localStorage.getItem('scarlat-lang') || 'en'; } catch (e) {}
  if (!LANG[saved]) saved = 'en';

  function keep() {                                   /* brand names stay as they are */
    ['.brand-name', '.cs-title', '.cs3-front', '.cs-panel-body b', '.sm-name', '.wk-nm'].forEach(function (s) {
      document.querySelectorAll(s).forEach(function (el) { el.classList.add('notranslate'); el.setAttribute('translate', 'no'); });
    });
  }
  var loaded = false;
  function load(cb) {
    if (loaded) return cb && cb(); loaded = true;
    var d = document.createElement('div'); d.id = 'google_translate_element'; d.style.display = 'none'; document.body.appendChild(d);
    window.googleTranslateElementInit = function () {
      new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'en,de,ko,ja,es', autoDisplay: false }, 'google_translate_element');
      if (cb) cb();
    };
    var s = document.createElement('script'); s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit'; document.head.appendChild(s);
    var st = document.createElement('style');
    st.textContent = '.goog-te-banner-frame,.skiptranslate iframe,#goog-gt-tt,.goog-te-balloon-frame{display:none!important}body{top:0!important}';
    document.head.appendChild(st);
  }
  var want;
  function drive(code) {
    var tries = 0, t = setInterval(function () {
      var sel = document.querySelector('select.goog-te-combo');
      if (sel && (sel.options.length || ++tries > 40)) {
        clearInterval(t); keep(); want = code; var n = 0;
        (function push() { /* the widget ignores a change that comes too early: repeat until the page is translated */
          if (code !== want || (n && (code === 'en' || /translated/.test(document.documentElement.className) && document.documentElement.lang.slice(0, 2) === code)) || n > 6) return;
          sel = document.querySelector('select.goog-te-combo') || sel;
          n++; sel.value = code; sel.dispatchEvent(new Event('change')); setTimeout(push, 900);
        })();
      }
      else if (++tries > 40) clearInterval(t);
    }, 200);
  }
  function set(code) {
    try { localStorage.setItem('scarlat-lang', code); } catch (e) {}
    mark(code);
    if (code === 'en') ['', '; domain=' + location.hostname, '; domain=.' + location.hostname].forEach(function (d) { document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d; });
    if (code === 'en' && !loaded) return; /* Google loads only for another language */
    load(function () { drive(LANG[code]); });
    if (loaded && window.google && google.translate) drive(LANG[code]);
  }
  function mark(code) {
    [].forEach.call(document.querySelectorAll('.sc-lang button'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.lang === code)); b.classList.toggle('on', b.dataset.lang === code); });
  }
  function row() {
    var r = document.createElement('div'); r.className = 'sc-lang notranslate'; r.setAttribute('translate', 'no'); r.setAttribute('role', 'group'); r.setAttribute('aria-label', 'Language');
    r.innerHTML = Object.keys(LABEL).map(function (k) { return '<button type="button" data-lang="' + k + '"' + (k === 'kr' ? ' lang="ko"' : k === 'jp' ? ' lang="ja"' : '') + '>' + LABEL[k] + '</button>'; }).join('');
    r.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) set(b.dataset.lang); });
    return r;
  }
  function mount() {
    var css = document.createElement('style');
    css.textContent = '.sc-lang{display:flex;flex-wrap:wrap;gap:6px 14px;font:500 12px/1 Geist,Helvetica,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase}' +
      '.sc-lang button{border:0;background:none;padding:6px 0;color:inherit;opacity:.55;cursor:pointer;font:inherit;letter-spacing:inherit}' +
      '.sc-lang button:hover,.sc-lang button.on{opacity:1}.sc-lang button.on{text-decoration:underline;text-underline-offset:4px}' +
      'footer .sc-lang{justify-content:center;margin-top:18px}.sm-foot .sc-lang{margin-top:6px}';
    document.head.appendChild(css);
    mark(saved);
    if (saved !== 'en') set(saved);
  }
  window.ScarLang = { set: set };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
