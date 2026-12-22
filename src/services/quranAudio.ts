import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioStatus } from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { ayahAudioUrls, ayahFileName, getReciter, RECITERS } from '@/config/reciters';
import { toDateKey } from '@/core/time';
import { addListeningSeconds, getAyahsBySurah, getSurah, type Ayah } from '@/data/repositories/quranRepository';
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
    player.setActiveForLockScreen(true, { title: `${s.surahName} · ${a.surah}:${a.ayah}`, artist: reciter.name, albumTitle: 'Rafiq — Quran' });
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

/** Downloads every verse of a surah for offline playback. Resumable; already-present files are skipped. */
export async function downloadSurah(surah: number): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const reciter = getReciter(useSettings.getState().reciter);
  const ayahs = await getAyahsBySurah(surah);
  const dir = audioDir(reciter.id);
  dir.create({ intermediates: true, idempotent: true });
  cancelDownload = false;
  useAudio.setState({ downloading: { surah, done: 0, total: ayahs.length } });
  try {
    for (let i = 0; i < ayahs.length; i++) {
      if (cancelDownload) throw new Error('cancelled');
      const a = ayahs[i];
      const target = localFile(reciter.id, a.surah, a.ayah);
      if (!target.exists) {
        let ok = false;
        for (const url of ayahAudioUrls(reciter, a.surah, a.ayah, a.id)) {
          try {
            await File.downloadFileAsync(url, target, { idempotent: true });
            ok = true;
            break;
          } catch {
            // try next mirror
          }
        }
        if (!ok) throw new Error('download failed');
      }
      useAudio.setState({ downloading: { surah, done: i + 1, total: ayahs.length } });
    }
    new File(dir, `surah-${surah}.done`).write('ok');
    return true;
  } finally {
    useAudio.setState({ downloading: null });
  }
}

export function cancelSurahDownload() {
  cancelDownload = true;
}

export function deleteSurahAudio(surah: number) {
  const reciter = getReciter(useSettings.getState().reciter);
  const dir = audioDir(reciter.id);
  if (!dir.exists) return;
  const prefix = String(surah).padStart(3, '0');
  for (const item of dir.list()) {
    if (item instanceof File && (item.name.startsWith(prefix) || item.name === `surah-${surah}.done`)) item.delete();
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
