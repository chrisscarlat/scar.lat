#!/usr/bin/env python3
"""Posters for the cloth view of the home page (assets/cloth.js): one 720x1000 webp per project in assets/cloth/.
Run from the repo root: python3 tools/build-cloth.py.  (slug, source, fit, focus x, focus y [, background])
cover = fill and crop around the focus; contain = whole image on a background (default: the image's own corner colour)."""
import os
from PIL import Image
W, H = 720, 1000
P = [
 ('aleph-alpha', 'case-studies/aleph-alpha/logo-symbol.jpg', 'cover', .5, .5),
 ('grover', 'img/grover.jpg', 'cover', .5, .5),
 ('amazon-credit-card-app', 'amazon/screens/dark-splash.jpg', 'cover', .5, .5),
 ('roa', 'case-studies/roa/hero.jpg', 'cover', .6, .5),
 ('mozilla', 'img/mozilla/dino-runner.webp', 'cover', .5, .5),
 ('college-of-extraordinary-experiences', 'img/coee/logo-owl.webp', 'contain', .5, .5),
 ('financefox', 'img/financefox/app-onboarding.webp', 'cover', .5, .6),
 ('detect-classic-festival', 'img/detect/new-detect-classic-festival.webp', 'cover', .5, .5),
 ('iehana', 'img/iehana/family.webp', 'cover', .5, .5),
 ('adac-credit-card-app', 'adac/screens/splash.jpg', 'cover', .5, .7),
 ('stegreif-orchestra', 'img/stegreif/cover-brahms.webp', 'contain', .5, .5),
 ('dstoq', 'img/dstoq/app.webp', 'contain', .5, .5, '#0A73FC'),
 ('tiptrace', 'img/tiptrace/comic-6.webp', 'cover', .5, .5),
 ('district-berlin', 'img/district1.png', 'cover', .5, .5),
 ('metabolic', 'img/metabolic/notebook.webp', 'cover', .5, .5),
 ('amorf', 'img/amorf.gif', 'cover', .5, .5),
 ('tedx-amsterdam', 'img/tedx/new-tedx.webp', 'contain', .5, .5),
 ('real-farm-game', 'img/realfarm/original-farm.webp', 'cover', .5, .5),
 ('1618-jewelry', 'img/1618-jewelry/cover-home-ted-1160x1160-1.webp', 'cover', .5, .5),
 ('hamburg-stream', 'img/hamburg-stream/cover.webp', 'cover', .22, .5),
 ('liechtenstein-life', 'case-studies/liechtenstein-life/website-2021.jpg', 'cover', .72, .5),
 ('transsylvania-phoenix', 'img/phoenix.gif', 'cover', .5, .5),
 ('givrs', 'img/givrs/home-page-url-box.webp', 'cover', 0, .5),
 ('moonbase-social', 'img/moonbase2.gif', 'cover', .5, .5),
]
def find(p):
    for r in ('', 'img/', 'case-studies/', 'work/'):
        if os.path.exists(r + p): return r + p
    raise SystemExit('missing ' + p)
if __name__ == '__main__':
    os.makedirs('assets/cloth', exist_ok=True); total = 0
    for slug, src, fit, fx, fy, *bg in P:
        im = Image.open(find(src)); im.seek(0); im = im.convert('RGBA')
        if slug == 'liechtenstein-life': im = im.crop((700, 150, 2190, 1090))  # the page itself, without the grey margin
        ground = bg[0] if bg else '#%02x%02x%02x' % im.getpixel((4, 4))[:3]
        flat = Image.new('RGBA', im.size, ground); flat.alpha_composite(im); im = flat.convert('RGB')
        k = (max if fit == 'cover' else min)(W / im.width, H / im.height) * (.86 if fit == 'contain' and bg else 1)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        out = Image.new('RGB', (W, H), ground); out.paste(im, (round((W - im.width) * fx), round((H - im.height) * fy)))
        f = f'assets/cloth/{slug}.webp'; out.save(f, quality=82, method=6); total += os.path.getsize(f)
    print(len(P), 'posters,', total // 1024, 'KB')
