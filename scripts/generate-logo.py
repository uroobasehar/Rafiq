#!/usr/bin/env python3
"""Rafeeq's logo: the name رفیق in Nastaliq calligraphy (Noto Nastaliq Urdu Bold, SIL OFL), in a cream-to-gold
gradient, on a deep purple disc ringed with gold beads inside a gold eight-pointed star (rub el hizb), over a royal
purple field with a faint gold rosette. Renders every app image that carries the mark with headless Chrome:
icon, Android adaptive layers (foreground, background, monochrome), splash, favicon, notification icon and a
transparent logo for screens and the README.

  python3 scripts/generate-logo.py        (needs Playwright and Chrome; run `npm ci` first for the font)
"""
import io
import math
import os

from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'images')
FONT = os.path.join(ROOT, 'node_modules', '@expo-google-fonts', 'noto-nastaliq-urdu', '700Bold', 'NotoNastaliqUrdu_700Bold.ttf')
WORD = 'رفیق'

PURPLE_HI = '#8158C2'
PURPLE_LO = '#22103F'
DISC = ('#3B1F66', '#1E0E38')
CREAM = ('#FFF8E6', '#F6DC8C')
GOLD = ('#FBE6A2', '#E2B457', '#A8761F')
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')

# Coordinates of the word in its own canvas (measured once, then scaled into each image).
TEXT = f'<text x="1024" y="1300" text-anchor="middle" font-family="Nast" font-size="900" fill="FILL">{WORD}</text>'


def star(cx, cy, r, ri, n=8, rot=-math.pi / 2):
    return ' '.join(
        f'{cx + (r if i % 2 == 0 else ri) * math.cos(rot + i * math.pi / n):.1f},{cy + (r if i % 2 == 0 else ri) * math.sin(rot + i * math.pi / n):.1f}'
        for i in range(n * 2)
    )


DEFS = f'''<defs>
<radialGradient id="bg" cx="50%" cy="34%" r="80%"><stop offset="0" stop-color="{PURPLE_HI}"/><stop offset="0.55" stop-color="#4A2A80"/><stop offset="1" stop-color="{PURPLE_LO}"/></radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="{GOLD[0]}"/><stop offset="0.5" stop-color="{GOLD[1]}"/><stop offset="1" stop-color="{GOLD[2]}"/></linearGradient>
<radialGradient id="disc" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="{DISC[0]}"/><stop offset="1" stop-color="{DISC[1]}"/></radialGradient>
<linearGradient id="cream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CREAM[0]}"/><stop offset="1" stop-color="{CREAM[1]}"/></linearGradient>
<linearGradient id="shine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.45"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
</defs>'''


class Renderer:
    def __init__(self, p):
        self.browser = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None)
        self.page = self.browser.new_page()

    def png(self, svg: str, size: int) -> Image.Image:
        html = f'''<html><head><meta charset="utf-8"><style>@font-face{{font-family:Nast;src:url(file://{FONT})}}
        html,body{{margin:0;background:transparent}} svg{{display:block}}</style></head><body>{svg}</body></html>'''
        self.page.set_viewport_size({'width': size, 'height': size})
        tmp = os.path.join(ROOT, 'build', 'logo.html')
        os.makedirs(os.path.dirname(tmp), exist_ok=True)
        with open(tmp, 'w', encoding='utf-8') as f:
            f.write(html)
        self.page.goto('file://' + tmp)
        self.page.evaluate("document.fonts.load('900px Nast', 'رفیق').then(() => document.fonts.ready)")
        if not self.page.evaluate("document.fonts.check('900px Nast')"):
            raise SystemExit('Nastaliq font did not load')
        self.page.wait_for_timeout(150)
        return Image.open(io.BytesIO(self.page.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size})))

    def close(self):
        self.browser.close()


