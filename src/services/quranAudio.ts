import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { ayahAudioUrls, ayahFileName, getReciter, RECITERS } from '@/config/reciters';
import { toDateKey } from '@/core/time';
import { addListeningSeconds, getAyahsBySurah, getSurah, getSurahs as getSurahsLite, type Ayah } from '@/data/repositories/quranRepository';
import { useSettings } from '@/stores/settingsStore';

/**
 * Verse-by-verse Quran playback with highlighting, per-verse repeat, range looping,
 * lock-screen controls, background playback and offline downloads.
 */

export interface AudioState {
  surah: number | null;
  surahName: string;
  ayahs: Ayah[];
  index: number;
  playing: boolean;
  loading: boolean;
  error: string | null;
  repeatEach: number; // times each ayah plays
  repeatPass: number; // current repetition of the current ayah (1-based)
  rangeEnd: number | null; // stop (or loop) after this ayah number
  loopRange: boolean;
  speed: number;
  downloading: { surah: number; done: number; total: number } | null;
}

export const useAudio = create<AudioState>(() => ({
  surah: null,
  surahName: '',
  ayahs: [],
  index: 0,
  playing: false,
  loading: false,
  error: null,
  repeatEach: 1,
  repeatPass: 1,
  rangeEnd: null,
  loopRange: false,
  speed: 1,
  downloading: null,
}));

let player: AudioPlayer | null = null;
let candidates: string[] = [];
let candidateIdx = 0;
let rangeStart = 0;
let listenedSince = 0;
let modeSet = false;

function audioDir(reciterId: string) {
  return new Directory(Paths.document, 'quran-audio', reciterId);
}

function localFile(reciterId: string, surah: number, ayah: number): File {
  return new File(audioDir(reciterId), ayahFileName(surah, ayah));
}

export function isSurahDownloaded(reciterId: string, surah: number, ayahCount: number): boolean {
  if (Platform.OS === 'web') return false;
  try {
    const marker = new File(audioDir(reciterId), `surah-${surah}.done`);
    if (marker.exists) return true;
    return ayahCount > 0 && localFile(reciterId, surah, ayahCount).exists && localFile(reciterId, surah, 1).exists;
  } catch {
    return false;
  }
}

async function ensureMode() {
  if (modeSet) return;
  await setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' }).catch(() => undefined);
  modeSet = true;
}

function getPlayer(): AudioPlayer {
  if (!player) {
    player = createAudioPlayer(null, { updateInterval: 250 });
    player.addListener('playbackStatusUpdate', onStatus);
  }
  return player;
}

function sourcesFor(a: Ayah): string[] {
  const reciter = getReciter(useSettings.getState().reciter);
  const urls = ayahAudioUrls(reciter, a.surah, a.ayah, a.id);
  if (Platform.OS !== 'web') {
    try {
      const f = localFile(reciter.id, a.surah, a.ayah);
      if (f.exists) return [f.uri, ...urls];
    } catch {
      // fall back to streaming
    }
  }
  return urls;
}

function loadCurrent(autoplay = true) {
  const s = useAudio.getState();
  const a = s.ayahs[s.index];
  if (!a) return;
  candidates = sourcesFor(a);
  candidateIdx = 0;
  const p = getPlayer();
  useAudio.setState({ loading: true, error: null });
  p.replace({ uri: candidates[0] });
  p.setPlaybackRate(s.speed);
  if (autoplay) p.play();
  updateLockScreen();
}

function updateLockScreen() {
  const s = useAudio.getState();
  const a = s.ayahs[s.index];
  if (!player || !a) return;
  const reciter = getReciter(useSettings.getState().reciter);
  try {
    player.setActiveForLockScreen(true, { title: `${s.surahName} · ${a.surah}:${a.ayah}`, artist: reciter.name, albumTitle: 'Rafeeq — Quran' });
  } catch {
    // lock-screen controls are optional
  }
}

function onStatus(status: AudioStatus) {
  const s = useAudio.getState();
  if (status.error) {
    candidateIdx++;
    if (candidateIdx < candidates.length && player) {
      player.replace({ uri: candidates[candidateIdx] });
      player.play();
      return;
    }
    useAudio.setState({ playing: false, loading: false, error: status.error });
    return;
  }
  if (status.isLoaded && s.loading && (status.playing || status.currentTime > 0)) useAudio.setState({ loading: false });
  if (status.playing !== s.playing && !status.didJustFinish) useAudio.setState({ playing: status.playing });
  if (status.didJustFinish) {
    const elapsed = (Date.now() - listenedSince) / 1000;
    listenedSince = Date.now();
    const tz = useSettings.getState().location?.timeZone;
    void addListeningSeconds(toDateKey(new Date(), tz), Math.min(elapsed, 600), 1).catch(() => undefined);
    advance();
  }
}

