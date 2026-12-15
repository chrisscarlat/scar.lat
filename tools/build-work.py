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
        return ''.join('<figure><img src="%s" alt="%s" loading="lazy" decoding="async"></figure>' % (
            e(absu(x)), e('%s (%s)' % (img_alt(case, x, section).replace(' before', ''), label)))
            for x, label in ((before, 'before'), (after, 'after')))
    alt = img_alt(case, u, section)
    if alt is None:
        TODO.append((case['slug'], 'Alt text for image %s (file name says nothing about it).' % u))
        alt = '%s, image %d' % (case['name'], n)
    return '<figure><img src="%s" alt="%s" loading="lazy" decoding="async"></figure>' % (e(absu(u)), e(alt))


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
.wk-top a{text-decoration:none}.wk-top nav{display:flex;flex-wrap:wrap;gap:6px 22px}.wk-top nav a{opacity:.6}.wk-top nav a:hover,.wk-top nav a[aria-current]{opacity:1}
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
.wk-list{list-style:none;margin-top:16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px 32px}
.wk-list a{text-decoration:none;font-weight:600}.wk-list a:hover{text-decoration:underline}
.wk-list span{color:#55554f}
@media (max-width:640px){body{font-size:16px}.wk-top{padding:16px;font-size:13px;flex-direction:column;align-items:flex-start}.wk-head{padding:48px 16px 40px}.wk-body{padding:40px 16px 32px}.wk-sec{margin-top:48px}}
"""


def head(title, desc, canon, image, ld):
    return '''<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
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
%(ld)s</head>
''' % {'t': e(title), 'd': e(desc), 'c': e(canon), 'i': e(image), 'css': CSS, 'ld': ld}


def top(current):
    nav = [('/', 'Work'), ('/work/', 'All case studies'), ('/logos/', 'Logo design'), ('/gallery/', 'Gallery')]
    links = ''.join('<a href="%s"%s>%s</a>' % (h, ' aria-current="page"' if h == current else '', t) for h, t in nav)
    return ('<a class="skip" href="#main">Skip to content</a>\n<header class="wk-top"><a href="/">Chris Scarlat</a>'
            '<nav aria-label="Site">%s</nav></header>\n' % links)


FOOT = ('<footer><a href="mailto:chris@scar.lat">chris@scar.lat</a><a href="https://calendar.scar.lat">Book a call</a>'
        '<a href="https://linkedin.com/in/scarlat">LinkedIn</a><a href="/imprint/">Imprint</a></footer>\n')


def ld_script(obj):
    return '  <script type="application/ld+json">%s</script>\n' % json.dumps(obj, ensure_ascii=False)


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
        body.append('<div class="wk-hero"><img src="%s" alt="%s" fetchpriority="high"></div>' % (e(absu(hero)), e(alt)))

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
            body.append('<section class="wk-sec" aria-labelledby="%s"><h2 id="%s">%s</h2><p>%s</p>%s</section>' % (
                hid, hid, e(plain(s.get('title'))), e(plain(s.get('text'))),
                ('<div class="wk-figs">%s</div>' % ''.join(figs)) if figs else ''))
        rest = [u for u in d.get('images') or [] if u not in seen]
    else:
        paras = ''.join('<p>%s</p>' % e(plain(p)) for p in d.get('paras') or [])
        body.append('<section class="wk-sec" aria-labelledby="s1"><h2 id="s1">About the project</h2>%s</section>' % paras)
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
        body.append('<section class="wk-sec" aria-labelledby="s-img"><h2 id="s-img">More images</h2><div class="wk-figs">%s</div></section>' % ''.join(figs))
    if any(u.startswith('http') for u in seen):
        TODO.append((c['slug'], 'Some images load from cultural.design. Copy them into the repo so the page does not depend on that site.'))
    if d.get('url'):
        body.append('<p class="wk-src">This project is also on <a href="%s">cultural.design</a>.</p>' % e(d['url']))

    more = '<nav class="wk-more" aria-label="More case studies"><a href="/work/%s/">Previous: %s</a><a href="/work/">All case studies</a><a href="/work/%s/">Next: %s</a></nav>' % (
        prev['slug'], e(prev['name']), nxt['slug'], e(nxt['name']))

    style = ''
    if d.get('brandColor'):
        style = ' style="--bc:%s;--bt:%s"' % (e(d['brandColor']), e(d.get('brandText') or '#16161a'))
    dl = ''.join('<div%s><dt>%s</dt><dd>%s</dd></div>' % (' class="wide"' if k == 'Result' else '', e(k), e(v)) for k, v in fs)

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
    page = head(title, desc or ('%s, a case study by Chris Scarlat.' % c['name']), url, og, ld_script(ld))
    page += '<body>\n' + top(None)
    page += '<main id="main"><article>\n<header class="wk-head"%s><p class="wk-kicker">Case study</p><h1>%s</h1><dl class="wk-facts">%s</dl></header>\n' % (style, e(c['name']), dl)
    page += '<div class="wk-body">\n%s\n%s\n</div>\n</article></main>\n' % ('\n'.join(body), more)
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


def brands():
    lp = META['logoPage']
    merge = lp.get('_merge', {})
    out = {}
    for c in CASES:
        out[c['slug']] = {'name': c['name'], 'href': '/work/%s/' % c['slug'], 'group': c['group'],
                          'year': c.get('year'), 'start': c.get('startYear')}
    for b in logo_page_brands():
        if b['slug'] in merge:
            continue
        g = lp.get(b['slug'])
        if not g:
            TODO.append(('brand index', 'Logo page brand "%s" has no industry group in tools/work.json.' % b['name']))
            g = 'Other clients'
        y = re.match(r'\d{4}', b['year'] or '')
        out['logo:' + b['slug']] = {'name': b['name'], 'href': None, 'group': g, 'year': b['year'] or None, 'start': y.group(0) if y else None}
    names = {v['name'].lower() for v in out.values()}
    for f, v in META['clientLogos'].items():
        if f.startswith('_') or v.get('case') or v['name'].lower() in names:
            continue
        names.add(v['name'].lower())
        out['client:' + f] = {'name': v['name'], 'href': None, 'group': 'Other clients', 'year': None, 'start': None}
    return sorted(out.values(), key=lambda b: sort_key(b['name']))


def li(b, show_year=True):
    y = ' <span>%s</span>' % e(plain(b['year'])) if show_year and b.get('year') else ''
    if b['href']:
        return '<li><a href="%s">%s</a>%s</li>' % (b['href'], e(b['name']), y)
    return '<li>%s%s</li>' % (e(b['name']), y)


def index_views(bs, hlevel='h3'):
    # A to Z
    letters = {}
    for b in bs:
        k = sort_key(b['name'])[:1].upper()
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
        yr += '<%s>%s</%s><ul>%s</ul>' % (hlevel, label, hlevel, ''.join(li(b, show_year=bool(y) and b.get('year') != y) for b in years[y]))
    return az, ind, yr


def build_menu_index(bs):
    az, ind, yr = index_views(bs)
    return ('<section class="bx" aria-labelledby="bx-title"><h2 id="bx-title" class="bx-title">Brand index</h2>'
            '<div class="bx-tabs" role="group" aria-label="Sort the brand index">'
            '<button type="button" data-v="az" aria-pressed="true">A to Z</button>'
            '<button type="button" data-v="ind" aria-pressed="false">By industry</button>'
            '<button type="button" data-v="year" aria-pressed="false">By year</button></div>'
            '<div class="bx-view" data-v="az">%s</div><div class="bx-view" data-v="ind" hidden>%s</div>'
            '<div class="bx-view" data-v="year" hidden>%s</div></section>') % (az, ind, yr)


def build_work_index():
    url = SITE + '/work/'
    secs = ''
    for g in GROUPS:
        cs = sorted([c for c in CASES if c['group'] == g], key=lambda c: sort_key(c['name']))
        if not cs:
            continue
        gid = re.sub(r'[^a-z0-9]+', '-', g.lower()).strip('-')
        items = ''
        for c in cs:
            client = DATA[c['key']].get('client') or c['name']
            meta = [plain(client)] if client != c['name'] else []
            if c.get('year'):
                meta.append(plain(c['year']))
            items += '<li><a href="/work/%s/">%s</a>%s</li>' % (c['slug'], e(c['name']), (' <span>%s</span>' % e(' · '.join(meta))) if meta else '')
        secs += '<section class="wk-sec" aria-labelledby="%s"><h2 id="%s">%s</h2><ul class="wk-list">%s</ul></section>\n' % (gid, gid, e(g), items)
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "@id": url + "#page", "url": url,
          "name": "Case studies by Chris Scarlat", "author": PERSON,
          "hasPart": [{"@type": "CreativeWork", "name": c['name'], "url": "%s/work/%s/" % (SITE, c['slug'])} for c in CASES]}
    desc = 'Case studies by Chris Scarlat, grouped by industry: fintech, AI, technology, health, retail, games, music and culture.'
    page = head('Case studies by industry · Chris Scarlat', desc, url, SITE + '/img/og.jpg', ld_script(ld))
    page += '<body>\n' + top('/work/')
    page += '<main id="main">\n<header class="wk-head"><p class="wk-kicker">Work</p><h1>Case studies by industry</h1></header>\n'
    page += '<div class="wk-body">\n%s</div>\n</main>\n' % secs
    page += FOOT + '</body>\n</html>\n'
    wr('work/index.html', page)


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


if __name__ == '__main__':
    order = sorted(CASES, key=lambda c: sort_key(c['name']))
    for i, c in enumerate(order):
        if c['key'] not in DATA:
            sys.exit('No case study data for ' + c['key'])
        build_case(c, order[i - 1], order[(i + 1) % len(order)])
    build_work_index()
    bs = brands()
    build_home(bs)
    build_sitemap()
    extra = rd('tools/todo-intro.md') if os.path.exists(os.path.join(ROOT, 'tools/todo-intro.md')) else ''
    wr('CASE-STUDIES-TODO.md', extra + build_todo())
    print('%d case pages, %d brands in the index, %d open points' % (len(CASES), len(bs), len(TODO)))
