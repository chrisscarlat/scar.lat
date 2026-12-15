#!/usr/bin/env python3
"""Machine-reading check for the /work/ pages: fetch each page as raw HTML (no CSS, no JavaScript)
and confirm the full case text is there, in reading order, with one h1 and alt text on every image.
Usage: python3 tools/check-work.py [base-url]   (default http://localhost:8791)"""
import html, json, os, re, sys, urllib.request
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8791').rstrip('/')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
D = json.loads(re.search(r'=\s*(\{[\s\S]*\})\s*;?\s*$', open(os.path.join(ROOT, 'assets/case-studies.js'), encoding='utf-8').read()).group(1))
W = json.load(open(os.path.join(ROOT, 'tools/work.json'), encoding='utf-8'))


def plain(s):
    s = re.sub(r'(\d)\s*[–—]\s*(\d)', r'\1 to \2', s)
    s = re.sub(r'\s+[–—]\s+(.+?)\s+[–—]\s+', r', \1, ', s)
    return re.sub(r'\s*[–—]\s*', ', ', s)


class Page(HTMLParser):
    def __init__(self):
        super().__init__(); self.text = []; self.skip = 0; self.heads = []; self.imgs = []; self.cur = None

    def handle_starttag(self, tag, a):
        a = dict(a)
        if tag in ('script', 'style'): self.skip += 1
        if re.fullmatch(r'h[1-6]', tag): self.cur = [tag, '']
        if tag == 'img': self.imgs.append((a.get('src'), a.get('alt')))

    def handle_endtag(self, tag):
        if tag in ('script', 'style'): self.skip -= 1
        if self.cur and tag == self.cur[0]: self.heads.append(tuple(self.cur)); self.cur = None

    def handle_data(self, d):
        if self.skip: return
        self.text.append(d)
        if self.cur: self.cur[1] += d


def norm(s):
    return ' '.join(html.unescape(s).split())


problems = 0
for c in W['cases']:
    raw = urllib.request.urlopen('%s/work/%s/' % (BASE, c['slug'])).read().decode('utf-8')
    p = Page(); p.feed(raw)
    text = norm(' '.join(p.text))
    d = D[c['key']]
    exp = [c['name']]
    if d.get('story'):
        for s in d['story']: exp += [plain(s['title']), plain(s['text'])]
    else:
        exp += [plain(x) for x in d.get('paras') or []]
    exp = [norm(x) for x in exp]
    missing = [x for x in exp if x not in text]
    pos, at, ordered = [], 0, True
    for x in exp:
        i = text.find(x, at)
        if i < 0: ordered = False; break
        at = i + len(x)
    h1 = [h for h in p.heads if h[0] == 'h1']
    noalt = [s for s, a in p.imgs if not a]
    gone = [s for s, a in p.imgs if s.startswith('/') and not os.path.exists(os.path.join(ROOT, s.lstrip('/')))]
    ok = not missing and ordered and len(h1) == 1 and not noalt and not gone
    problems += not ok
    print('%s %-38s %5d chars  h1=%d  h2=%2d  images=%2d  no-alt=%d  missing-text=%d  in-order=%s  missing-files=%d' % (
        'OK ' if ok else 'BAD', c['slug'], len(text), len(h1), sum(h[0] == 'h2' for h in p.heads), len(p.imgs), len(noalt), len(missing), ordered, len(gone)))
print('\n%d of %d pages have problems' % (problems, len(W['cases'])))
sys.exit(1 if problems else 0)
