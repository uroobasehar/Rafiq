#!/usr/bin/env python3
"""Generates the original Rafiq app artwork (icon, adaptive icon layers, splash, notification icon,
widget previews) as SVG and renders it to PNG with rsvg-convert. Run: python3 scripts/generate-assets.py"""
import math
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'images')
os.makedirs(OUT, exist_ok=True)

EMERALD_1 = '#0E7A62'
EMERALD_2 = '#064334'
GOLD_1 = '#F3D27A'
GOLD_2 = '#C08A2E'
CREAM = '#FFF7E6'


def star_points(cx, cy, r_outer, r_inner, n=8, rot=-math.pi / 2):
    pts = []
    for i in range(n * 2):
        r = r_outer if i % 2 == 0 else r_inner
        a = rot + i * math.pi / n
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return ' '.join(f'{x:.2f},{y:.2f}' for x, y in pts)


def khatam(cx, cy, s):
    """Eight-pointed star made of two squares (rub el hizb)."""
    half = s / 2
    sq = f'M{cx-half:.2f},{cy-half:.2f} h{s:.2f} v{s:.2f} h{-s:.2f} Z'
    return sq


def rosette_pattern(cx, cy, radius, rings=5):
    """Subtle 8-fold geometric lattice used behind the emblem."""
    lines = []
    for ring in range(1, rings + 1):
        r = radius * ring / rings
        lines.append(f'<polygon points="{star_points(cx, cy, r, r * 0.76, 8, -math.pi / 2 + math.pi / 8 * ring)}" />')
    for i in range(16):
        a = i * math.pi / 8
        lines.append(f'<line x1="{cx}" y1="{cy}" x2="{cx + radius * math.cos(a):.2f}" y2="{cy + radius * math.sin(a):.2f}" />')
    return '\n'.join(lines)


def emblem(cx, cy, size, gold=True, mono=False):
    """Gold eight-pointed star framing a crescent and star."""
    s = size
    sq = s * 0.62
    fill_star = 'url(#gold)' if gold and not mono else ('#FFFFFF' if mono else GOLD_1)
    inner = '#FFFFFF' if mono else EMERALD_2
    crescent = '#FFFFFF' if mono else CREAM
    parts = [
        f'<g transform="rotate(0 {cx} {cy})"><rect x="{cx-sq/2:.2f}" y="{cy-sq/2:.2f}" width="{sq:.2f}" height="{sq:.2f}" rx="{sq*0.06:.2f}" fill="{fill_star}"/></g>',
        f'<g transform="rotate(45 {cx} {cy})"><rect x="{cx-sq/2:.2f}" y="{cy-sq/2:.2f}" width="{sq:.2f}" height="{sq:.2f}" rx="{sq*0.06:.2f}" fill="{fill_star}"/></g>',
    ]
    if mono:
        # monochrome: star with the inner disc cut out (true transparency), crescent drawn inside
        mid = f'mono{int(cx)}{int(s)}'
        return (
            f'<mask id="{mid}"><rect x="-10%" y="-10%" width="120%" height="120%" fill="white"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{s*0.235:.2f}" fill="black"/></mask>'
            f'<g mask="url(#{mid})">' + parts[0] + parts[1] + '</g>' + crescent_path(cx, cy, s * 0.19, '#FFFFFF')
        )
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{s*0.245:.2f}" fill="{inner}"/>')
    parts.append(f'<circle cx="{cx}" cy="{cy}" r="{s*0.245:.2f}" fill="none" stroke="url(#gold)" stroke-width="{s*0.018:.2f}"/>')
    parts.append(crescent_path(cx, cy, s * 0.19, crescent))
    return '\n'.join(parts)


def crescent_path(cx, cy, r, color):
    # crescent = big circle minus offset circle, plus a small 5-point star
    ox = r * 0.42
    mask_id = f'm{int(cx)}{int(cy)}{int(r)}'
    star = star_points(cx + r * 0.42, cy - r * 0.05, r * 0.34, r * 0.14, 5, -math.pi / 2)
    return (
        f'<mask id="{mask_id}"><rect x="0" y="0" width="100%" height="100%" fill="white"/>'
        f'<circle cx="{cx + ox:.2f}" cy="{cy - r*0.12:.2f}" r="{r*0.82:.2f}" fill="black"/></mask>'
        f'<circle cx="{cx - r*0.08:.2f}" cy="{cy:.2f}" r="{r:.2f}" fill="{color}" mask="url(#{mask_id})"/>'
        f'<polygon points="{star}" fill="{color}"/>'
    )