def word_box(r: Renderer):
    """Ink bounds of the word in its 2048 canvas: (centre x, centre y, width, height)."""
    img = r.png(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 2048 2048" width="2048" height="2048">{TEXT.replace("FILL", "#000")}</svg>', 2048)
    x0, y0, x1, y1 = img.getchannel('A').getbbox()
    return ((x0 + x1) / 2, (y0 + y1) / 2, x1 - x0, y1 - y0)


def word(box, cx, cy, w, fill):
    """The word scaled so its ink is `w` wide, centred on (cx, cy)."""
    bx, by, bw, bh = box
    s = w / bw
    return f'<g transform="translate({cx} {cy}) scale({s:.4f}) translate({-bx:.1f} {-by:.1f})">{TEXT.replace("FILL", fill)}</g>'


def emblem(box, cx, cy, scale, mono=False):
    """Gold eight-pointed star, emerald disc with a gold ring, and the name. `scale` 1 = the full-size icon."""
    k = scale
    gold = '#FFFFFF' if mono else 'url(#gold)'
    if mono:
        # Monochrome (Android themed icons): a ring and the name, both solid; the system tints them.
        return (
            f'<circle cx="{cx}" cy="{cy}" r="{300 * k:.1f}" fill="none" stroke="#FFFFFF" stroke-width="{26 * k:.1f}"/>'
            f'<polygon points="{star(cx, cy, 392 * k, 330 * k)}" fill="none" stroke="#FFFFFF" stroke-width="{18 * k:.1f}" stroke-linejoin="round"/>'
            + word(box, cx, cy + 6 * k, 380 * k, '#FFFFFF')
        )
    sq = 600 * k
    beads = ''.join(
        f'<circle cx="{math.cos(i * math.pi / 12) * 276 * k:.1f}" cy="{math.sin(i * math.pi / 12) * 276 * k:.1f}" r="{6.5 * k:.1f}" fill="url(#gold)"/>'
        for i in range(24)
    )
    return (
        f'<g transform="translate({cx} {cy})">'
        # gold star: two rounded squares with a darker gold edge
        f'<rect x="{-sq / 2:.1f}" y="{-sq / 2:.1f}" width="{sq:.1f}" height="{sq:.1f}" rx="{46 * k:.1f}" fill="{gold}" stroke="#8A5E14" stroke-width="{5 * k:.1f}"/>'
        f'<rect x="{-sq / 2:.1f}" y="{-sq / 2:.1f}" width="{sq:.1f}" height="{sq:.1f}" rx="{46 * k:.1f}" fill="{gold}" stroke="#8A5E14" stroke-width="{5 * k:.1f}" transform="rotate(45)"/>'
        # purple disc with a double gold ring and a ring of gold beads
        f'<circle r="{322 * k:.1f}" fill="url(#disc)"/>'
        f'<circle r="{304 * k:.1f}" fill="none" stroke="url(#gold)" stroke-width="{9 * k:.1f}"/>'
        f'<circle r="{250 * k:.1f}" fill="none" stroke="url(#gold)" stroke-opacity="0.55" stroke-width="{3 * k:.1f}"/>'
        + beads
        + '</g>'
        + word(box, cx, cy + 10 * k, 360 * k, 'url(#cream)')
    )


def background(size):
    c = size / 2
    return (
        f'<rect width="{size}" height="{size}" fill="url(#bg)"/>'
        f'<g fill="none" stroke="#F3D27A" stroke-opacity="0.13" stroke-width="{size / 300:.2f}">'
        f'<polygon points="{star(c, c, size * 0.55, size * 0.42)}"/>'
        f'<polygon points="{star(c, c, size * 0.69, size * 0.53, 8, -math.pi / 2 + math.pi / 8)}"/>'
        f'<circle cx="{c}" cy="{c}" r="{size * 0.36:.1f}"/>'
        f'<circle cx="{c}" cy="{c}" r="{size * 0.47:.1f}"/></g>'
    )


def svg(size, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" width="{size}" height="{size}">{DEFS}{body}</svg>'


def save(img: Image.Image, name: str, size=None, rgb=False):
    if size and img.size != (size, size):
        img = img.resize((size, size), Image.LANCZOS)
    if rgb:
        img = img.convert('RGB')
    img.save(os.path.join(OUT, name))
    print('wrote', name, img.size)


def main():
    if not os.path.exists(FONT):
        raise SystemExit('Noto Nastaliq Urdu not found: run `npm ci` first.')
    with sync_playwright() as p:
        r = Renderer(p)
        box = word_box(r)
        # App icon (iOS/Android legacy): full bleed, the system rounds the corners.
        save(r.png(svg(1024, background(1024) + emblem(box, 512, 512, 1.0)), 1024), 'icon.png', rgb=True)
        # Adaptive icon: background layer + foreground inside the 66% safe zone.
        save(r.png(svg(1024, background(1024)), 1024), 'adaptive-background.png', rgb=True)
        save(r.png(svg(1024, emblem(box, 512, 512, 0.74)), 1024), 'adaptive-icon.png')
        save(r.png(svg(1024, emblem(box, 512, 512, 0.7, mono=True)), 1024), 'adaptive-monochrome.png')
        # Splash and in-app logo: the emblem alone on transparent.
        mark = r.png(svg(1024, emblem(box, 512, 512, 1.15)), 1024)
        save(mark, 'splash-icon.png', 512)
        save(mark, 'logo-mark.png', 512)
        # Favicon: the full icon, small.
        save(r.png(svg(1024, background(1024) + emblem(box, 512, 512, 1.08)), 1024), 'favicon.png', 64)
        # Android notification icon: white silhouette on transparent.
        save(r.png(svg(1024, emblem(box, 512, 512, 1.2, mono=True)), 1024), 'notification-icon.png', 96)
        # README / store artwork.
        big = r.png(svg(1024, background(1024) + emblem(box, 512, 512, 1.0)), 1024)
        big.convert('RGB').resize((512, 512), Image.LANCZOS).save(os.path.join(ROOT, 'docs', 'screenshots', 'logo.png'))
        print('wrote docs/screenshots/logo.png')
        r.close()


if __name__ == '__main__':
    main()
