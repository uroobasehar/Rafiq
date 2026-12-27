#!/usr/bin/env node
/**
 * Builds the HTML for Rafeeq's own PDF Mushaf: the 548 pages of the 16-line Indo-Pak (Taj Company) page and line
 * breaks, set in the KFGQPC Uthmanic Hafs font from the app's verified text, in the look of an Indo-Pak print: a
 * patterned border band with the para, page and surah in cartouches, a double-ruled text frame, ruled lines, and the
 * margin signs (ع ruku, الربع / النصف / الثلٰثة, juz, manzil, sajdah) in small boxes on the band.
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
import { JUZ_QUARTER_NAME, juzQuarterAt, lineMarkers, PARA_NAMES } from '../src/core/mushafMarkers.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'build', 'pdf-mushaf');
const LAYOUT = 16;
const TOTAL_WORDS = 83668;
const BISMILLAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

// Border-band tiles as small PNGs: Chrome keeps one image per PDF instead of drawing thousands of vector tiles.
// (Drawn with cairo: a diamond lattice with dots, olive on parchment; the plain one has no dots.)
const TILE_BAND = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAABmJLR0QA/wD/AP+gvaeTAAADaElEQVRYhbXZT08TQRQA8Ndiu13aJrJAWxICFRMgJpQmXjRIjImHIgrbAiZ+AQ5+AC9+DS96NiZKaRcTgn8ihhAunqA9GAUi9GL/SEvYdsuyYDxsu5Gy3c68XeY0nem8/NJ9230za3v+7AkAAADjZObnnwKqFYtFAOA4Drf85asXJyeK2rdro319/bhwpcOiIMQTyXcHB39wEXp7+7R+DeRyucbv3EXEKhaLicWFilSpVquCsKj+VLRt7PY4wzBqv+3+vZsD164/fDDl9ngQmmRyQapK6kflVNnd2Q4GB1iWpYrjYtmhweFyRSyXy7Zs5hut46Kmu9sPAIVCDgDa2fZodA6dT3aC7+g0NW/qmm5+OhblZ3w+PwBIVclMPmFApcNiMhGvSJW6ZtblcjEMw0/XTNVqNSnEcSZqkK5GnbLERAcy0FhlogC11FhiIgURasybiEBUGpOm1iCExoypBQitQZuMQCY1OFNTkCUahEkfZKGG1qQDslxDZWoEXZKG3HSu/EBoRPEold7KZn8DQCDQMzoS9ni9xktkWRaWFvP5HACwLBvlZzs7u3RACM3+3q+Vj8uKomgjDodzIjLZ3x9Em+xojSgeNWgAQFFOVj4sl0XReK3BtbOj8yaV3mrQaKZUerPl8mYmu1alq5VolDiL1bzRn8rlSCIwDMNPxdTyV9sjIEtYALDZbOi1Bs3OcdxM7LG73a1W6cml+PHxMclKvz/QbCrQfOr/Jsuy8D6hbg1YluX5GY7j7ABwtaMjFp2rmwoCmWl0JOxwOC+OO52OUChMpNG70WqXDGHyeL0TkckGk9PpiEQeeVpt8Qxu+3N/jIelUiK5QHW7lUUxld7M5rIAEPD3hEJhM5pGEM5E1Yw1Os8yXD5ZpdF/2l+SiUTTtB6y3ESoMaoYLTSRa1rU1JaYqDStdx0mTbQaon0Z2oTQkO5cESachmJvT2VCa+hOPwhNZjTU50MtTSY1mBM0A5N5DfKMUddkiUbnaU/eLulYuM3rlnO5rK/L56I87WZZNhgc2N3ZVk4VSapIUsWMpiyKX75+Xl391DZ260apVPrx8/vQ4LCzfr6PMJnUvHn7upDPn539reWQLMvrG2u0gdQ3QOoeQavSEUHWN9bk+p1xRRvNZPYRsdQc5/lZM6+nMpk9rf8PHBSBDynWHG4AAAAASUVORK5CYII=';
const TILE_PLAIN = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAIAAADYYG7QAAAABmJLR0QA/wD/AP+gvaeTAAAB9ElEQVRYhcXZTXKCMBQA4CcbBTc1lnqrCqg9ZEWIPUaP0VWVGt0AsusCxWoRkvdCzI5hJnwDIXk/ve+vTyAPIQQAMMboU1n0KfYHwXkYxe+73c/jQUKIaLVMszTPc85X5at6GEgIEcfLLM/KyyzP4nhJNOFBfzWuO3HdiRYTElSum7PG9aaB781eXk4mynrCgPYHEUdhmqVnzXwwGPT7fW96MuV5HvMQZ1IG1WrKW1pMaqAGjS6TAqhVo8UkC5LU0E1SICUN0dQOQmgophYQWoM2NYGIGpzpLkiLBmGqB2nUqJpqQNo1SqZbUEcaedMVqFONpOkCMqCRMVmGNa0my7ym2WRVUXoZifpGNBfTa1DGvlWOoCEN0jssxtgseBs6QwBIkk28Do/Ho5lnF0XBP6Ik2QCAbdueN2OMWQDwNBoF/uJsSrgRU1EUfL3abk8a35uPx8+Xv8yw6Z7mah8yZmrQ3O7UBkzNmpqzrFNTq6b+tO/IJKO5Gw9pN0lqmiJGjSZ5TUtMrcWkpGnPOogmVY1UXoY2ITSymSvChNMo5PZKJrRGrfohaaJolOtDrSaiBlNBazDRNcgaY61JiwYAeujWwk1ZuAw4AcCxHd9foNsMeND/wjldQ63kM8Z8f+HYji6Nhl5HlSNUUTpxQtInq4bG9tQvl+79NIbrT/gAAAAASUVORK5CYII=';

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
// The first word of each para (2–30) is set in bold, as in printed copies.
const paraFirstWords = new Set(db.prepare('SELECT a.wid FROM juzs j JOIN ayahs a ON a.id = j.first_ayah_id WHERE j.id > 1').all().map((r) => r.wid));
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
  const header = `<div class="hdr"><span class="ct">${esc(`${PARA_NAMES[firstVerse.juz - 1]} ${ar(firstVerse.juz)}`)}</span><span class="ct pg">${ar(page)}</span><span class="ct">${esc(`${surahs[firstVerse.surah - 1].nameAr} ${ar(firstVerse.surah)}`)}</span></div>`;
  const quarter = q ? `<span class="ct">${JUZ_QUARTER_NAME[q]}</span>` : '<span></span>';
  const footer = `<div class="ftr">${outer === 'right' ? quarter : '<span></span>'}<span class="ct">${esc(`منزل ${ar(firstVerse.manzil)}`)}</span>${outer === 'left' ? quarter : '<span></span>'}</div>`;
  const body = rows
    .map((l, i) => {
      if (l.type === 'surah') {
        const s = surahs[l.surah - 1];
        // As printed: a heading with the Bismillah on one line has the name box on the right, the Bismillah in the
        // centre and the counts on the left. Al-Fatihah (its Bismillah is verse 1), at-Tawbah (none) and surahs whose
        // Bismillah follows on its own line (al-Baqarah…) carry the name in the centre between the two counts.
        const ownLine = rows[i + 1]?.type === 'bismillah';
        const kind = s.revelation === 'meccan' ? 'مكية' : 'مدنية';
        if (!ownLine && s.id !== 1 && s.id !== 9) {
          return `<div class="row"><div class="sh"><span class="sb"><b>${esc(`سورة ${s.nameAr}`)}</b><small>${esc(`${ar(s.id)} · ${kind}`)}</small></span><span class="bc">${BISMILLAH}</span><span class="sb"><small>${esc(`آياتها ${ar(s.ayahCount)}`)}</small><small>${esc(`ركوعاتها ${ar(s.rukuCount)}`)}</small></span></div></div>`;
        }
        return `<div class="row"><div class="sh"><span class="sb"><small class="one">${esc(`آياتها ${ar(s.ayahCount)}`)}</small></span><span class="nm"><b>${esc(`سورة ${s.nameAr}`)}</b> ${esc(kind)}</span><span class="sb"><small class="one">${esc(`ركوعاتها ${ar(s.rukuCount)}`)}</small></span></div></div>`;
      }
      // A Bismillah with its own line: a text line at the page's size, as al-Baqarah's is printed.
      if (l.type === 'bismillah') return `<div class="row"><div class="ln c bism">${BISMILLAH}</div></div>`;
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
      const words = toks.map((tk) => (tk.text == null ? `<span class="n">${ar(tk.ayah)}</span>` : `<span${paraFirstWords.has(Number(tk.key)) ? ' class="pw"' : ''}>${esc(tk.text)}</span>`)).join('');
      const gutter = marks.length ? `<div class="gut ${outer}">${marginHtml(marks)}</div>` : '';
      return `<div class="row">${gutter}<div class="ln${l.centered || short ? ' c' : ''}">${words}</div></div>`;
    })
    .join('');
  pagesHtml.push(
    `<section class="page ${short ? 'short' : ''}" data-page="${page}"><div class="frame">${header}<div class="inner"><div class="body">${body}</div></div>${footer}</div></section>`,
  );
}

for (let w = 1; w <= TOTAL_WORDS; w++) if (!seen[w]) throw new Error(`word ${w} missing`);

const font = (f) => pathToFileURL(path.join(root, f)).href;
const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>Rafeeq Mushaf — 16 lines</title>
<style>
@font-face { font-family: Hafs; src: url('${font('assets/fonts/UthmanicHafs.otf')}'); }
@font-face { font-family: Naskh; src: url('${font('assets/fonts/NotoNaskhArabic.ttf')}'); }
@page { size: 110mm 180mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
:root { --paper: #FCF9EF; --band: #E8E2CA; --rule: #5C5841; --motif: #7B7659; --ink: #121212; }
html, body { background: var(--paper); }
.page { width: 110mm; height: 180mm; padding: 2.6mm; page-break-after: always; break-after: page; overflow: hidden; background: var(--paper); }
/* Border band: an outer double rule around a patterned band (the pattern is a tiny SVG tile). */
.frame { height: 100%; position: relative; border: 0.6mm solid var(--rule); padding: 7mm 5.6mm 6mm;
  background: var(--band) url("${TILE_BAND}") repeat;
  background-size: 2.6mm 2.6mm; }
