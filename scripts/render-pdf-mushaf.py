#!/usr/bin/env python3
"""Prints build/pdf-mushaf/mushaf16.html (from scripts/build-pdf-mushaf.mjs) to assets/mushaf/rafiq-16-line.pdf with
headless Chrome through Playwright, and writes a few preview pages as PNG to build/pdf-mushaf/ for checking.

  pip install playwright   (uses the system Chrome at /usr/bin/google-chrome, or set CHROME=/path/to/chrome)
  python3 scripts/render-pdf-mushaf.py
"""
import os
import sys

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'build', 'pdf-mushaf', 'mushaf16.html')
OUT = os.path.join(ROOT, 'assets', 'mushaf', 'rafiq-16-line.pdf')
PREVIEW = [int(p) for p in sys.argv[1:]] or [1, 2, 3, 4, 50, 222, 547]


def main():
    if not os.path.exists(SRC):
        sys.exit('Run `node scripts/build-pdf-mushaf.mjs` first.')
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    chrome = os.environ.get('CHROME', '/usr/bin/google-chrome')
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=chrome if os.path.exists(chrome) else None, args=['--allow-file-access-from-files'])
        page = browser.new_page(viewport={'width': 416, 'height': 680}, device_scale_factor=2)
        page.goto('file://' + SRC, wait_until='load', timeout=300000)
        page.wait_for_selector('body[data-ready="1"]', timeout=300000)
        for n in PREVIEW:
            el = page.query_selector(f'section[data-page="{n}"]')
            if el:
                el.screenshot(path=os.path.join(ROOT, 'build', 'pdf-mushaf', f'preview-{n}.png'))
        page.pdf(path=OUT, prefer_css_page_size=True, print_background=True)
        browser.close()
    print(f'wrote {OUT} ({os.path.getsize(OUT) / 1024 / 1024:.1f} MB)')


if __name__ == '__main__':
    main()
