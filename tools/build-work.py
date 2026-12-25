#!/usr/bin/env python3
"""Build the static case study pages and the brand index for scar.lat.

Reads   assets/case-studies.js  (texts and images, also used by the home page viewer)
        tools/work.json         (slugs, industry groups, checked facts)
        logos/index.html        (brands on the logo page)
Writes  work/<slug>/index.html, work/index.html, sitemap.xml,
        and the generated blocks in index.html between BUILD-WORK markers.

Run from the repo root:  python3 tools/build-work.py
"""
import html, json, os, re, sys
from datetime import date

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = 'https://scar.lat'
TODAY = date.today().isoformat()
PERSON = {"@type": "Person", "@id": SITE + "/#person", "name": "Chris Scarlat", "url": SITE + "/"}


def rd(p):
    with open(os.path.join(ROOT, p), encoding='utf-8') as f:
        return f.read()


def wr(p, s):
    p = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(s)


def e(s):
    return html.escape(s or '', quote=True)


def plain(s):
    """House style: no em or en dashes."""
    s = s or ''
    s = re.sub(r'(\d)\s*[–—]\s*(\d)', r'\1 to \2', s)
    s = re.sub(r'\s+[–—]\s+(.+?)\s+[–—]\s+', r', \1, ', s)  # paired dashes: an aside
    s = re.sub(r'\s*[–—]\s*', ', ', s)
    return s


def absu(u):
    if not u:
        return u
    if u.startswith('http'):
        return u
    return '/' + re.sub(r'^\./', '', u)


DATA = json.loads(re.search(r'=\s*(\{[\s\S]*\})\s*;?\s*$', rd('assets/case-studies.js')).group(1))
META = json.loads(rd('tools/work.json'))
GROUPS = META['groups']
CASES = META['cases']
BY_SLUG = {c['slug']: c for c in CASES}
TODO = []  # (slug or area, text)

# --- images -----------------------------------------------------------------
GENERIC = re.compile(r'^(\d|photo-|w\d+|vidgif|cover|a3|ins-|nalepastr|svgdcf|20\d\d|new-|2mb)', re.I)


def nice_name(u):
    n = re.sub(r'\.[a-z0-9]+$', '', u.rsplit('/', 1)[-1], flags=re.I)
    n = re.sub(r'-\d+x\d+$', '', n)
    return n


def img_alt(case, u, section=None):
    n = nice_name(u)
    if u.startswith('http') and GENERIC.search(n):
        return None
    words = re.sub(r'[-_]+', ' ', n).strip()
    words = re.sub(r'\b(after|before)\b', '', words).strip()
    words = re.sub(r'\s+\d+$', '', words).strip() or words
    base = case['name']
    if section:
        return '%s, %s: %s' % (base, plain(section), words)
    return '%s: %s' % (base, words)


def figure(case, u, section=None, n=0):
    if u.startswith('compare:'):  # before / after slider in the viewer: both images on the page
        parts = u[8:].split('|')
        before, after = parts[0], parts[-1]
        imgs = ''.join('<img src="%s" alt="%s" loading="lazy" decoding="async" draggable="false">' % (
            e(absu(x)), e('%s (%s)' % (img_alt(case, x, section).replace(' before', ''), label)))
            for x, label in ((before, 'before'), (after, 'after')))
        return '<figure class="cs-cmp" data-cmp>%s</figure>' % imgs
    alt = img_alt(case, u, section)
    if alt is None:
        TODO.append((case['slug'], 'Alt text for image %s (file name says nothing about it).' % u))
        alt = '%s, image %d' % (case['name'], n)
    return '<figure data-rev><img src="%s" alt="%s" loading="lazy" decoding="async"></figure>' % (e(absu(u)), e(alt))


# --- facts ------------------------------------------------------------------
def facts(c, d):
    out = []
    def add(label, val):
        if val:
            out.append((label, plain(val)))
    add('Client', d.get('client'))
    add('Industry', d.get('industry'))
    add('City', c['city'] if 'city' in c else d.get('city'))
    add('Year', c.get('year'))
    add('My role', c.get('role'))
    add('What I did', c.get('did') or d.get('deliverables'))
    add('Result', c.get('result'))
    cf = c.get('conflicts') or {}
    labels = {'year': 'Year', 'role': 'My role', 'result': 'Result', 'city': 'City', 'name': 'Name'}
    for f, v in cf.items():
        TODO.append((c['slug'], '%s has more than one version, so it is left off the page: %s. Which one is right?' % (labels[f], v)))
    for f in ('year', 'role', 'result'):
        if not c.get(f) and f not in cf:
            TODO.append((c['slug'], '%s: not in the repo yet.' % labels[f]))
    return out


def description(d):
    paras = d.get('paras') or []
    t = plain(paras[0]) if paras else ''
    if len(t) > 158:
        t = t[:155].rsplit(' ', 1)[0] + '…'
    return t


CSS = """
*{margin:0;padding:0;box-sizing:border-box}
html{background:#fff;color:#16161a;-webkit-text-size-adjust:100%}
body{font-family:Geist,Helvetica,Arial,sans-serif;font-size:17px;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:inherit}
.skip{position:absolute;left:-9999px}.skip:focus{left:16px;top:16px;z-index:9;background:#16161a;color:#fff;padding:8px 12px;border-radius:8px}
.wk-top{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:22px 28px;text-transform:uppercase;font-size:14px;font-weight:600}
.wk-top a{text-decoration:none}.wk-grid{display:block;fill:currentColor}.wk-top nav a:has(.wk-grid){display:inline-flex;align-items:center}.wk-top nav{display:flex;flex-wrap:wrap;gap:6px 22px}.wk-top nav a{opacity:.6}.wk-top nav a:hover,.wk-top nav a[aria-current]{opacity:1}
.wk-head{background:var(--bc,#f3f2ef);color:var(--bt,#16161a);padding:72px 28px 56px}
.wk-head>*{max-width:1080px;margin-left:auto;margin-right:auto}
.wk-kicker{font-size:12px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;opacity:.7}
h1{font-size:clamp(40px,7vw,88px);line-height:.98;letter-spacing:-.03em;font-weight:700;margin-top:10px}
.wk-facts{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:18px 32px;margin-top:40px}
.wk-facts dt{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;opacity:.65}
.wk-facts dd{margin-top:4px;font-size:16px}
.wk-facts .wide{grid-column:1/-1}.wk-facts .wide dd{max-width:680px}
.wk-body{max-width:1080px;margin:0 auto;padding:56px 28px 40px}
.wk-hero img{display:block;width:100%;height:auto;border-radius:6px}
.wk-sec{margin-top:64px;display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
.wk-sec h2{font-size:clamp(24px,3vw,34px);line-height:1.15;letter-spacing:-.01em}
.wk-sec p{max-width:680px}
.wk-figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:16px}
.wk-figs figure:only-child{grid-column:1/-1}
.wk-figs img{display:block;width:100%;height:auto;border-radius:4px;background:#f3f2ef}
.wk-more{margin-top:72px;padding-top:28px;border-top:1px solid #e6e4df;display:flex;flex-wrap:wrap;justify-content:space-between;gap:16px;font-size:15px}
.wk-src{margin-top:40px;font-size:15px;color:#55554f}
footer{border-top:1px solid #e6e4df;margin-top:40px;padding:28px;font-size:14px;color:#55554f;display:flex;flex-wrap:wrap;gap:8px 24px;justify-content:center}
.vh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
sup.bm{font-size:.6em;line-height:0;vertical-align:.75em;color:#6b6b66;font-weight:400;white-space:nowrap}
.bd{display:block;font-size:.8em;color:#6b6b66}
abbr[title]{text-decoration:none;cursor:help}
.sw-tabs{display:none;gap:0;font-size:14px;font-weight:600;text-transform:uppercase;letter-spacing:.02em}
.sw-on .sw-tabs{display:flex}
.sw-tabs button{font:inherit;letter-spacing:inherit;text-transform:inherit;color:inherit;background:none;border:0;padding:6px 0;cursor:pointer;opacity:.55;text-decoration:none}
.sw-tabs button+button::before{content:"·" / "";display:inline-block;padding:0 .6em;opacity:.7}
.sw-tabs button:hover{opacity:.85}
.sw-tabs button[aria-selected=true]{opacity:1;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.sw-tabs button:focus-visible{outline:2px solid currentColor;outline-offset:2px;border-radius:2px}
.wk-index h2{font-size:clamp(22px,2.6vw,30px);line-height:1.15;letter-spacing:-.01em;margin-top:48px}
.wk-index ul{list-style:none;margin-top:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px 32px}
.wk-index li a{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:rgba(22,22,26,.3)}
.wk-index li a:hover{text-decoration-color:currentColor}
.sw-on .sw-view h2:first-child{margin-top:32px}
@media (max-width:640px){.nm-f{display:none}h1{font-size:clamp(28px,9vw,40px)!important}body{font-size:16px}.wk-top{padding:16px;font-size:13px;flex-direction:column;align-items:flex-start}.wk-head{padding:48px 16px 40px}.wk-body{padding:40px 16px 32px}.wk-sec{margin-top:48px}}
"""