.frame::before { content: ''; position: absolute; inset: 0.7mm; border: 0.2mm solid var(--rule); pointer-events: none; }
/* Text frame: a double rule on paper. */
.inner { height: 100%; position: relative; border: 0.45mm solid var(--rule); background: var(--paper); padding: 0 1.2mm; }
.inner::after { content: ''; position: absolute; inset: 0.6mm; border: 0.15mm solid var(--rule); pointer-events: none; }
.hdr, .ftr { position: absolute; left: 6.4mm; right: 6.4mm; display: flex; justify-content: space-between; align-items: center; z-index: 2; }
.hdr { top: 1.25mm; height: 4.6mm; }
.ftr { bottom: 0.8mm; height: 4.4mm; }
.hdr > *, .ftr > * { flex: 1; display: flex; }
.hdr > .pg, .ftr > .ct:nth-child(2) { flex: 0 0 auto; }
.hdr > :first-child, .ftr > :first-child { justify-content: flex-start; }
.hdr > :last-child, .ftr > :last-child { justify-content: flex-end; }
.ct { font-family: Naskh; font-size: 7.4pt; line-height: 4mm; color: var(--ink); white-space: nowrap; }
.ct:not(:empty) { flex: 0 0 auto; background: var(--paper); border: 0.25mm solid var(--rule); border-radius: 2.2mm; padding: 0 2.4mm; }
.hdr > .ct:first-child { margin-left: auto; }
.hdr > .ct:last-child { margin-right: auto; }
.body { height: 100%; display: flex; flex-direction: column; justify-content: flex-start; padding: 0.6mm 0; position: relative; z-index: 1; }
.short .body { justify-content: center; }
.row { flex: 0 0 auto; position: relative; height: calc(158.4mm / 16); display: flex; flex-direction: row; align-items: center; }
.row:not(:last-child) { border-bottom: 0.18mm solid var(--rule); }
.short .row { border-bottom: 0; }
/* Margin signs sit on the side band, outside the text frame. */
.gut { position: absolute; top: 0; bottom: 0; width: 5.6mm; display: flex; flex-direction: column; justify-content: center; align-items: center; gap: 0.3mm; }
.gut.right { right: calc(-1.2mm - 0.45mm - 5.6mm); }
.gut.left { left: calc(-1.2mm - 0.45mm - 5.6mm); }
.ln { flex: 1; min-width: 0; height: 100%; display: flex; flex-direction: row; justify-content: space-between; align-items: center; font-family: Hafs; font-size: 20px; margin: 0 0.8mm; color: var(--ink); white-space: nowrap; }
.ln.c { justify-content: center; gap: 0.35em; }
.ln span { display: inline-block; }
.ln .n { color: var(--ink); }
.ln .pw { font-weight: 700; }
.bism { color: var(--ink); }
.row.dbl { height: calc(158.4mm / 8); }
.sh { flex: 1; height: calc(158.4mm / 16 * 0.86); display: flex; justify-content: space-between; align-items: center; gap: 1.4mm; border: 0.35mm solid var(--rule); outline: 0.15mm solid var(--rule); outline-offset: 0.35mm; border-radius: 0.6mm; padding: 0.8mm 1.2mm;
  background: var(--band) url("${TILE_PLAIN}") repeat; background-size: 2mm 2mm; }