function advance() {
  const s = useAudio.getState();
  if (s.repeatPass < s.repeatEach) {
    useAudio.setState({ repeatPass: s.repeatPass + 1 });
    void player?.seekTo(0).then(() => player?.play());
    return;
  }
  const current = s.ayahs[s.index];
  const atRangeEnd = s.rangeEnd !== null && current && current.ayah >= s.rangeEnd;
  if (atRangeEnd && s.loopRange) {
    useAudio.setState({ index: rangeStart, repeatPass: 1 });
    loadCurrent();
    return;
  }
  if (atRangeEnd || s.index >= s.ayahs.length - 1) {
    useAudio.setState({ playing: false, repeatPass: 1 });
    try {
      player?.pause();
    } catch {
      // ignore
    }
    return;
  }
  useAudio.setState({ index: s.index + 1, repeatPass: 1 });
  loadCurrent();
}

export async function playSurah(surah: number, fromAyah = 1, opts: { rangeEnd?: number | null; loop?: boolean } = {}) {
  await ensureMode();
  const s = useAudio.getState();
  let ayahs = s.ayahs;
  let surahName = s.surahName;
  if (s.surah !== surah || !ayahs.length) {
    ayahs = await getAyahsBySurah(surah);
    surahName = (await getSurah(surah))?.nameTranslit ?? `Surah ${surah}`;
  }
  const index = Math.max(0, ayahs.findIndex((a) => a.ayah === fromAyah));
  rangeStart = index;
  listenedSince = Date.now();
  useAudio.setState({
    surah,
    surahName,
    ayahs,
    index,
    repeatPass: 1,
    repeatEach: Math.max(1, useSettings.getState().audioRepeatAyah),
    rangeEnd: opts.rangeEnd ?? null,
    loopRange: !!opts.loop,
    playing: true,
  });
  loadCurrent();
}

export function togglePlay() {
  const s = useAudio.getState();
  if (!player || s.surah === null) return;
  if (s.playing) {
    player.pause();
    useAudio.setState({ playing: false });
  } else {
    listenedSince = Date.now();
    player.play();
    useAudio.setState({ playing: true });
  }
}

export function skip(delta: number) {
  const s = useAudio.getState();
  const next = Math.min(s.ayahs.length - 1, Math.max(0, s.index + delta));
  if (next === s.index) return;
  useAudio.setState({ index: next, repeatPass: 1 });
  loadCurrent(true);
}

export function stopAudio() {
  try {
    player?.pause();
    player?.clearLockScreenControls();
  } catch {
    // ignore
  }
  useAudio.setState({ playing: false, surah: null, ayahs: [], index: 0, loading: false, rangeEnd: null, loopRange: false });
}

export function setRepeatEach(n: number) {
  useAudio.setState({ repeatEach: Math.max(1, Math.min(10, n)), repeatPass: 1 });
  useSettings.getState().set({ audioRepeatAyah: Math.max(1, Math.min(10, n)) });
}

export function setSpeed(speed: number) {
  useAudio.setState({ speed });
  try {
    player?.setPlaybackRate(speed);
  } catch {
    // ignore
  }
}

export function setRange(end: number | null, loop: boolean) {
  const s = useAudio.getState();
  rangeStart = s.index;
  useAudio.setState({ rangeEnd: end, loopRange: loop });
}

let cancelDownload = false;

async function fetchVerse(reciter: ReturnType<typeof getReciter>, a: Ayah) {
  const target = localFile(reciter.id, a.surah, a.ayah);
  if (target.exists && (target.size ?? 0) > 0) return;
  for (const url of ayahAudioUrls(reciter, a.surah, a.ayah, a.id)) {
    try {
      await File.downloadFileAsync(url, target, { idempotent: true });
      return;
    } catch {
      // try the next mirror
    }
  }
  throw new Error('download failed');
}

/**
 * Downloads every verse of a surah for offline playback (three at a time). Resumable: files already present are
 * skipped, and a marker file records a complete surah.
 */
