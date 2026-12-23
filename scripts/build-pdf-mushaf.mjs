#!/usr/bin/env node
/**
 * Builds the HTML for Rafiq's own PDF Mushaf: the 548 pages of the 16-line Indo-Pak (Taj Company) page and line
 * breaks, set in the KFGQPC Uthmanic Hafs font from the app's verified text, with an ornamental frame, surah
 * headings and the margin signs of Indo-Pak prints (ع ruku, الربع / النصف / الثلٰثة, juz, manzil, sajdah).
 * Page n of the PDF is page n of a 16-line Taj print. No scan is used: every letter comes from assets/db/quran.db.
 *
 *   node scripts/build-pdf-mushaf.mjs           → build/pdf-mushaf/mushaf16.html
 *   python3 scripts/render-pdf-mushaf.py        → assets/mushaf/rafiq-16-line.pdf (headless Chrome, Playwright)
 *
 * The build refuses to write the HTML unless every one of the 83,668 word ids (words and verse numbers) is placed
 * exactly once, in order.
 */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lineTokens, LAYOUT_PAGES } from '../src/core/mushafLayout.ts';
import { JUZ_QUARTER_NAME, juzQuarterAt, lineMarkers } from '../src/core/mushafMarkers.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build', 'pdf-mushaf');
const LAYOUT = 16;
const TOTAL_WORDS = 83668;
const BISMILLAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

const ar = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const db = new DatabaseSync(path.join(root, 'assets', 'db', 'quran.db'), { readOnly: true });
const surahs = db.prepare('SELECT id, name_ar AS nameAr, ayah_count AS ayahCount, ruku_count AS rukuCount, revelation FROM surahs ORDER BY id').all();
const verses = db
  .prepare(
    'SELECT id, surah, ayah, text, juz, rub, rub_start AS rubStart, sajda, ruku_end AS rukuEnd, ruku_no AS rukuNo, ruku_len AS rukuLen, ruku_juz AS rukuJuz, manzil, manzil_start AS manzilStart, wid, wcount, wmap FROM ayahs ORDER BY id',
  )
  .all();
const lines = db
  .prepare('SELECT page, line, type, centered, first_word AS firstWord, last_word AS lastWord, surah FROM layout_lines WHERE layout = ? ORDER BY page, line')
  .all(LAYOUT);
db.close();

const byPage = new Map();
for (const l of lines) {
  const list = byPage.get(l.page) ?? [];
  list.push({ ...l, centered: !!l.centered });
  byPage.set(l.page, list);
}
if (byPage.size !== LAYOUT_PAGES[LAYOUT]) throw new Error(`expected ${LAYOUT_PAGES[LAYOUT]} pages, found ${byPage.size}`);

/** Verses with any word on the given word-id range. */
function versesFor(first, last) {
  let lo = 0;
  let hi = verses.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (verses[mid].wid + verses[mid].wcount - 1 < first) lo = mid + 1;
    else hi = mid;
  }
  const outV = [];
  for (let k = lo; k < verses.length && verses[k].wid <= last; k++) outV.push(verses[k]);
  return outV;
}

function marginHtml(marks) {
  return marks
    .map((m) => {
      switch (m.kind) {
        case 'ruku':
          return `<div class="mk ruku"><b>${ar(m.no)}</b><i>ع</i><b>${ar(m.len)}</b></div>`;
        case 'juzQuarter':
          return `<div class="mk q">${JUZ_QUARTER_NAME[m.part]}</div>`;
        case 'juz':
          return `<div class="mk j"><small>الجزء</small>${ar(m.juz)}</div>`;
        case 'manzil':
          return `<div class="mk z"><small>منزل</small>${ar(m.manzil)}</div>`;
        case 'sajda':
          return `<div class="mk s">۩<small>سجدة</small></div>`;
        default:
          return '';
      }
    })
    .join('');
}

const seen = new Uint8Array(TOTAL_WORDS + 1);
let lastSeen = 0;
const pagesHtml = [];