.sh .sb { flex: 0 0 18mm; height: 100%; display: flex; flex-direction: column; justify-content: center; align-items: center; background: var(--paper); border: 0.22mm solid var(--rule); border-radius: 0.8mm; font-family: Naskh; color: var(--ink); line-height: 1.15; }
.sh .sb b { font-size: 7.4pt; font-weight: 700; }
.sh .sb small { font-size: 5.6pt; }
.sh .gap { flex: 1; }
.sh .nm { flex: 1; height: 100%; display: flex; justify-content: center; align-items: center; gap: 1.2mm; background: var(--paper); border: 0.25mm solid var(--rule); border-radius: 4mm; font-family: Naskh; font-size: 9pt; color: var(--ink); white-space: nowrap; }
.sh .nm b { font-size: 11pt; font-weight: 700; }
.sh .sb small.one { font-size: 6.6pt; }
.sh .bc { flex: 1; height: 100%; display: flex; justify-content: center; align-items: center; background: var(--paper); border: 0.25mm solid var(--rule); border-radius: 4mm; font-family: Hafs; font-size: 15.5pt; color: var(--ink); white-space: nowrap; }
.hb { flex: 1; height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 0.5mm; }
.hb .sh { flex: 0 0 auto; }
.bm { height: calc(158.4mm / 16 * 0.98); display: flex; justify-content: center; align-items: center; }
.bm span { height: 86%; display: flex; align-items: center; padding: 0 7mm; background: var(--paper); border: 0.25mm solid var(--rule); border-radius: 4mm; font-family: Hafs; font-size: 19px; color: var(--ink); white-space: nowrap; }
.mk { font-family: Naskh; color: var(--ink); text-align: center; line-height: 1; display: flex; flex-direction: column; align-items: center; background: var(--paper); border: 0.22mm solid var(--rule); border-radius: 1.2mm; padding: 0.45mm 0.2mm; width: 5mm; }
.mk.ruku b { font-weight: 500; font-size: 5.4pt; }
.mk.ruku i { font-style: normal; font-weight: 700; font-size: 8.6pt; line-height: 1.05; }
.mk.q { font-size: 4.6pt; font-weight: 700; padding: 0.7mm 0.1mm; white-space: nowrap; }
.mk.j, .mk.z { font-size: 7.4pt; font-weight: 700; }
.mk small { font-size: 4.6pt; font-weight: 500; }
.mk.s { font-size: 9pt; }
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
