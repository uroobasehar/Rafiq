/** The built-in PDF Mushaf: 548 pages, one per page of the 16-line layout, so page n of the PDF is Mushaf page n. */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { LAYOUT_PAGES } from '@/core/mushafLayout';
import { pageForPdfIndex, pdfIndexForPage } from '@/core/pdfMushaf';

const file = path.join(__dirname, '..', 'assets', 'mushaf', 'rafiq-16-line.pdf');

it('is a PDF with exactly one page per Mushaf page', () => {
  const bytes = readFileSync(file);
  expect(bytes.subarray(0, 5).toString('latin1')).toBe('%PDF-');
  const pages = bytes.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? [];
  expect(pages).toHaveLength(LAYOUT_PAGES[16]);
  // Small enough to ship inside the app.
  expect(bytes.length).toBeLessThan(12 * 1024 * 1024);
});

it('maps pages one to one (no cover page)', () => {
  const m = { pageCount: 548, offset: 0, layout: 16 as const };
  expect(pdfIndexForPage(1, m)).toBe(0);
  expect(pdfIndexForPage(548, m)).toBe(547);
  expect(pageForPdfIndex(221, m)).toBe(222);
});