for (let page = 1; page <= LAYOUT_PAGES[LAYOUT]; page++) {
  const rows = byPage.get(page);
  const ayahLines = rows.filter((l) => l.type === 'ayah');
  const first = Math.min(...ayahLines.map((l) => l.firstWord));
  const last = Math.max(...ayahLines.map((l) => l.lastWord));
  const vs = versesFor(first, last);
  const firstVerse = vs.find((v) => v.wid >= first) ?? vs[0];
  const outer = page % 2 === 1 ? 'right' : 'left';
  const short = page <= 2;
  const q = juzQuarterAt(firstVerse.rub);
  const header = `<header><span>${esc(`سورة ${surahs[firstVerse.surah - 1].nameAr}`)}</span><span>${esc(`الجزء ${ar(firstVerse.juz)}`)}${q ? ` · ${JUZ_QUARTER_NAME[q]}` : ''}</span></header>`;
  const body = rows
    .map((l, i) => {
      if (l.type === 'surah') {
        const s = surahs[l.surah - 1];
        const next = rows[i + 1];
        const inline = s.id !== 1 && s.id !== 9 && next?.type !== 'bismillah';
        return `<div class="row"><div class="gut"></div><div class="sh"><span class="meta">${esc(`آياتها ${ar(s.ayahCount)}`)}</span><span class="nm">${esc(`سورة ${s.nameAr}`)}${inline ? `<em>${BISMILLAH}</em>` : ''}</span><span class="meta">${esc(`ركوعاتها ${ar(s.rukuCount)}`)}</span></div><div class="gut"></div></div>`;
      }
      if (l.type === 'bismillah') return `<div class="row"><div class="gut"></div><div class="ln c bism">${BISMILLAH}</div><div class="gut"></div></div>`;
      const toks = lineTokens(l, versesFor(l.firstWord, l.lastWord));
      for (const tk of toks) {
        const id = Number(tk.key);
        if (seen[id]) throw new Error(`word ${id} placed twice (page ${page})`);
        seen[id] = 1;
        if (id < lastSeen) throw new Error(`word ${id} out of order (page ${page})`);
        lastSeen = id;
      }
      // Ids that render nothing (a word standing for two ids) are still covered.
      for (let w = l.firstWord; w <= l.lastWord; w++) seen[w] = 1;
      const marks = lineMarkers(l, versesFor(l.firstWord, l.lastWord), 'indopak');
      const words = toks.map((tk) => (tk.text == null ? `<span class="n">${ar(tk.ayah)}</span>` : `<span>${esc(tk.text)}</span>`)).join('');
      const gutter = `<div class="gut">${marginHtml(marks)}</div>`;
      return `<div class="row">${outer === 'right' ? gutter : '<div class="gut"></div>'}<div class="ln${l.centered || short ? ' c' : ''}">${words}</div>${outer === 'left' ? gutter : '<div class="gut"></div>'}</div>`;
    })
    .join('');
  pagesHtml.push(
    `<section class="page ${short ? 'short' : ''}" data-page="${page}"><div class="frame"><div class="inner">${header}<div class="body">${body}</div><footer><span>${ar(page)}</span></footer></div></div></section>`,
  );
}

for (let w = 1; w <= TOTAL_WORDS; w++) if (!seen[w]) throw new Error(`word ${w} missing`);

