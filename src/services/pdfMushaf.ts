/**
 * PDF Mushaf files: import from the phone, download from a link, render pages (cached as JPEGs) and delete.
 * Rendering uses the app's own native module (modules/rafiq-pdf); it is unavailable on the web.
 */
import { Asset } from 'expo-asset';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import RafiqPdf from '../../modules/rafiq-pdf';
import { guessLayout, guessOffset } from '@/core/pdfMushaf';
import { useSettings, type PdfMushaf } from '@/stores/settingsStore';

export class PdfMushafError extends Error {
  constructor(
    public code: 'unsupported' | 'notPdf' | 'download' | 'cancelled',
    message?: string,
  ) {
    super(message ?? code);
  }
}

export const pdfSupported = () => RafiqPdf != null;

function storeDir() {
  const d = new Directory(Paths.document, 'mushaf-pdf');
  d.create({ intermediates: true, idempotent: true });
  return d;
}

function cacheDir(id: string) {
  const d = new Directory(Paths.cache, 'mushaf-pdf', id);
  d.create({ intermediates: true, idempotent: true });
  return d;
}

const newId = () => `pdf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

async function register(id: string, file: File, name: string, source: PdfMushaf['source'], url?: string, fixed?: { layout: 15 | 16; offset: number }): Promise<PdfMushaf> {
  if (!RafiqPdf) throw new PdfMushafError('unsupported');
  let info;
  try {
    info = await RafiqPdf.getInfo(file.uri);
  } catch {
    try {
      file.delete();
    } catch {
      // already gone
    }
    throw new PdfMushafError('notPdf');
  }
  const layout = fixed?.layout ?? guessLayout(info.pageCount);
  const m: PdfMushaf = {
    id,
    name: name.trim() || 'Mushaf',
    file: file.uri,
    pageCount: info.pageCount,
    pageRatio: info.width > 0 ? info.height / info.width : 1.5,
    offset: fixed?.offset ?? guessOffset(info.pageCount, layout),
    layout,
    sizeBytes: file.size ?? 0,
    addedAt: Date.now(),
    source,
    url,
    lastIndex: 0,
  };
  useSettings.getState().update('pdfMushafs', (list) => [...list.filter((x) => x.id !== id), m]);
  return m;
}

/** Id of Rafeeq's own 16-line PDF Mushaf (assets/mushaf/rafiq-16-line.pdf, built by scripts/build-pdf-mushaf.mjs). */
export const BUILTIN_PDF_ID = 'builtin-16';
export const BUILTIN_PDF_NAME = 'Rafeeq Mushaf · 16';
/** Bumped whenever assets/mushaf/rafiq-16-line.pdf is rebuilt with a new design (2 = Indo-Pak border, v1.4; 3 = surah cards with the Bismillah inside, v1.5). */
export const BUILTIN_PDF_VERSION = 4;

let builtinPending: Promise<PdfMushaf> | null = null;

/**
 * Rafeeq's own PDF Mushaf, shipped inside the app: the 16-line Taj Company page and line breaks set from the verified
 * text. Copied out of the app bundle into the app's files on first use, then registered like any other PDF.
 */
export function ensureBuiltinPdf(): Promise<PdfMushaf> {
  const existing = useSettings.getState().pdfMushafs.find((x) => x.id === BUILTIN_PDF_ID);
  if (existing && existing.version === BUILTIN_PDF_VERSION) {
    try {
      if (new File(existing.file).exists) return Promise.resolve(existing);
    } catch {
      // fall through and copy it again
    }
  }
  if (!RafiqPdf) return Promise.reject(new PdfMushafError('unsupported'));
  builtinPending ??= (async () => {
    const asset = Asset.fromModule(require('../../assets/mushaf/rafiq-16-line.pdf'));
    await asset.downloadAsync();
    if (!asset.localUri) throw new PdfMushafError('notPdf');
    const target = new File(storeDir(), `${BUILTIN_PDF_ID}.pdf`);
    if (target.exists) target.delete();
    // Pages rendered from an older copy would show the old design.
    try {
      new Directory(Paths.cache, 'mushaf-pdf', BUILTIN_PDF_ID).delete();
    } catch {
      // nothing cached yet
    }
    await new File(asset.localUri).copy(target);
    const m = await register(BUILTIN_PDF_ID, target, BUILTIN_PDF_NAME, 'builtin', undefined, { layout: 16, offset: 0 });
    const lastIndex = existing?.lastIndex;
    const v = { ...m, version: BUILTIN_PDF_VERSION, ...(lastIndex != null ? { lastIndex } : {}) };
    useSettings.getState().update('pdfMushafs', (list) => list.map((x) => (x.id === BUILTIN_PDF_ID ? v : x)));
    return v;
  })().finally(() => {
    builtinPending = null;
  });
  return builtinPending;
}

/** Lets the user pick a PDF on the phone; it is copied into the app so it stays available. */
export async function importPdf(): Promise<PdfMushaf | null> {
  if (!RafiqPdf) throw new PdfMushafError('unsupported');
  const res = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const asset = res.assets[0];
  const id = newId();
  const target = new File(storeDir(), `${id}.pdf`);
  await new File(asset.uri).move(target);
  return register(id, target, asset.name.replace(/\.pdf$/i, ''), 'import');
}

/** Downloads a PDF from a link the user gives; progress is 0–1, or -1 when the server doesn't say the size. */
export async function downloadPdf(url: string, name: string, onProgress?: (p: number) => void, signal?: AbortSignal): Promise<PdfMushaf> {
  if (!RafiqPdf) throw new PdfMushafError('unsupported');
  if (!/^https:\/\//i.test(url.trim())) throw new PdfMushafError('download', 'https only');
  const id = newId();
  const target = new File(storeDir(), `${id}.pdf`);
  try {
    await File.downloadFileAsync(url.trim(), target, {
      idempotent: true,
      signal,
      onProgress: ({ bytesWritten, totalBytes }) => onProgress?.(totalBytes > 0 ? bytesWritten / totalBytes : -1),
    });
  } catch (e) {
    try {
      if (target.exists) target.delete();
    } catch {
      // nothing to clean up
    }
    throw new PdfMushafError(signal?.aborted ? 'cancelled' : 'download', String(e));
  }
  return register(id, target, name, 'download', url.trim());
}

/** A rendered page image (cached per width); `width` is in pixels. */
export async function renderPdfPage(m: Pick<PdfMushaf, 'id' | 'file'>, index: number, width: number): Promise<string> {
  if (!RafiqPdf) throw new PdfMushafError('unsupported');
  const w = Math.max(64, Math.min(2400, Math.round(width / 80) * 80));
  const out = new File(cacheDir(m.id), `${index}_${w}.jpg`);
  if (out.exists && out.size > 0) return out.uri;
  const r = await RafiqPdf.renderPage(m.file, index, w, out.uri);
  return r.uri;
}

export function updatePdf(id: string, patch: Partial<PdfMushaf>) {
  useSettings.getState().update('pdfMushafs', (list) => list.map((x) => (x.id === id ? { ...x, ...patch } : x)));
}

export async function deletePdf(id: string) {
  const s = useSettings.getState();
  const m = s.pdfMushafs.find((x) => x.id === id);
  await RafiqPdf?.close().catch(() => undefined);
  if (m) {
    try {
      const f = new File(m.file);
      if (f.exists) f.delete();
    } catch {
      // the file was removed outside the app
    }
  }
  clearPdfCache(id);
  s.set({ pdfMushafs: s.pdfMushafs.filter((x) => x.id !== id), mushafSource: s.mushafSource === id ? 'text' : s.mushafSource, lastPdfSource: s.lastPdfSource === id ? null : s.lastPdfSource });
}

export function clearPdfCache(id: string) {
  try {
    const d = new Directory(Paths.cache, 'mushaf-pdf', id);
    if (d.exists) d.delete();
  } catch {
    // cache already cleared by the system
  }
}

/** The PDF chosen as the Mushaf, if any (and if it can be shown on this device). */
export function activePdf(source: string, list: PdfMushaf[]): PdfMushaf | null {
  if (source === 'text' || !pdfSupported()) return null;
  return list.find((x) => x.id === source) ?? null;
}

/**
 * Links that the app offers for one-tap download, set at build time with EXPO_PUBLIC_PDF_MUSHAF_SOURCES as JSON
 * (`[{"name":"…","url":"https://…","layout":16}]`). Empty by default: only add files you have the right to distribute.
 */
export function configuredSources(): { name: string; url: string; layout?: 15 | 16 }[] {
  try {
    const raw = process.env.EXPO_PUBLIC_PDF_MUSHAF_SOURCES;
    if (!raw) return [];
    const list = JSON.parse(raw) as { name?: unknown; url?: unknown; layout?: unknown }[];
    return list
      .filter((x) => typeof x.name === 'string' && typeof x.url === 'string' && /^https:\/\//.test(x.url))
      .map((x) => ({ name: x.name as string, url: x.url as string, layout: x.layout === 15 || x.layout === 16 ? x.layout : undefined }));
  } catch {
    return [];
  }
}
