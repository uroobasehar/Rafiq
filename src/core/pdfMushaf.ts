/**
 * Page arithmetic for a scanned Mushaf PDF. The PDF usually has a few cover or introduction pages before the first
 * Quran page, so a PDF page index (0-based) and a printed Mushaf page number (1-based) differ by an offset that the
 * reader sets once. When the scan follows one of the app's layouts (15-line Madani, 604 pages; 16-line Indo-Pak,
 * 548 pages), surah and juz navigation, khatm plans and reading progress work with it too.
 */
import { LAYOUT_PAGES, type LayoutId } from './mushafLayout';

export interface PdfMapping {
  pageCount: number;
  /** PDF page index (0-based) that shows Mushaf page 1. */
  offset: number;
  /** Which printed layout the scan follows, or null if neither. */
  layout: LayoutId | null;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Best guess of the layout from the page count: a scan has the Quran pages plus a few extra pages. */
export function guessLayout(pageCount: number): LayoutId | null {
  if (pageCount >= LAYOUT_PAGES[15] && pageCount <= LAYOUT_PAGES[15] + 40) return 15;
  if (pageCount >= LAYOUT_PAGES[16] && pageCount <= LAYOUT_PAGES[16] + 40) return 16;
  return null;
}

/** Likely offset for a guessed layout: extra pages are usually at the front (a cover and an introduction). */
export function guessOffset(pageCount: number, layout: LayoutId | null): number {
  if (!layout) return 0;
  const extra = pageCount - LAYOUT_PAGES[layout];
  return clamp(Math.min(extra, 4), 0, Math.max(0, pageCount - 1));
}

/** PDF page index for a Mushaf page number. */
export function pdfIndexForPage(page: number, m: PdfMapping): number {
  return clamp(m.offset + page - 1, 0, m.pageCount - 1);
}

/** Mushaf page number shown on a PDF page, or null for pages outside the Quran (cover, introduction, du'a). */
export function pageForPdfIndex(index: number, m: PdfMapping): number | null {
  const page = index - m.offset + 1;
  const last = m.layout ? LAYOUT_PAGES[m.layout] : m.pageCount - m.offset;
  return page >= 1 && page <= last ? page : null;
}

/** Whether the mapping covers the whole printed Mushaf (offset leaves room for every page). */
export function mappingFits(m: PdfMapping): boolean {
  return m.layout == null || m.offset + LAYOUT_PAGES[m.layout] <= m.pageCount;
}