const font = (f) => pathToFileURL(path.join(root, f)).href;
const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Rafiq Mushaf — 16 lines</title>
<style>
@font-face { font-family: Hafs; src: url('${font('assets/fonts/UthmanicHafs.otf')}'); }
@font-face { font-family: Naskh; src: url('${font('assets/fonts/NotoNaskhArabic.ttf')}'); }
@page { size: 110mm 180mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { background: #FBF6E9; }
.page { width: 110mm; height: 180mm; padding: 3.2mm; page-break-after: always; break-after: page; overflow: hidden; background: #FBF6E9; }
.frame { height: 100%; border: 0.7mm solid #0F5A47; padding: 0.7mm; border-radius: 1.2mm; position: relative; }
.frame::before { content: ''; position: absolute; inset: 0.55mm; border: 0.25mm solid #B88A2E; border-radius: 0.8mm; pointer-events: none; }
.inner { height: 100%; border: 0.35mm solid #0F5A47; border-radius: 0.6mm; display: flex; flex-direction: column; padding: 0 1.2mm; background:
  linear-gradient(#FFFDF6, #FFFDF6) padding-box; }
header { height: 6.2mm; display: flex; justify-content: space-between; align-items: center; font-family: Naskh; font-size: 8.6pt; color: #0F5A47; border-bottom: 0.25mm solid #B88A2E; padding: 0 1mm; }
footer { height: 5.6mm; display: flex; justify-content: center; align-items: center; border-top: 0.25mm solid #B88A2E; }
footer span { font-family: Naskh; font-size: 8.4pt; color: #0F5A47; border: 0.25mm solid #B88A2E; border-radius: 3mm; padding: 0 2.6mm; line-height: 4.2mm; }
.body { flex: 1; display: flex; flex-direction: column; justify-content: flex-start; padding: 0.6mm 0; }
.short .body { justify-content: center; }
.row { flex: 0 0 auto; height: calc((180mm - 6.4mm - 2.8mm - 0.7mm - 6.2mm - 5.6mm - 1.2mm - 0.7mm) / 16); display: flex; flex-direction: row; align-items: center; }
.gut { width: 8.8mm; flex: 0 0 8.8mm; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0.3mm; }
.ln { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: row; justify-content: space-between; align-items: center; font-family: Hafs; font-size: 18.5px; margin: 0 0.8mm; color: #141414; white-space: nowrap; }
.ln.c { justify-content: center; gap: 0.35em; }
.ln span { display: inline-block; }
.ln .n { color: #0F5A47; }
.bism { color: #0F5A47; }
.sh { flex: 1; height: 86%; display: flex; justify-content: space-between; align-items: center; border: 0.35mm solid #0F5A47; outline: 0.2mm solid #B88A2E; outline-offset: 0.35mm; border-radius: 1mm; background: #EEF4EC; padding: 0 2mm; }
.sh .nm { font-family: Naskh; font-weight: 700; font-size: 11pt; color: #0F5A47; display: flex; align-items: center; gap: 2mm; }
.sh .nm em { font-family: Hafs; font-style: normal; font-weight: 400; font-size: 10pt; color: #3d4a44; }
.sh .meta { font-family: Naskh; font-size: 6.6pt; color: #5b6d63; }
.mk { font-family: Naskh; color: #0F5A47; text-align: center; line-height: 1; display: flex; flex-direction: column; align-items: center; }
.mk.ruku b { font-weight: 500; font-size: 5.6pt; }
.mk.ruku i { font-style: normal; font-weight: 700; font-size: 9pt; line-height: 1.05; }
.mk.q { font-size: 5.3pt; font-weight: 700; color: #8A6420; border: 0.2mm solid #B88A2E; border-radius: 0.8mm; padding: 0.5mm 0.25mm; max-width: 8.6mm; white-space: nowrap; }
.mk.j, .mk.z { font-size: 8pt; font-weight: 700; }
.mk small { font-size: 5pt; font-weight: 500; }
.mk.s { font-size: 10pt; color: #8A6420; }
</style></head><body>
${pagesHtml.join('\n')}
<script>
// Fit every justified line: lines wider than the column shrink alone; the rest spread to the edges.
document.fonts.ready.then(() => {
  for (const ln of document.querySelectorAll('.ln')) {
    const avail = ln.clientWidth;
    const spans = [...ln.children];
    const fs = parseFloat(getComputedStyle(ln).fontSize);
    const gap = ln.classList.contains('c') ? 0.35 : 0.18;
    const natural = spans.reduce((n, s) => n + s.getBoundingClientRect().width, 0) + Math.max(0, spans.length - 1) * gap * fs;
    if (natural > avail * 0.995) ln.style.fontSize = (fs * (avail * 0.985) / natural).toFixed(2) + 'px';
  }
  document.body.setAttribute('data-ready', '1');
});
</script>
</body></html>`;

mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, 'mushaf16.html'), html);
console.log(`wrote ${pagesHtml.length} pages, all ${TOTAL_WORDS} word ids placed once → build/pdf-mushaf/mushaf16.html`);
