import { requireOptionalNativeModule } from 'expo';

export interface PdfInfo {
  pageCount: number;
  /** Size of the first page in PDF points. */
  width: number;
  height: number;
}

export interface RenderedPage {
  uri: string;
  width: number;
  height: number;
}

interface RafiqPdfNative {
  /** Opens the PDF (a file:// URI or path) and reports its page count and first-page size. Rejects if it isn't a readable PDF. */
  getInfo(uri: string): Promise<PdfInfo>;
  /** Draws page `index` (0-based) at `width` pixels wide on white and saves it as a JPEG at `outPath`. */
  renderPage(uri: string, index: number, width: number, outPath: string): Promise<RenderedPage>;
  /** Releases the open document. */
  close(): Promise<void>;
}

/** The native PDF renderer, or null where it isn't compiled in (web, tests, Expo Go). */
export default requireOptionalNativeModule<RafiqPdfNative>('RafiqPdf');