DEFS = f'''<defs>
<radialGradient id="bg" cx="50%" cy="38%" r="75%">
  <stop offset="0" stop-color="{EMERALD_1}"/><stop offset="1" stop-color="{EMERALD_2}"/>
</radialGradient>
<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="{GOLD_1}"/><stop offset="0.55" stop-color="#E2B456"/><stop offset="1" stop-color="{GOLD_2}"/>
</linearGradient>
</defs>'''


def svg(w, h, body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{DEFS}{body}</svg>'


def render(name, content, w, h):
    svg_path = os.path.join(OUT, name.replace('.png', '.svg'))
    with open(svg_path, 'w') as f:
        f.write(content)
    subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h), svg_path, '-o', os.path.join(OUT, name)], check=True)
    os.remove(svg_path)


def main():
    N = 1024
    c = N / 2
    pattern = f'<g fill="none" stroke="#FFFFFF" stroke-opacity="0.07" stroke-width="3">{rosette_pattern(c, c, N*0.72, 6)}</g>'
    # Full icon (iOS + legacy Android)
    render('icon.png', svg(N, N, f'<rect width="{N}" height="{N}" fill="url(#bg)"/>{pattern}{emblem(c, c, N*0.78)}'), N, N)
    # Adaptive icon: foreground within the 66% safe zone, background separate
    render('adaptive-icon.png', svg(N, N, emblem(c, c, N * 0.56)), N, N)
    render('adaptive-background.png', svg(N, N, f'<rect width="{N}" height="{N}" fill="url(#bg)"/>{pattern}'), N, N)
    render('adaptive-monochrome.png', svg(N, N, emblem(c, c, N * 0.56, mono=True)), N, N)
    # Splash emblem (transparent, drawn over emerald background colour)
    render('splash-icon.png', svg(N, N, emblem(c, c, N * 0.9)), 512, 512)
    # Favicon for web preview
    render('favicon.png', svg(N, N, f'<rect width="{N}" height="{N}" rx="200" fill="url(#bg)"/>{emblem(c, c, N*0.8)}'), 64, 64)
    # Notification small icon: white silhouette on transparent background
    n = 96
    render('notification-icon.png', svg(n, n, emblem(n / 2, n / 2, n * 1.1, mono=True)), 96, 96)
    # Widget preview images
    for name, w, h in [('widget-prayer.png', 640, 320), ('widget-next.png', 320, 320), ('widget-ayah.png', 640, 320), ('widget-goals.png', 640, 320)]:
        body = (
            f'<rect width="{w}" height="{h}" rx="36" fill="url(#bg)"/>'
            f'<g fill="none" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="2">{rosette_pattern(w*0.85, h*0.15, h*0.9, 4)}</g>'
            f'{emblem(h*0.28, h*0.3, h*0.34)}'
            f'<rect x="{h*0.5}" y="{h*0.2}" width="{w*0.45}" height="{h*0.08}" rx="{h*0.04}" fill="{CREAM}" fill-opacity="0.9"/>'
            f'<rect x="{h*0.5}" y="{h*0.34}" width="{w*0.3}" height="{h*0.06}" rx="{h*0.03}" fill="{GOLD_1}" fill-opacity="0.8"/>'
            + ''.join(
                f'<rect x="{h*0.12 + i*(w-h*0.24)/5:.1f}" y="{h*0.62}" width="{(w-h*0.24)/5 - 12:.1f}" height="{h*0.24}" rx="16" fill="#FFFFFF" fill-opacity="{0.22 if i == 2 else 0.1}"/>'
                for i in range(5)
            )
        )
        render(name, svg(w, h, body), w, h)
    print('assets written to', OUT)


if __name__ == '__main__':
    main()
