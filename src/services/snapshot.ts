import { ayahOfTheDay, DAILY_AYAHS } from '@/core/dailyContent';
import { toDateKey } from '@/core/time';
import { getDayProgress } from '@/data/repositories/plannerRepository';
import { getDayLog, isPrayed } from '@/data/repositories/prayerRepository';
import { getAyah, getSurah, getSurahs } from '@/data/repositories/quranRepository';
import { getPalette } from '@/theme/schemes';
import i18n from '@/i18n';
import { adaptQuranText } from '@/theme/fonts';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { updateAllWidgets } from '@/widgets/updateWidgets';
import { readWidgetSnapshot, writeWidgetSnapshot, type SnapshotAyah } from '@/widgets/widgetData';
import type { LockAyah } from '@/core/lockCard';

const LOCK_POOL = 'lock-v1';

/** The verses of the hourly pool for the lock-screen Ayah card, with both translations; undefined if any is missing. */
export async function buildLockPool(): Promise<LockAyah[] | undefined> {
  const surahs = await getSurahs();
  const rows = await Promise.all(DAILY_AYAHS.map(([sn, an]) => getAyah(sn, an)));
  const pool = rows.flatMap((r) =>
    r ? [{ s: r.surah, a: r.ayah, ar: adaptQuranText(r.text, 'hafs'), en: r.en, ur: r.ur, n: surahs[r.surah - 1]?.nameTranslit ?? '', na: surahs[r.surah - 1]?.nameAr ?? '' }] : [],
  );
  return pool.length === DAILY_AYAHS.length ? pool : undefined;
}

/** Writes the small data snapshot used by home-screen widgets, then refreshes them. */
export async function refreshWidgetSnapshot() {
  const s = useSettings.getState();
  const tz = s.location?.timeZone;
  const today = toDateKey(new Date(), tz);
  const [surah, ayah] = ayahOfTheDay(today);
  const [a, meta, goals, log] = await Promise.all([getAyah(surah, ayah), getSurah(surah), getDayProgress(today), getDayLog(today)]);
  const tr = effectiveTranslation(s.translation, s.language);
  const trOf = (x: { en: string; ur: string }) => (tr === 'none' ? '' : tr === 'ur' ? x.ur : x.en);
  // The hourly pool only changes with the language/translation setting; rebuild it when that changes.
  const prev = readWidgetSnapshot();
  const poolKey = `${s.language}-${tr}`;
  let hourly: SnapshotAyah[] | undefined = prev?.hourly && prev.labels?.pool === poolKey ? prev.hourly : undefined;
  if (!hourly) {
    const surahs = await getSurahs();
    const rows = await Promise.all(DAILY_AYAHS.map(([sn, an]) => getAyah(sn, an)));
    hourly = rows.flatMap((r) =>
      r
        ? [{ surah: r.surah, ayah: r.ayah, ar: adaptQuranText(r.text, 'amiri'), tr: trOf(r), surahName: s.language === 'en' ? surahs[r.surah - 1]?.nameTranslit ?? '' : surahs[r.surah - 1]?.nameAr ?? '' }]
        : [],
    );
    if (hourly.length !== DAILY_AYAHS.length) hourly = undefined;
  }
  // The lock-screen card's pool holds both translations, so switching its language needs no rebuild.
  const lock = prev?.lock && prev.labels?.lockPool === LOCK_POOL ? prev.lock : await buildLockPool();
  const lightP = getPalette(s.colorScheme, false);
  const darkP = getPalette(s.colorScheme, true);
  writeWidgetSnapshot({
    hourly,
    lock,
    colors: { light: [lightP.heroStart, lightP.heroEnd], dark: [darkP.heroStart, darkP.heroEnd] },
    date: today,
    ayah: a
      ? {
          surah,
          ayah,
          ar: adaptQuranText(a.text, 'amiri'),
          tr: trOf(a),
          surahName: s.language === 'en' ? (meta?.nameTranslit ?? '') : (meta?.nameAr ?? ''),
        }
      : undefined,
    goals: goals
      .filter((g) => g.scheduled && g.goal.period === 'daily' && g.target > 0)
      .map((g) => ({
        title: g.goal.builtin ? i18n.t(`goals.builtin.${g.goal.builtin}` as 'goals.builtin.quran', { defaultValue: g.goal.title }) : g.goal.title,
        value: g.value,
        target: g.target,
        done: g.done,
      })),
    prayersDone: Object.values(log).filter(isPrayed).length,
    labels: { pool: poolKey, ...(lock ? { lockPool: LOCK_POOL } : null) },
  });
  await updateAllWidgets();
}