def head(title, desc, canon, image, ld, extra=''):
    return '''<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <link rel="manifest" href="/site.webmanifest">
  <title>%(t)s</title>
  <meta name="description" content="%(d)s">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="%(c)s">
  <link rel="icon" href="/fav/fav.ico" sizes="any">
  <link rel="icon" href="/fav/fav.svg">
  <link rel="stylesheet" href="/assets/geist.css">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Chris Scarlat">
  <meta property="og:url" content="%(c)s">
  <meta property="og:title" content="%(t)s">
  <meta property="og:description" content="%(d)s">
  <meta property="og:image" content="%(i)s">
  <meta property="og:locale" content="en_US">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="%(t)s">
  <meta name="twitter:description" content="%(d)s">
  <meta name="twitter:image" content="%(i)s">
  <style>%(css)s</style>
<link rel="stylesheet" href="/assets/titles.css?v=20261225a">
%(x)s%(ld)s</head>
''' % {'t': e(title), 'd': e(desc), 'c': e(canon), 'i': e(image), 'css': CSS, 'ld': ld, 'x': extra}


def lk(href, text, attrs=''):
    return '<a class="lk" href="%s"%s>%s<span class="lk-l"></span></a>' % (href, attrs, text)


GRID_ICON = ('<svg class="wk-grid" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" focusable="false">'
             '<rect x="1" y="1" width="7" height="7" rx="1"/><rect x="10" y="1" width="7" height="7" rx="1"/>'
             '<rect x="1" y="10" width="7" height="7" rx="1"/><rect x="10" y="10" width="7" height="7" rx="1"/></svg>')

GLOBE_ICON = ('<svg class="wk-grid wk-globe" viewBox="0 0 18 18" width="18" height="18" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.3">'
              '<circle cx="9" cy="9" r="7.6"/><ellipse cx="9" cy="9" rx="3.2" ry="7.6"/><path d="M1.5 9h15M2.6 5h12.8M2.6 13h12.8"/></svg>')


def top(current, fancy=False):
    nav = [('/', 'Home'), ('/work/', GRID_ICON), ('/logos/', 'Logo design'), ('/gallery/', 'Gallery'), ('/music/', 'Music'), ('/globe/', GLOBE_ICON)]
    if fancy:
        links = ''.join(lk(h, t, (' aria-current="page"' if h == current else '') + (' aria-label="All case studies" title="All case studies"' if h == '/work/' else (' aria-label="Projects on the globe" title="Projects on the globe"' if h == '/globe/' else ''))) for h, t in nav)
        return ('<a class="skip" href="#main">Skip to content</a>\n<header class="wk-top">%s'
                '<nav aria-label="Site">%s</nav></header>\n' % ('<a class="wk-bk" href="/" aria-label="Back" onclick="if(history.length>1&&document.referrer.indexOf(location.host)>-1){history.back();return false}">&#8249;</a>', links))
    links = ''.join('<a href="%s"%s%s>%s</a>' % (h, ' aria-current="page"' if h == current else '', ' aria-label="All case studies" title="All case studies"' if h == '/work/' else (' aria-label="Projects on the globe" title="Projects on the globe"' if h == '/globe/' else ''), t) for h, t in nav)
    return ('<a class="skip" href="#main">Skip to content</a>\n<header class="wk-top"><a class="wk-bk" href="/" aria-label="Back" onclick="if(history.length>1&&document.referrer.indexOf(location.host)>-1){history.back();return false}">&#8249;</a>'
            '<nav aria-label="Site">%s</nav></header>\n' % links)


FOOT = ('<footer><a href="mailto:chris@scar.lat">chris@scar.lat</a><a href="https://calendar.scar.lat">Book a call</a>'
        '<a href="https://linkedin.com/in/scarlat">LinkedIn</a><a href="/imprint/">Imprint</a></footer>\n')


def ld_script(obj):
    return '  <script type="application/ld+json">%s</script>\n' % json.dumps(obj, ensure_ascii=False)


def figs_html(figs):
    if figs and all('/screens/' in f for f in figs):  # phone screens: shown at their own 375 px width, never scaled
        return '<div class="cs-car" data-car><div class="cs-phones">%s</div></div>' % ''.join(figs)
    return '<div class="cs-figs">%s</div>' % ''.join(figs)


THUMB_FALLBACK = {'amazon-credit-card-app': 'img/amazon-app-poster.webp'}


