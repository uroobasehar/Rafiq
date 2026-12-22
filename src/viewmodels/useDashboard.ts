import { ayahOfTheDay, dailyIndex, reminderOfTheDay } from '@/core/dailyContent';
import { ramadanInfo, upcomingEvents } from '@/core/hijri';
import { weekdayOfKey } from '@/core/time';
import { HADITH } from '@/data/content';
import { getDayProgress } from '@/data/repositories/plannerRepository';
import { getDayLog } from '@/data/repositories/prayerRepository';
import { getAyah, getSurah } from '@/data/repositories/quranRepository';
import { getStreaks } from '@/data/repositories/statsRepository';
import { useSettings } from '@/stores/settingsStore';
import { useAsync } from './common';
import { usePrayerTimes } from './usePrayerTimes';

export function useDashboard() {
  const pt = usePrayerTimes(1000);
  const today = pt.todayKey;
  const hijriAdj = useSettings((s) => s.hijriAdjustment);

  const ayah = useAsync(async () => {
    const [s, a] = ayahOfTheDay(today);
    const [row, surah] = await Promise.all([getAyah(s, a), getSurah(s)]);
    return row && surah ? { ayah: row, surah } : null;
  }, [today]);
  const log = useAsync(() => getDayLog(today), [today]);
  const progress = useAsync(() => getDayProgress(today), [today]);
  const streaks = useAsync(() => getStreaks(today), [today]);

  const scheduled = (progress.data ?? []).filter((p) => p.scheduled);
  const done = scheduled.filter((p) => p.done).length;

  return {
    ...pt,
    dailyAyah: ayah.data ?? null,
    dailyHadith: HADITH[dailyIndex(today, HADITH.length, 3)],
    log: log.data ?? {},
    goals: scheduled,
    goalsDone: done,
    goalsProgress: scheduled.length ? done / scheduled.length : 0,
    streaks: streaks.data,
    ramadan: ramadanInfo(today, hijriAdj),
    events: upcomingEvents(today, hijriAdj, 3),
    reminder: reminderOfTheDay(today, weekdayOfKey(today)),
    isMorning: pt.now >= pt.today.fajr && pt.now < pt.today.dhuhr,
    isEvening: pt.now >= pt.today.asr && pt.now < pt.today.isha,
  };
}
