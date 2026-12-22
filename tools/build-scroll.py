#!/usr/bin/env python3
"""Builds /scroll/1/ … /scroll/9/: the nine Codrops "Elastic Grid Scroll" variations (MIT, github.com/codrops/ElasticGridScroll)
filled with the case study images. The home page picks one per session."""
import json, re, os, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = '/private/tmp/claude-501/s/091186884208/scratchpad/egs/r'
data = open(os.path.join(ROOT, 'globe/data.js')).read()
cities = json.loads(re.search(r'=\s*(\[[\s\S]*\]);?\s*$', data).group(1))
pool = {}
for c in cities:
    for p in c['projects']:
        if p.get('slug') and p['slug'] not in pool:
            pool[p['slug']] = (p['name'], p['thumb'])
pool = list(pool.items())
INFO = ['Symmetrical outer column lag', 'Squeezed on scroll', 'Stair-like lag', 'Wide nine-column lag', 'Soft lag', 'Elastic columns (WebGL)', 'Accordion fold (WebGL)', 'Elastic twist (WebGL)', 'Whirlpool (WebGL)']
for n in range(1, 10):
    s = open(os.path.join(SRC, 'index.html' if n == 1 else 'index%d.html' % n)).read()
    s = re.sub(r'<link rel="stylesheet" href="https://use.typekit.net[^>]*>\s*', '', s)
    s = s.replace('<link rel="shortcut icon" href="favicon.ico" />', '<meta name="robots" content="noindex"><link rel="icon" href="/fav/fav.svg">')
    s = re.sub(r'<title>[^<]*</title>', '<title>Chris Scarlat — Work</title>', s)
    s = s.replace('<head>', '<head>\n    <base href="/scroll/">', 1)
    s = re.sub(r'<header class="frame">[\s\S]*?</header>', '', s)
    m = re.search(r'<figure class="grid__item">', s)
    k = len(re.findall(r'<figure class="grid__item">', s))
    items = []
    for i in range(k):
        slug, (name, img) = pool[i % len(pool)]
        items.append('<figure class="grid__item" data-href="/work/%s/"><div class="grid__item-img" style="background-image: url(%s)"></div><figcaption class="grid__item-caption">%s</figcaption></figure>' % (slug, img, html.escape(name.upper())))
    s = re.sub(r'(<div class="grid">)[\s\S]*?(</div>\s*</main>)', lambda mm: mm.group(1) + '\n          ' + '\n          '.join(items) + '\n        ' + mm.group(2), s, count=1)
    s = s.replace('</body>', '''<script src="/assets/site-menu.js?v=20261223d" defer></script>
    <script>document.addEventListener('click',function(e){var f=e.target.closest&&e.target.closest('.grid__item');if(f&&f.dataset.href)location.href=f.dataset.href});</script>
    <style>:root{font-size:14px}body{font-family:Geist,Helvetica,Arial,sans-serif}.grid__item{cursor:pointer}.grid__item-caption{text-transform:uppercase;letter-spacing:.06em;font-size:11px;font-weight:600}.demo-1 .grid,.demo-2 .grid,.demo-3 .grid,.demo-4 .grid,.demo-5 .grid{padding-top:76px}</style>
  </body>''', 1)
    s = s.replace('<link rel="stylesheet" type="text/css" href="css/base.css" />', '<link rel="stylesheet" href="/assets/geist.css"><link rel="stylesheet" type="text/css" href="css/base.css" />')
    os.makedirs(os.path.join(ROOT, 'scroll', str(n)), exist_ok=True)
    open(os.path.join(ROOT, 'scroll', str(n), 'index.html'), 'w').write(s)
    print(n, k, 'items')