def gif_still(u, slug):
    """A still JPG from the middle of a GIF, so a card can show it without loading the animation."""
    from PIL import Image
    src = os.path.join(ROOT, u.lstrip('./'))
    out = 'case-studies/thumbs/%s.jpg' % slug
    try:
        os.makedirs(os.path.join(ROOT, 'case-studies/thumbs'), exist_ok=True)
        im = Image.open(src)
        im.seek(max(0, getattr(im, 'n_frames', 1) // 3))
        im = im.convert('RGB')
        im.thumbnail((900, 900))
        im.save(os.path.join(ROOT, out), quality=80, optimize=True)
        return absu(out)
    except Exception:
        return None


def case_thumb(c):
    if c['slug'] in THUMB_FALLBACK:
        return absu(THUMB_FALLBACK[c['slug']])
    d = DATA[c['key']]
    cands = ([d.get('hero')] + [u for st in d.get('story') or [] for u in st.get('images') or []] + list(d.get('images') or []))
    for u in cands:
        if u and not u.startswith('compare:') and '/screens/' not in u and re.search(r'\.(jpe?g|png|webp)$', u, re.I):
            return absu(u)
    for u in cands:
        if u and not u.startswith('http') and u.lower().endswith('.gif'):
            return gif_still(u, c['slug'])
    return None


def case_card(c, label):
    t = case_thumb(c)
    img = '<img src="%s" alt="%s, preview" loading="lazy" decoding="async">' % (e(t), e(c['name'])) if t else ''
    return ('<a class="cs-card" href="/work/%s/">%s<span class="cs-card-t"><small>%s</small><b>%s</b></span></a>'
            % (c['slug'], img, label, e(c['name'])))


# --- brand theme, key-fact cards, elastic end panel ---------------------------
def _lum(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(x * 2 for x in h)
    r, g, b = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    return .2126 * f(r) + .7152 * f(g) + .0722 * f(b)


def _ink(bg):
    return '#16161a' if _lum(bg) > .35 else '#ffffff'


def brand_theme(c):
    """Colours and font of a case: its brand config when it has one, else the colours in the case data."""
    d = DATA[c['key']]
    cols, font = [], None
    p = os.path.join(ROOT, 'assets/brands/%s.json' % c['slug'])
    if os.path.exists(p):
        j = json.load(open(p))
        cols = [x['hex'] for x in j.get('colors') or [] if re.fullmatch(r'#[0-9a-fA-F]{6}', x.get('hex') or '')]
        font = (j.get('font') or {}).get('stack')
    bc = d.get('brandColor')
    if bc and re.fullmatch(r'#[0-9a-fA-F]{6}', bc) and bc.lower() not in [x.lower() for x in cols]:
        cols.append(bc) if cols else cols.insert(0, bc)
    if not cols:
        cols = ['#16161a']
    while len(cols) < 4:
        cols.append(['#16161a', '#f4f1ec', '#ffffff'][len(cols) % 3] if cols[0].lower() not in ('#16161a',) else '#f4f1ec')
    return {'cols': cols, 'font': font}


def cards_html(c, d, fs):
    """Cards from real quotes (work.json: "quotes") first, then key facts from the case data. Nothing is made up."""
    th = brand_theme(c)
    cards = []
    for q in c.get('quotes') or []:
        cards.append(('quote', q['text'], '%s, %s' % (q['name'], q['role']) if q.get('role') else q['name']))
    fd = dict(fs)
    if fd.get('Result'):
        cards.append(('fact', 'Result', fd['Result']))
    if fd.get('My role'):
        cards.append(('fact', 'My role', fd['My role']))
    if fd.get('What I did'):
        cards.append(('fact', 'What I did', fd['What I did']))
    where = ' · '.join(x for x in (fd.get('City'), fd.get('Year')) if x)
    if where:
        cards.append(('fact', 'Where and when', where))
    cards = cards[:5]
    if len(cards) < 2:
        return ''
    if not c.get('quotes'):
        TODO.append((c['slug'], 'Quotes: no real client quote in the repo yet, so the cards show key facts. Send a quote, name and role to replace them.'))
    items = []
    for i, k in enumerate(cards):
        rest = [x for x in th['cols'][1:] if x.lower() != th['cols'][0].lower()] or ['#16161a']
        bg = rest[i % len(rest)]
        if k[0] == 'quote':
            inner = '<blockquote><p>%s</p><footer>%s</footer></blockquote>' % (e(k[1]), e(k[2]))
        else:
            inner = '<small>%s</small><p>%s</p>' % (e(k[1]), e(k[2]))
        items.append('<li><div class="cs3-card cs3-back" style="--cb:%s;--ct:%s">%s</div></li>' % (bg, _ink(bg), inner))
    p0 = th['cols'][0]
    style = ' style="--c0:%s;--t0:%s%s"' % (p0, _ink(p0), (';--cf:%s' % e(th['font'])) if th['font'] else '')
    return ('<section class="cs3" data-cards aria-labelledby="cs3-h"%s><div class="cs3-in"><h2 id="cs3-h" class="cs3-h">Key facts</h2>'
            '<div class="cs3-stage"><div class="cs3-card cs3-front" aria-hidden="true"><span>%s</span></div><ol class="cs3-list">%s</ol></div></div></section>'
            % (style, e(c['name']), ''.join(items)))


def end_html(c, prv, nxt):
    """Always a plain Next case link; JS adds the elastic pull panel on top of it."""
    th = brand_theme(nxt)
    cu = brand_theme(c)
    bg = th['cols'][0]
    st = '--nc:%s;--nt:%s%s' % (bg, _ink(bg), (';--nf:%s' % e(th['font'])) if th['font'] else '')
    attrs = ('data-next="/work/%s/" data-cur-name="%s" data-cur-c="%s" data-cur-t="%s" data-cur-f="%s" data-next-c="%s"'
             % (nxt['slug'], e(c['name']), cu['cols'][0], _ink(cu['cols'][0]), e(cu['font'] or ''), bg))
    return ('<section class="cs-end" data-end %s aria-label="Next case" style="%s">'
            '<a class="cs-end-link" href="/work/%s/" rel="next">Next case: %s <span aria-hidden="true">&rarr;</span></a>'
            '<div class="cs-panel" aria-hidden="true"><svg class="cs-panel-edge" viewBox="0 0 1000 160" preserveAspectRatio="none"><path d="M0,160 L1000,160 L1000,160 C1000,160 780,160 500,160 C220,160 0,160 0,160 Z"/></svg>'
            '<div class="cs-panel-body"><small>Next case</small><b>%s</b><a href="/work/%s/" tabindex="-1">Previous case</a></div></div></section>'
            % (attrs, st, nxt['slug'], e(nxt['name']), e(nxt['name']), prv['slug']))


def build_case(c, prev, nxt):
    d = DATA[c['key']]
    url = '%s/work/%s/' % (SITE, c['slug'])
    fs = facts(c, d)
    desc = description(d)
    if not desc:
        TODO.append((c['slug'], 'Text: no description.'))
    hero = d.get('hero')
    og = absu(hero) if hero and not hero.startswith('http') and re.search(r'\.(jpe?g|png|webp)$', hero, re.I) else '/img/og.jpg'
    og = SITE + og
    seen = set()

    body = []
    n = 0
    if hero:
        seen.add(hero)
        n += 1
        alt = img_alt(c, hero)
        if alt is None:
            TODO.append((c['slug'], 'Alt text for the hero image %s.' % hero))
            alt = '%s, main image' % c['name']
        body.append('<figure class="cs-hero" data-rev><img src="%s" alt="%s" fetchpriority="high"></figure>' % (e(absu(hero)), e(alt)))

    story = d.get('story') or []
    if story:
        for i, s in enumerate(story):
            figs = []
            for u in s.get('images') or []:
                if u in seen:
                    continue
                seen.add(u)
                n += 1
                figs.append(figure(c, u, s.get('title'), n))
            hid = 's%d' % (i + 1)
            body.append('<section class="cs-sec" aria-labelledby="%s" data-rev><span class="cs-ln"></span><h2 id="%s" data-lines>%s</h2><p data-lines>%s</p>%s</section>' % (
                hid, hid, e(plain(s.get('title'))), e(plain(s.get('text'))),
                figs_html(figs) if figs else ''))
        rest = [u for u in d.get('images') or [] if u not in seen]
    else:
        paras = ''.join('<p>%s</p>' % e(plain(p)) for p in d.get('paras') or [])
        body.append('<section class="cs-sec" aria-labelledby="s1" data-rev><span class="cs-ln"></span><h2 id="s1" data-lines>About the project</h2><div>%s</div></section>' % paras)
        rest = [u for u in d.get('images') or [] if u not in seen]
        if len(d.get('paras') or []) < 3:
            TODO.append((c['slug'], 'Text is short (%d paragraph%s). A fuller text may be on cultural.design: please paste it.' % (
                len(d.get('paras') or []), '' if len(d.get('paras') or []) == 1 else 's')))
    figs = []
    for u in rest:
        if u in seen or re.search(r'-\d+x\d+\.(jpe?g|png)$', u):  # skip the small copies cultural.design also serves
            continue
        seen.add(u)
        n += 1
        figs.append(figure(c, u, None, n))
    if figs:
        body.append('<section class="cs-sec" aria-labelledby="s-img" data-rev><span class="cs-ln"></span><h2 id="s-img" data-lines>More images</h2>%s</section>' % figs_html(figs))
    if any(u.startswith('http') for u in seen):
        TODO.append((c['slug'], 'Some images load from cultural.design. Copy them into the repo so the page does not depend on that site.'))
    if d.get('url'):
        body.append('<p class="cs-src">This project is also on %s.</p>' % lk(e(d['url']), 'cultural.design'))

    more = ('<nav class="cs-more" aria-label="More case studies"><span class="cs-ln top"></span>%s%s</nav>' % (
        case_card(prev, 'Previous').replace('class="cs-card"', 'class="cs-card prev"'),
        '<a class="cs-all" href="/work/" aria-label="All case studies" title="All case studies">%s</a>%s' % (
            GRID_ICON.replace('wk-grid', 'wk-grid cs-grid').replace('width="18" height="18"', 'width="26" height="26"'),
            case_card(nxt, 'Next').replace('class="cs-card"', 'class="cs-card next"'))))
    more += end_html(c, prev, nxt)
    cards = cards_html(c, d, fs)

    style = ''
    if d.get('brandColor'):
        style = ' style="--bc:%s;--bt:%s"' % (e(d['brandColor']), e(d.get('brandText') or '#16161a'))
    dl = ''.join('<div class="cs-row%s" style="--d:%dms"><dt>%s</dt><dd>%s</dd><span class="cs-ln"></span></div>' % (
        ' wide' if k == 'Result' else '', 120 + 90 * n_, e(k), e(v)) for n_, (k, v) in enumerate(fs))

    ld = {"@context": "https://schema.org", "@type": "CreativeWork", "@id": url + "#work", "name": c['name'], "url": url,
          "author": PERSON, "creator": PERSON, "inLanguage": "en"}
    if desc:
        ld["description"] = desc
    if og:
        ld["image"] = og
    fd = dict(fs)
    if fd.get('Client'):
        ld["about"] = {"@type": "Organization", "name": fd['Client']}
    if fd.get('Industry'):
        ld["genre"] = fd['Industry']
    if fd.get('City'):
        ld["locationCreated"] = {"@type": "Place", "name": fd['City']}
    if c.get('year') and re.fullmatch(r'\d{4}', c['year']):
        ld["dateCreated"] = c['year']
    if fd.get('What I did'):
        ld["keywords"] = fd['What I did']
    ld["isPartOf"] = {"@type": "CollectionPage", "@id": SITE + "/work/#page", "url": SITE + "/work/"}

    title = '%s case study · Chris Scarlat' % c['name']
    extra = '  <script>try{var a=JSON.parse(sessionStorage.getItem("scar-arrive")||"null");if(a&&a.p===location.pathname){var h=document.documentElement;h.classList.add("fx-arrive");h.style.background=a.c;setTimeout(function(){h.classList.remove("fx-arrive")},4000)}}catch(e){}</script>\n  <link rel="stylesheet" href="/assets/case.css?v=20261223c">\n  <link rel="stylesheet" href="/assets/case-fx.css?v=2">\n  <script src="/assets/case.js?v=20261221l" defer></script>\n  <script src="/assets/vendor/gsap.min.js" defer></script>\n  <script src="/assets/vendor/ScrollTrigger.min.js" defer></script>\n  <script src="/assets/case-fx.js?v=2" defer></script>\n  <script src="/assets/translate.js?v=2" defer></script>\n'
    has_rv = os.path.exists(os.path.join(ROOT, 'assets/brands/%s.json' % c['slug']))
    if has_rv:
        extra += '  <link rel="stylesheet" href="/assets/reveal.css?v=20261223b">\n  <script src="/assets/reveal.js?v=20261223b" defer></script>\n'
    page = head(title, desc or ('%s, a case study by Chris Scarlat.' % c['name']), url, og, ld_script(ld), extra)
    page += '<body class="wk-page">\n' + top(None, True)
    page += '<a class="wk-x" href="/" aria-label="Home (Esc)"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 7.5L8 2.5l6 5M3.5 6.5V13.5h9V6.5M6.5 13.5v-4h3v4"/></svg><kbd class="esc-hint always" aria-hidden="true">ESC</kbd></a>\n'
    page += ('<main id="main"><article class="cs">\n<div class="cs-hd"%s><header class="cs-head"><p class="cs-kicker">Case study</p>'
             '<h1 class="cs-title" data-chars data-rev>%s</h1><dl class="cs-facts" data-rev>%s</dl></header></div>\n') % (style, e(c['name']), dl)
    rv = ''
    if has_rv:
        rv = ('<section class="rv" data-reveal="/assets/brands/%s.json" aria-label="Brand identity"></section>\n'
              '<script>addEventListener("DOMContentLoaded",function(){var h=document.querySelector("[data-reveal]"),u=h.dataset.reveal;'
              'ScarReveal.mount(h,u);ScarReveal.wipes(document.querySelector(".cs-body"),u)})</script>\n') % c['slug']
    page += '<div class="cs-body">\n%s%s\n%s\n%s\n</div>\n</article></main>\n' % (rv, '\n'.join(body), cards, more)
    page += FOOT + '</body>\n</html>\n'
    wr('work/%s/index.html' % c['slug'], page)


# --- brand index ------------------------------------------------------------
def logo_page_brands():
    s = rd('logos/index.html')
    out = []
    for m in re.finditer(r"\{ slug: '([^']+)'[^}]*?name: '((?:[^'\\]|\\.)*)', industry: '((?:[^'\\]|\\.)*)', location: '[^']*', year: '([^']*)'", s):
        out.append({'slug': m.group(1), 'name': m.group(2).replace("\\'", "'"), 'industry': m.group(3), 'year': m.group(4)})
    return out


def sort_key(name):
    return re.sub(r'^the\s+', '', name.lower())


def bsort(b):
    return sort_key(b.get('sort') or b['name'])


def case_city(c):
    """A case's city: tools/work.json first ("" means none), then case-studies.js."""
    return c['city'] if 'city' in c else (DATA[c['key']].get('city') or None)


def brands():
    """Every brand in the index: case studies, brands on /logos/, logos on the home page wall and
    brands with no logo yet, with the facts in tools/work.json (brands) laid over them."""
    lp = META['logoPage']
    merge = lp.get('_merge', {})
    edits = META.get('brands', {})
    out = {}
    for c in CASES:
        out['case:' + c['slug']] = {'name': c.get('brand') or c['name'], 'sort': c.get('sort'), 'href': '/work/%s/' % c['slug'],
                                    'group': c['group'], 'city': case_city(c), 'year': c.get('year'),
                                    'start': c.get('startYear'), 'desc': c.get('desc')}
    for b in logo_page_brands():
        if b['slug'] in merge or edits.get('logo:' + b['slug'], {}).get('remove'):
            continue
        g = lp.get(b['slug'])
        if not g:
            TODO.append(('brand index', 'Logo page brand "%s" has no industry group in tools/work.json.' % b['name']))
            g = 'Other clients'
        y = re.match(r'\d{4}', b['year'] or '')
        out['logo:' + b['slug']] = {'name': b['name'], 'href': None, 'group': g, 'year': plain(b['year']) or None,
                                    'start': y.group(0) if y else None}
    for f, v in META['clientLogos'].items():
        if f.startswith('_') or v.get('case'):
            continue
        out['client:' + f] = {'name': v['name'], 'href': None, 'group': 'Other clients', 'year': None, 'start': None}
    for k, v in edits.items():
        if k.startswith('new:'):
            out[k] = {'href': None, 'year': None, 'start': None}
        if v.get('remove'):
            out.pop(k, None)
            continue
        if k not in out:
            sys.exit('tools/work.json brands: %s matches no brand' % k)
        out[k].update(v)
    seen, res = set(), []
    for k, b in out.items():  # a name that is on the logo wall and on /logos/ is listed once
        n = b['name'].lower()
        if n in seen:
            continue
        seen.add(n)
        res.append(b)
    for b in res:
        if not b.get('start'):
            TODO.append(('brand index', '%s: year not in the repo yet.' % b['name']))
        if b.get('city') is None:
            TODO.append(('brand index', '%s: city not in the repo yet.' % b['name']))
    return sorted(res, key=bsort)


def brand_name(b):
    n = e(b['name'])
    if b.get('title'):
        n = '<abbr title="%s">%s</abbr>' % (e(b['title']), n)
    return n


def meta_sup(b, show_year=True):
    """City and year, small and raised after the name. Real text, so a screen reader says "Grover, Berlin, 2016"."""
    bits = [x for x in (b.get('tag'), b.get('city'), plain(b.get('year')) if show_year else None) if x]
    if not bits:
        return ''
    return '<span class="vh">, </span>&thinsp;<sup class="bm">%s</sup>' % e(', '.join(bits))


def li(b, show_year=True):
    name = brand_name(b)
    if b['href']:
        name = '<a href="%s">%s</a>' % (b['href'], name)
    desc = '<span class="bd">%s</span>' % e(plain(b['desc'])) if b.get('desc') else ''
    return '<li>%s%s%s</li>' % (name, meta_sup(b, show_year), desc)


def index_views(bs, hlevel='h3'):
    # A to Z
    letters = {}
    for b in bs:
        k = bsort(b)[:1].upper()
        letters.setdefault(k if k.isalpha() else '#', []).append(b)
    order = sorted(letters, key=lambda k: (k != '#', k))
    az = ''.join('<%s>%s</%s><ul>%s</ul>' % (hlevel, k, hlevel, ''.join(li(b) for b in letters[k])) for k in order)
    # industry
    ind = ''
    for g in GROUPS:
        gs = [b for b in bs if b['group'] == g]
        if gs:
            ind += '<%s>%s</%s><ul>%s</ul>' % (hlevel, e(g), hlevel, ''.join(li(b) for b in gs))
    # year
    years = {}
    for b in bs:
        years.setdefault(b['start'] or '', []).append(b)
    yr = ''
    for y in sorted([k for k in years if k], reverse=True) + ([''] if '' in years else []):
        label = y or 'Year not confirmed yet'
        yr += '<%s>%s</%s><ul>%s</ul>' % (hlevel, label, hlevel, ''.join(li(b, show_year=bool(y) and plain(b.get('year')) != y) for b in years[y]))
    return az, ind, yr


VIEWS = (('az', 'A to Z'), ('ind', 'Industry'), ('year', 'Year'))


def switch(prefix, label, selected, views):
    """Three plain text tabs, the active one underlined. Without JavaScript the tabs stay hidden and the selected view shows."""
    tabs = ''.join('<button type="button" role="tab" id="%s-t-%s" aria-controls="%s-v-%s" aria-selected="%s" tabindex="%s">%s</button>' % (
        prefix, v, prefix, v, 'true' if v == selected else 'false', '0' if v == selected else '-1', t) for v, t in VIEWS)
    panels = ''.join('<div class="sw-view" role="tabpanel" id="%s-v-%s" aria-labelledby="%s-t-%s" data-v="%s"%s>%s</div>' % (
        prefix, v, prefix, v, v, '' if v == selected else ' hidden', views[v]) for v, _ in VIEWS)
    return '<div class="sw-tabs" role="tablist" aria-label="%s">%s</div>' % (e(label), tabs), panels


def build_menu_index(bs):
    az, ind, yr = index_views(bs)
    tabs, panels = switch('bx', 'Sort the brand index', 'az', {'az': az, 'ind': ind, 'year': yr})
    return ('<section class="bx" aria-label="Brand index"><div class="bx-bar">'
            '<button type="button" class="bx-toggle" aria-expanded="false" aria-controls="bx-panel">Index</button>%s</div>'
            '<div class="bx-panel" id="bx-panel"><div class="bx-inner">%s</div></div></section>') % (tabs, panels)


WORK_JS = """<script>
(function () {
  // Tabs: A to Z, Industry, Year. Arrow keys move between them.
  document.querySelectorAll('[role=tablist]').forEach(function (list) {
    var tabs = [].slice.call(list.querySelectorAll('[role=tab]'));
    function pick(t, focus) {
      tabs.forEach(function (o) {
        var on = o === t; o.setAttribute('aria-selected', String(on)); o.tabIndex = on ? 0 : -1;
        document.getElementById(o.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) t.focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { pick(t); });
      t.addEventListener('keydown', function (ev) {
        var n = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
        if (ev.key === 'Home') n = -i; if (ev.key === 'End') n = tabs.length - 1 - i;
        if (n === undefined) return;
        ev.preventDefault(); pick(tabs[(i + n + tabs.length) % tabs.length], true);
      });
    });
    list.closest('.js-sw').classList.add('sw-on');
  });
})();
</script>
"""


def build_work_index():
    url = SITE + '/work/'
    items = []
    for c in CASES:
        d = DATA[c['key']]
        client = d.get('client') or c['name']
        items.append({'name': c['name'], 'sort': c.get('sort'), 'href': '/work/%s/' % c['slug'], 'group': c['group'],
                      'city': case_city(c), 'year': c.get('year'), 'start': c.get('startYear'),
                      'desc': plain(client) if not c['name'].lower().startswith(client.lower()) and client != c.get('brand') else c.get('desc')})
    items.sort(key=bsort)
    az, ind, yr = index_views(items, 'h2')
    tabs, panels = switch('wk', 'Sort the case studies', 'ind', {'az': az, 'ind': ind, 'year': yr})
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "@id": url + "#page", "url": url,
          "name": "Case studies by Chris Scarlat", "author": PERSON,
          "hasPart": [{"@type": "CreativeWork", "name": c['name'], "url": "%s/work/%s/" % (SITE, c['slug'])} for c in CASES]}
    desc = 'Case studies by Chris Scarlat, grouped by industry: fintech, AI, technology, health, retail, games, music and culture.'
    page = head('Case studies by industry · Chris Scarlat', desc, url, SITE + '/img/og.jpg', ld_script(ld))
    page += '<body>\n' + top('/work/')
    page += '<main id="main">\n<header class="wk-head"><p class="wk-kicker">Work</p><h1>Case studies</h1></header>\n'
    page += '<div class="wk-body js-sw wk-index">\n%s\n%s</div>\n</main>\n' % (tabs, panels)
    page += FOOT + WORK_JS + '</body>\n</html>\n'
    wr('work/index.html', page)


CITY_GEO = {'Berlin': (52.52, 13.405, 'DE'), 'Amsterdam': (52.3676, 4.9041, 'NL'), 'Heidelberg': (49.3988, 8.6724, 'DE'),
            'Munich': (48.137, 11.575, 'DE'), 'Zurich': (47.377, 8.541, 'CH'), 'Bucharest': (44.4268, 26.1025, 'RO'),
            'Wrocław': (51.1079, 17.0385, 'PL'), 'Liechtenstein': (47.141, 9.5209, 'LI'), 'Vaduz': (47.141, 9.5209, 'LI'), 'Seoul': (37.5665, 126.978, 'KR'), 'Los Angeles': (34.0522, -118.2437, 'US'), 'Breaza': (45.1833, 25.6667, 'RO'), 'Copenhagen': (55.6761, 12.5683, 'DK'),
            'Cluj-Napoca': (46.77, 23.59, 'RO'), 'Hamburg': (53.551, 9.994, 'DE'), 'Czocha Castle, Poland': (51.0267, 15.3017, 'PL')}


def build_globe_data():
    """globe/data.js: one entry per city that has a project, with its projects. Only cities with a project appear."""
    cities = {}
    for c in sorted(CASES, key=lambda c: sort_key(c['name'])):
        city = (c.get('city') or DATA[c['key']].get('city') or '').strip()
        if not city:
            continue
        if city not in CITY_GEO:
            TODO.append((c['slug'], 'No coordinates for "%s" in CITY_GEO, so it is not on the globe.' % city))
            continue
        la, lo, cc = CITY_GEO[city]
        if city == 'Liechtenstein':
            city = 'Vaduz'
        name = 'Vaduz' if city == 'Liechtenstein' else city.split(',')[0]
        e_ = cities.setdefault(city, {'key': city.lower().replace(' ', '-'), 'name': name, 'lat': la, 'lon': lo, 'cc': cc, 'projects': []})
        e_['projects'].append({'slug': c['slug'], 'name': c['name'], 'year': c.get('year') or '', 'thumb': case_thumb(c), 'desc': c.get('globeDesc') or '', 'group': c.get('group') or ''})
    # brands without a case study that have a city: they sit on the globe with their logo, no link
    edits = META.get('brands', {}); merge = META['logoPage'].get('_merge', {})
    extra = []
    for b in logo_page_brands():
        e_ = edits.get('logo:' + b['slug'], {})
        if e_.get('city') and b['slug'] not in merge and not e_.get('remove'):
            y = re.match(r'\d{4}', e_.get('year') or b['year'] or '')
            extra.append((e_['city'], b['name'], y.group(0) if y else '', '/logos/svg/%s.svg' % b['slug'], e_.get('desc') or '', e_.get('group') or META['logoPage'].get(b['slug']) or 'Other clients'))
    for f, v in META['clientLogos'].items():
        e_ = edits.get('client:' + f, {})
        if not f.startswith('_') and not v.get('case') and e_.get('city'):
            extra.append((e_['city'], e_.get('name') or v['name'], e_.get('year') or '', '/cv/assets/logos/cv/' + f.lower(), e_.get('desc') or '', e_.get('group') or 'Other clients'))
    for k, e_ in edits.items():
        if k.startswith('new:') and e_.get('city') and not e_.get('remove'):
            extra.append((e_['city'], e_['name'], e_.get('year') or '', None, e_.get('desc') or '', e_.get('group') or 'Other clients'))
    for city, name, year, logo, desc, group in extra:
        if city not in CITY_GEO:
            TODO.append((name, 'No coordinates for "%s" in CITY_GEO, so it is not on the globe.' % city))
            continue
        la, lo, cc = CITY_GEO[city]
        e_ = cities.setdefault(city, {'key': city.lower().replace(' ', '-'), 'name': city.split(',')[0], 'lat': la, 'lon': lo, 'cc': cc, 'projects': []})
        e_['projects'].append({'slug': None, 'name': name, 'year': year, 'thumb': None, 'logo': logo, 'desc': desc, 'group': group})
    out = []
    for v in cities.values():
        v['votes'] = len(v['projects'])
        v['likes'] = v['votes']
        v['dislikes'] = 0
        v['images'] = [({'thumb': p['logo'], 'logo': True, 'label': p['name']} if p.get('logo') else {'thumb': p['thumb'], 'label': p['name']}) for p in v['projects'] if p['thumb'] or p.get('logo')]
        out.append(v)
    wr('globe/data.js', '// Generated by tools/build-work.py: cities with a project.\nexport const CITIES = %s;\n' % json.dumps(out, ensure_ascii=False, indent=1))


def build_sitemap():
    s = rd('sitemap.xml')
    s = re.sub(r'\s*<url>\s*<loc>https://scar\.lat/work/[\s\S]*?</url>', '', s)
    add = ''
    for path, pr in [('/work/', '0.9')] + [('/work/%s/' % c['slug'], '0.8') for c in CASES]:
        add += '\n  <url>\n    <loc>%s%s</loc>\n    <lastmod>%s</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>%s</priority>\n  </url>' % (SITE, path, TODAY, pr)
    s = s.replace('\n</urlset>', add + '\n</urlset>')
    wr('sitemap.xml', s)


def replace_block(s, name, content):
    a, b = '<!-- BUILD-WORK:%s:START -->' % name, '<!-- BUILD-WORK:%s:END -->' % name
    if a not in s:
        sys.exit('index.html has no %s marker' % a)
    i, j = s.index(a) + len(a), s.index(b)
    return s[:i] + content + s[j:]


def build_home(bs):
    s = rd('index.html')
    s = replace_block(s, 'MENU', build_menu_index(bs))
    grid = {}
    for c in CASES:
        grid[c['key']] = {'slug': c['slug'], 'name': c['name']}
    logos = {f: v['name'] for f, v in META['clientLogos'].items() if not f.startswith('_')}
    js = '<script>window.WORK_PAGES = %s;\nwindow.LOGO_NAMES = %s;</script>' % (
        json.dumps(grid, ensure_ascii=False), json.dumps(logos, ensure_ascii=False))
    s = replace_block(s, 'DATA', js)
    wr('index.html', s)


def build_todo():
    out = ['# Case studies: open points', '',
           'Generated by `python3 tools/build-work.py`. Fill in `tools/work.json` (or the texts in `assets/case-studies.js`), run the script again, and this list gets shorter.', '']
    by = {}
    for k, t in TODO:
        by.setdefault(k, [])
        if t not in by[k]:
            by[k].append(t)
    for c in CASES:
        if c['slug'] in by:
            out.append('## %s (`/work/%s/`)' % (c['name'], c['slug']))
            out += ['- [ ] ' + t for t in by.pop(c['slug'])]
            out.append('')
    for k, ts in by.items():
        out.append('## ' + k)
        out += ['- [ ] ' + t for t in ts]
        out.append('')
    return '\n'.join(out)

# --- portfolio page: scar.lat/portfolio/ (job applications) -----------------------------------------
# Facts (name, city, year, result, images) come from tools/work.json and assets/case-studies.js.
# The labelled parts are short quotes of what the case data says; a part the data does not cover is left out.
PORTFOLIO_FOR = 'Forward Deployed Product Designer, Banyan Software'
PORTFOLIO_CASES = ['Amazon Germany Credit Card App', 'Heinemann', 'Aleph Alpha AI', 'Grover', 'FinanceFox (wefox)',
                   'ADAC', 'ADAMOS', 'shiftmove', 'DISTRICT BERLIN']
PF = {
    'Amazon Germany Credit Card App': {
        'name': 'Amazon Credit Card App',
        'lede': 'The credit card app of Amazon Germany.',
        'contribution': 'Sole UX and UI designer, freelance. UX and UI design of the whole app: onboarding, account management and daily use flows.',
        'constraints': 'Held to Amazon scale standards of reliability and polish.',
        'images': [('img/amazon-app-poster.webp', None, 'cover'), ('img/amazon.gif', 40, 'cover')]},
    'Aleph Alpha AI': {
        'lede': 'Builds large language models in Europe, for companies and governments that need AI they control.',
        'problem': 'The brand still looked like a research project. The old logo used diagonal stripes very close to those of Aleph, a venture capital fund, a risk for a company about to raise money.',
        'contribution': 'First designer, October 2021 to February 2022. Logo, brand, website and product interfaces.',
        'constraints': 'Most AI websites of 2021 and 2022 looked alike, dark and technical or soft and abstract. ALEPH ALPHA had to look European, serious and its own.',
        'shipped': 'A mark of rounded strokes that reads as both aleph and alpha, an icon family, black and white with one lime signal colour, keynote templates, and a rebuilt website with a component set the team could use without a designer in the loop.',
        'images': [('case-studies/aleph-alpha/logo-symbol.jpg', None, 'cover'), ('case-studies/aleph-alpha/new-website-2021.jpg', None, 'cover'), ('case-studies/aleph-alpha/brand-mockups.jpg', None, 'cover')]},
    'Grover': {
        'lede': 'Rents out tech by the month: 1, 3, 6 or 12 month plans, 1500+ products, no contract, no deposit.',
        'problem': 'The shop and website were full of conflicts and bugs, with over 16,000 lines of CSS in the front end.',
        'contribution': 'Founding Designer. I led design and shaped the brand and the product from 2016 to 2018.',
        'constraints': 'A few hundred conversions a day, so the shop had to stay live while it was fixed. Clean, coded libraries replaced single elements, then parts of pages, then whole pages.',
        'images': [('img/grover/home-after.webp', None, 'cover'), ('img/grover/dashboard-dark.webp', None, 'cover'), ('img/grover/checkout-steps.webp', None, 'cover')]},
    'FinanceFox (wefox)': {
        'name': 'wefox (FinanceFox)',
        'lede': 'The Zurich insurance start-up that became wefox, with all your insurances, tariffs and benefits in one app.',
        'contribution': 'Founding product and brand designer. Creative direction, rebrand and app redesign.',
        'shipped': 'A new mark, a fox head cut into a navy shield, with a fox character and a palette taken from him. A redesigned app, dark navy with Flamingo buttons, with the user flow mapped screen by screen from onboarding and SMS verification to the policies. The website.',
        'images': [('img/financefox/app-screens.webp', None, 'cover'), ('img/financefox/website.webp', None, 'cover'), ('img/financefox/logo-after.webp', None, 'contain')]},
    'DISTRICT BERLIN': {
        'lede': 'A DJ VR simulator, built together with Denyo from Beginner.',
        'contribution': 'Chief Creative Officer. Branding, game design and web design.',
        'shipped': 'An immersive experience that bridges Berlin club culture and virtual space. Won the Epic Games MegaGrant in 2024. Cut concept-to-pitch time by 70% and brought the relaunch forward by 8+ months.',
        'images': [('img/district-home.jpg', None, 'cover'), ('img/district-vision.jpg', None, 'cover'), ('img/district2.png', None, 'cover')]},
}
PF_AI = [('portfolio/img/front-style-home.jpg', 'front.style, the landing page'),
         ('portfolio/img/front-style-certil.jpg', 'A brand library on its own subdomain'),
         ('portfolio/img/front-style-whybrilliant.jpg', 'Another brand library')]
PF_LINKS = [('scar.lat', 'https://scar.lat'), ('scar.lat/cv/', 'https://scar.lat/cv/'), ('github.com/chrisscarlat', 'https://github.com/chrisscarlat'),
            ('linkedin.com/in/scarlat', 'https://www.linkedin.com/in/scarlat'), ('chris@scar.lat', 'mailto:chris@scar.lat'), ('calendar.scar.lat', 'https://calendar.scar.lat')]
PF_CSS = """
:root{--ink:#111114;--text:#44464e;--muted:#8a8c96;--line:#e3e4e8;--soft:#f4f4f6;--pad:clamp(20px,4vw,56px)}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%}
body{margin:0;background:#fff;color:var(--text);font-family:"Geist",Helvetica,Arial,sans-serif;font-size:15px;line-height:1.55;-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}p{margin:0}img{display:block}
.cap{font-size:11px;font-weight:500;text-transform:uppercase;letter-spacing:.06em;line-height:1.3}.muted{color:var(--muted)}
.ln{color:var(--ink);background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:background-size .5s}.ln:hover{background-size:100% 1px}
.topbar{position:sticky;top:0;z-index:5;background:#fffffff2;display:flex;justify-content:space-between;align-items:center;gap:16px;padding:16px var(--pad);border-bottom:1px solid var(--line)}
.topbar nav{display:flex;gap:22px;flex-wrap:wrap;align-items:center}
.dlpdf{color:#fff!important;background:var(--ink);border-radius:99px;padding:8px 16px}
.pg{padding:clamp(40px,7vw,96px) var(--pad);border-bottom:1px solid var(--line)}
.cover{min-height:calc(100vh - 54px);display:flex;flex-direction:column;justify-content:space-between}
.cover h1{font-size:clamp(54px,11vw,170px);line-height:.9;letter-spacing:-.05em;font-weight:600;margin:0;color:var(--ink)}
.cover .role{font-size:clamp(18px,2.2vw,30px);letter-spacing:-.02em;color:var(--ink);margin-top:22px}
.cover .meta{margin-top:10px;color:var(--muted);font-size:clamp(14px,1.4vw,18px)}
.cover .for{margin-top:36px}
.links{display:flex;flex-wrap:wrap;gap:10px 30px;font-size:15px}
.proj{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(24px,5vw,72px);align-items:start}
.proj h2{font-size:clamp(30px,4vw,54px);line-height:1;letter-spacing:-.04em;font-weight:600;color:var(--ink);margin:10px 0 0}
.proj .lede{margin-top:14px;color:var(--ink);font-size:16px}
.parts{margin-top:26px;display:grid;gap:16px}
.part{border-top:1px solid var(--line);padding-top:10px}.part .cap{color:var(--muted);margin-bottom:5px}.part p{font-size:14px}
.shots{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.shots figure{margin:0;background:var(--soft);border-radius:6px;overflow:hidden;aspect-ratio:16/10}.shots figure:first-child{grid-column:1/-1;aspect-ratio:16/9}
.shots img{width:100%;height:100%;object-fit:cover}.shots img.contain{object-fit:contain;padding:8%}
.ai h2{font-size:clamp(34px,5vw,72px);line-height:1;letter-spacing:-.045em;font-weight:600;color:var(--ink);margin:10px 0 0}
.ai .txt{display:grid;grid-template-columns:minmax(0,6fr) minmax(0,5fr);gap:clamp(24px,5vw,72px);margin-top:24px;font-size:16px;color:var(--ink)}
.ai .shots{margin-top:30px;grid-template-columns:repeat(3,1fr)}.ai .shots figure,.ai .shots figure:first-child{grid-column:auto;aspect-ratio:auto;background:none;overflow:visible}
.ai .shots img{width:100%;height:auto;aspect-ratio:16/10;object-fit:cover;border-radius:6px;background:var(--soft)}
.ai figcaption{font-size:11px;color:var(--muted);margin-top:6px}
.end{min-height:60vh;display:flex;flex-direction:column;justify-content:space-between;border-bottom:0}
.end h2{font-size:clamp(44px,8vw,120px);line-height:.92;letter-spacing:-.05em;font-weight:600;color:var(--ink);margin:0}
@media (max-width:860px){.proj,.ai .txt{grid-template-columns:1fr}.ai .shots{grid-template-columns:1fr}}
@page{size:A4 landscape;margin:0}
@media print{
  html,body{width:297mm}body{font-size:9.4pt;line-height:1.45}
  .topbar{display:none}
  .pg{width:297mm;height:209.6mm;overflow:hidden;padding:15mm 17mm 13mm;border:0;break-after:page;page-break-after:always;display:flex;flex-direction:column;justify-content:center}
  .pg.end{break-after:auto;page-break-after:auto}
  .cover{min-height:0;justify-content:space-between}
  .cover h1{font-size:88pt}.cover .role{font-size:19pt;margin-top:5mm}.cover .meta{font-size:11pt}.cover .for{margin-top:8mm}.links{font-size:10pt;gap:2mm 8mm}
  .proj{display:grid;grid-template-columns:92mm 1fr;gap:12mm;align-items:center}
  .proj h2{font-size:27pt}.proj .lede{font-size:9.6pt;margin-top:3mm}.parts{margin-top:5mm;gap:3.2mm}.part{padding-top:2mm}.part p{font-size:8.5pt;line-height:1.4}.part .cap{font-size:6.4pt;margin-bottom:1mm}
  .shots{gap:3mm}.shots figure{border-radius:1.2mm}
  .proj .shots figure:first-child{aspect-ratio:16/8.6}.proj .shots figure{aspect-ratio:16/9.4}
  .ai .txt{grid-template-columns:6fr 5fr}.ai .shots{grid-template-columns:repeat(3,1fr)}
  .ai h2{font-size:36pt}.ai .txt{font-size:10pt;margin-top:5mm;gap:10mm}.ai .shots{margin-top:7mm;gap:4mm}.ai figcaption{font-size:6.6pt;margin-top:1.4mm}
  .end{min-height:0;justify-content:space-between}.end h2{font-size:64pt}
  .ln{background:none}
}
"""


def pf_shot(src, frame, name):
    """Resize a source image (or one frame of a gif) into portfolio/img/ and return its web path."""
    from PIL import Image
    out = 'portfolio/img/%s.jpg' % name
    im = Image.open(os.path.join(ROOT, src))
    if frame:
        im.seek(frame)
    if im.mode in ('RGBA', 'LA', 'P'):
        im = im.convert('RGBA')
        bg = Image.new('RGB', im.size, (255, 255, 255))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    im = im.convert('RGB')
    im.thumbnail((1500, 1500))
    os.makedirs(os.path.join(ROOT, 'portfolio/img'), exist_ok=True)
    im.save(os.path.join(ROOT, out), quality=80, optimize=True, progressive=True)
    return '/' + out


def build_portfolio():
    skipped, secs = [], []
    for key in PORTFOLIO_CASES:
        pf = PF.get(key)
        case = next((c for c in CASES if c['key'] == key), None)
        if not pf or not case or key not in DATA:
            skipped.append(key)
            continue
        d = DATA[key]
        shots = []
        for i, (src, frame, fit) in enumerate(pf['images']):
            if os.path.exists(os.path.join(ROOT, src)):
                shots.append((pf_shot(src, frame, '%s-%d' % (case['slug'], i + 1)), fit))
        if not shots:
            skipped.append(key)
            continue
        year = d['year'] if str(d.get('year', '')).startswith(case['year'] or '#') else case['year']
        city = case.get('city') or d.get('city')
        parts = ''
        for lab, k in (('The problem', 'problem'), ('My contribution', 'contribution'), ('Constraints', 'constraints'), ('What shipped', 'shipped')):
            txt = pf.get(k)
            if k == 'shipped' and not txt:
                txt = case.get('result')
            if txt:
                parts += '<div class="part"><div class="cap">%s</div><p>%s</p></div>' % (lab, e(plain(txt)))
        name = pf.get('name', case['name'])
        figs = ''.join('<figure><img src="%s" alt="%s, image %d"%s></figure>' % (u, e(name), i + 1, ' class="contain"' if fit == 'contain' else '')
                       for i, (u, fit) in enumerate(shots))
        secs.append('<section class="pg proj" id="%s"><div><div class="cap muted">%s, %s</div><h2>%s</h2><p class="lede">%s</p><div class="parts">%s</div></div>'
                    '<div class="shots">%s</div></section>' % (case['slug'], e(city), e(plain(year)), e(name), e(plain(pf['lede'])), parts, figs))
    ai_figs = ''.join('<figure><img src="%s" alt="%s"><figcaption>%s</figcaption></figure>' % ('/' + u, e(c), e(c)) for u, c in PF_AI)
    links = ''.join('<a class="ln" href="%s">%s</a>' % (h, t) for t, h in PF_LINKS)
    pdf = 'Chris-Scarlat-Portfolio.pdf'
    page = '''<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chris Scarlat, Portfolio</title>
<meta name="description" content="Selected work of Chris Scarlat, Product and Brand Designer in Berlin.">
<meta name="robots" content="noindex, nofollow, noarchive">
<link rel="icon" href="/fav/fav.ico" sizes="any">
<link rel="icon" href="/fav/fav.svg">
<link rel="stylesheet" href="/assets/geist.css">
<style>%(css)s</style>
</head>
<body>
<header class="topbar cap"><a href="/">Chris Scarlat</a><nav aria-label="Links"><a class="ln" href="/cv/">CV</a><a class="ln" href="https://calendar.scar.lat">Book a call</a><a class="dlpdf" href="%(pdf)s" download>Download PDF</a></nav></header>
<main>
<section class="pg cover"><div><h1>Chris Scarlat</h1><p class="role">Product and Brand Designer</p><p class="meta">Berlin. Designing since 1996.</p><p class="cap muted for">Portfolio for %(for)s</p></div><div class="links">%(links)s</div></section>
%(secs)s
<section class="pg ai"><div class="cap muted">Built with AI</div><h2>front.style</h2>
<div class="txt"><p>front.style is a working platform for brand libraries that I designed and developed with Claude Code: a subdomain per brand, sign-in, shared access and a Supabase backend.</p><p>scar.lat itself is also built and maintained with Claude Code.</p></div>
<div class="shots">%(ai)s</div></section>
<section class="pg end"><h2>Let's talk.</h2><div class="links">%(links)s</div></section>
</main>
</body>
</html>
''' % {'css': PF_CSS, 'pdf': pdf, 'for': e(PORTFOLIO_FOR), 'links': links, 'secs': '\n'.join(secs), 'ai': ai_figs}
    wr('portfolio/index.html', page)
    return skipped


def render_portfolio_pdf():
    """Print portfolio/ to portfolio/Chris-Scarlat-Portfolio.pdf with headless Chrome (python3 tools/build-work.py --pdf)."""
    import subprocess, time
    chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8795', '--bind', '127.0.0.1'], cwd=ROOT,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1.5)
        subprocess.run([chrome, '--headless=new', '--disable-gpu', '--no-pdf-header-footer', '--virtual-time-budget=20000',
                        '--print-to-pdf=' + os.path.join(ROOT, 'portfolio/Chris-Scarlat-Portfolio.pdf'),
                        'http://127.0.0.1:8795/portfolio/'], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    finally:
        srv.terminate()



if __name__ == '__main__':
    order = sorted(CASES, key=lambda c: sort_key(c['name']))
    for i, c in enumerate(order):
        if c['key'] not in DATA:
            sys.exit('No case study data for ' + c['key'])
        build_case(c, order[i - 1], order[(i + 1) % len(order)])
    build_work_index()
    bs = brands()
    build_home(bs)
    build_globe_data()
    build_sitemap()
    extra = rd('tools/todo-intro.md') if os.path.exists(os.path.join(ROOT, 'tools/todo-intro.md')) else ''
    wr('CASE-STUDIES-TODO.md', extra + build_todo())
    skipped = build_portfolio()
    if skipped:
        print('portfolio: no case data or images for ' + ', '.join(skipped))
    if '--pdf' in sys.argv:
        render_portfolio_pdf()
    print('%d case pages, %d brands in the index, %d open points' % (len(CASES), len(bs), len(TODO)))
