#!/usr/bin/env python3
"""Builds the pictures of /gallery/ from every image the site uses.

Reads the pages, collects each image they show (no icons, QR codes or spines), drops look-alikes and writes
  gallery/img/N.webp    one file per picture, at most 900 px, loaded only when it comes close
  gallery/sheet.webp    all pictures small in one file, shown from far away
  gallery/images.json   {"cols", "rows", "cell", "a": [width / height, ...]}
Run it again after adding images to a project:  python3 tools/build-gallery.py   (needs Pillow and Playwright)
"""
import base64, glob, io, json, os, re, sys
from concurrent.futures import ThreadPoolExecutor
from urllib.parse import unquote
from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
CELL, BIG, MAX_ASPECT = 128, 900, 2.4
PAGES = ['index.html', 'logos/index.html', 'music/index.html', 'portfolio/index.html', 'globe/index.html', 'globe/data.js', 'book/index.html', 'assets/case-studies.js'] + sorted(glob.glob('work/*/index.html'))
SKIP = re.compile(r'(^|/)(fav|signature|cv|gallery|payment|letter|vendor|scroll)/|favicon|/og\.|og\.jpg|[-_]qr|qr[-_.]|spine|chris-scarlat|/brands/|sprite|noise|grain|icon|-tile\.|-mask|globe/emblems', re.I)
EXT = re.compile(r'''[^\s"'`()<>,=\\]+\.(?:webp|jpe?g|png|gif|avif|svg)(?=[\s"'`()<>,?#\\&]|$)''', re.I)

def refs():
    seen = []
    for page in PAGES:
        if not os.path.exists(page): continue
        text = open(page, encoding='utf-8').read().replace('\\/', '/').replace('&amp;', '&')
        for m in EXT.finditer(text):
            u = unquote(m.group(0)).replace('https://scar.lat', '')
            if u.startswith(('http', 'data:', '//')): continue
            bases = [''] if u.startswith('/') else [os.path.dirname(page), '']
            for b in bases:
                p = os.path.normpath(os.path.join(b, u.lstrip('/')))
                if os.path.isfile(p):
                    if not SKIP.search(p) and p not in seen: seen.append(p)
                    break
    for s in sorted(glob.glob('logos/svg/*.svg')):
        if s not in seen: seen.append(s)
    return seen

def flat(im):
    """first frame; see-through pictures get a white ground, or black when they are light"""
    im.seek(0) if getattr(im, 'n_frames', 1) > 1 else None
    if im.mode in ('P', 'LA', 'PA') or 'transparency' in im.info: im = im.convert('RGBA')
    if im.mode == 'RGBA' and im.getchannel('A').getextrema()[0] < 250:
        a = im.getchannel('A'); g = im.convert('L'); n = w = 0
        s = (64, 64); ga, aa = g.resize(s).tobytes(), a.resize(s).tobytes()
        for x, y in zip(ga, aa):
            if y > 128: n += 1; w += x > 215
        ground = (22, 22, 26) if n and w / n > .25 else (255, 255, 255)
        out = Image.new('RGB', im.size, ground); out.paste(im.convert('RGB'), mask=a); return out
    return im.convert('RGB')

def svgs(paths):
    from playwright.sync_api import sync_playwright
    out = {}
    with sync_playwright() as p:
        g = p.chromium.launch().new_page(viewport={'width': 700, 'height': 700})
        for s in paths:
            g.set_content('<body style="margin:0;width:700px;height:700px;display:grid;place-items:center">%s</body>' % ('<img style="width:460px;height:460px;object-fit:contain" src="data:image/svg+xml;base64,%s">' % base64.b64encode(open(s, 'rb').read()).decode()))
            g.wait_for_function('document.images[0].complete')
            out[s] = flat(Image.open(io.BytesIO(g.screenshot(omit_background=True))))
    return out

def key(im):
    s = im.convert('L').resize((17, 16), Image.LANCZOS).tobytes()
    bits = 0
    for y in range(16):
        for x in range(16): bits = bits << 1 | (s[y * 17 + x] > s[y * 17 + x + 1])
    c = im.resize((4, 4), Image.BOX).tobytes()
    return bits, c

def load(p):
    try:
        im = ImageOps.exif_transpose(flat(Image.open(p)))
        im.thumbnail((1400, 1400), Image.LANCZOS)
        return im
    except Exception as e: print('skipped', p, e)

def main():
    paths = refs(); vec = [p for p in paths if p.endswith('.svg')]; drawn = svgs(vec)
    with ThreadPoolExecutor(4) as ex: ims = list(ex.map(lambda p: drawn.get(p) or load(p), paths))
    keep, keys = [], []
    for p, im in zip(paths, ims):
        if im is None or min(im.size) < 180 and not p.endswith('.svg'): continue
        lo = im.convert('L').resize((32, 32)); e = lo.getextrema()
        if e[1] - e[0] < 12 and not p.endswith('.svg'): continue                                    # an empty picture
        k = key(im); a = im.width / im.height; same = False
        for q, (b, c, a2) in zip(keep, keys):
            if abs(a - a2) < .12 * a and bin(k[0] ^ b).count('1') <= (3 if p.endswith('.svg') else 14) and sum(abs(x - y) for x, y in zip(k[1], c)) / 48 < 12: same = True; break
        if same: continue
        keep.append((p, im)); keys.append((k[0], k[1], a))
    n = len(keep); cols = -(-n ** .5 // 1); cols = int(cols); rows = -(-n // cols)
    for f in glob.glob('gallery/img/*.webp'): os.remove(f)
    sheet = Image.new('RGB', (cols * CELL, rows * CELL), 'white'); aspects = []
    def one(i):
        im = keep[i][1]; w, h = im.size; a = min(MAX_ASPECT, max(1 / MAX_ASPECT, w / h))
        if a != w / h:                                                    # very long ones: the middle part
            cw, ch = (round(h * a), h) if w / h > a else (w, round(w / a)); im = im.crop(((w - cw) // 2, (h - ch) // 2, (w - cw) // 2 + cw, (h - ch) // 2 + ch))
        im = im.copy(); im.thumbnail((BIG, BIG), Image.LANCZOS); im.save('gallery/img/%d.webp' % (i + 1), quality=74, method=5)
        return round(a, 3), im.resize((CELL, CELL), Image.LANCZOS)
    with ThreadPoolExecutor(4) as ex:
        for i, (a, th) in enumerate(ex.map(one, range(n))): aspects.append(a); sheet.paste(th, (i % cols * CELL, i // cols * CELL))
    sheet.save('gallery/sheet.webp', quality=72, method=5)
    json.dump({'cols': cols, 'rows': rows, 'cell': CELL, 'a': aspects}, open('gallery/images.json', 'w'), separators=(',', ':'))
    print(len(paths), 'images on the site,', n, 'in the gallery')
    return [p for p, _ in keep]

if __name__ == '__main__':
    names = main()
    if '-v' in sys.argv: print('\n'.join('%d %s' % (i + 1, p) for i, p in enumerate(names)))