export async function downloadSurah(surah: number, reciterId = useSettings.getState().reciter): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const reciter = getReciter(reciterId);
  const ayahs = await getAyahsBySurah(surah);
  const dir = audioDir(reciter.id);
  dir.create({ intermediates: true, idempotent: true });
  let done = 0;
  useAudio.setState({ downloading: { surah, done, total: ayahs.length } });
  try {
    let next = 0;
    const worker = async () => {
      while (next < ayahs.length) {
        if (cancelDownload) throw new Error('cancelled');
        const a = ayahs[next++];
        await fetchVerse(reciter, a);
        done++;
        useAudio.setState({ downloading: { surah, done, total: ayahs.length } });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    new File(dir, `surah-${surah}.done`).write('ok');
    return true;
  } finally {
    useAudio.setState({ downloading: null });
  }
}

/** Surahs waiting to download, and the reciter they are for. */
export const useDownloadQueue = create<{ reciter: string | null; queue: number[]; failed: number[]; finished: number }>(() => ({ reciter: null, queue: [], failed: [], finished: 0 }));
let queueRunning = false;

async function runQueue() {
  if (queueRunning) return;
  queueRunning = true;
  cancelDownload = false;
  try {
    for (;;) {
      const { queue, reciter } = useDownloadQueue.getState();
      if (!queue.length || !reciter || cancelDownload) break;
      const surah = queue[0];
      try {
        await downloadSurah(surah, reciter);
        useDownloadQueue.setState((st) => ({ finished: st.finished + 1 }));
      } catch {
        if (cancelDownload) break;
        useDownloadQueue.setState((st) => ({ failed: [...st.failed.filter((x) => x !== surah), surah] }));
      }
      useDownloadQueue.setState((st) => ({ queue: st.queue.filter((x) => x !== surah) }));
    }
  } finally {
    queueRunning = false;
    if (cancelDownload) useDownloadQueue.setState({ queue: [] });
  }
}

/** Adds surahs to the download queue for a reciter (switching reciter restarts the queue). */
export async function queueDownloads(surahs: number[], reciterId = useSettings.getState().reciter) {
  if (Platform.OS === 'web') return;
  const ayahCounts = new Map((await getSurahsLite()).map((x) => [x.id, x.ayahCount]));
  const st = useDownloadQueue.getState();
  const fresh = surahs.filter((n) => !isSurahDownloaded(reciterId, n, ayahCounts.get(n) ?? 0));
  if (st.reciter !== reciterId && st.queue.length) {
    cancelSurahDownload();
    while (queueRunning) await new Promise((r) => setTimeout(r, 100));
  }
  const base = useDownloadQueue.getState().reciter === reciterId ? useDownloadQueue.getState().queue : [];
  useDownloadQueue.setState({ reciter: reciterId, queue: [...base, ...fresh.filter((n) => !base.includes(n))], failed: [] });
  void runQueue();
}

export function cancelSurahDownload() {
  cancelDownload = true;
  useDownloadQueue.setState({ queue: [] });
}

export function deleteSurahAudio(surah: number, reciterId = useSettings.getState().reciter) {
  const dir = audioDir(getReciter(reciterId).id);
  if (!dir.exists) return;
  const prefix = String(surah).padStart(3, '0');
  for (const item of dir.list()) {
    if (item instanceof File && ((item.name.startsWith(prefix) && item.name.length === 10) || item.name === `surah-${surah}.done`)) item.delete();
  }
}

/** Surahs fully downloaded for a reciter. */
export function downloadedSurahs(reciterId: string): Set<number> {
  const out = new Set<number>();
  if (Platform.OS === 'web') return out;
  try {
    const dir = audioDir(reciterId);
    if (!dir.exists) return out;
    for (const item of dir.list()) {
      const m = item instanceof File ? /^surah-(\d+)\.done$/.exec(item.name) : null;
      if (m) out.add(Number(m[1]));
    }
  } catch {
    // nothing downloaded
  }
  return out;
}

/** Space used by one reciter's downloads, in MB. */
export function reciterSizeMb(reciterId: string): number {
  if (Platform.OS === 'web') return 0;
  let bytes = 0;
  try {
    const dir = audioDir(reciterId);
    if (dir.exists) for (const item of dir.list()) if (item instanceof File) bytes += item.size ?? 0;
  } catch {
    // unreadable
  }
  return Math.round((bytes / 1024 / 1024) * 10) / 10;
}

export function deleteReciterAudio(reciterId: string) {
  try {
    const dir = audioDir(reciterId);
    if (dir.exists) dir.delete();
  } catch {
    // already gone
  }
}

export function downloadedSizeMb(): number {
  if (Platform.OS === 'web') return 0;
  let bytes = 0;
  for (const r of RECITERS) {
    const dir = audioDir(r.id);
    if (!dir.exists) continue;
    for (const item of dir.list()) if (item instanceof File) bytes += item.size ?? 0;
  }
  return Math.round((bytes / 1024 / 1024) * 10) / 10;
}

export function clearAllAudio() {
  const root = new Directory(Paths.document, 'quran-audio');
  if (root.exists) root.delete();
}
