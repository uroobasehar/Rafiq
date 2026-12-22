import { useMemo } from 'react';
import { formatHijri, gregorianKeyToHijri } from '@/core/hijri';
import { computePrayerDay, getNextPrayer, type PrayerDay } from '@/core/prayer';
import { addDays, formatGregorian, formatTime, toDateKey } from '@/core/time';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useLocation, useNow } from './common';

/** View model for anything that shows prayer times. Recomputes once per second for countdowns. */
export function usePrayerTimes(tickMs = 1000) {
  const now = useNow(tickMs);
  const { location, isSet } = useLocation();
  const prayer = useSettings((s) => s.prayer);
  const hijriAdj = useSettings((s) => s.hijriAdjustment);
  const time24h = useSettings((s) => s.time24h);
  const { lang } = useT();
  const locale = intlLocale(lang);
  const todayKey = toDateKey(now, location.timeZone);

  const { today, tomorrow } = useMemo(() => {
    const t = computePrayerDay(todayKey, location, prayer);
    const tm = computePrayerDay(addDays(todayKey, 1), location, prayer);
    return { today: t, tomorrow: tm };
  }, [todayKey, location, prayer]);

  const next = getNextPrayer(now, location.timeZone, location, prayer, true);
  const nextPrayerOnly = getNextPrayer(now, location.timeZone, location, prayer, false);
  const hijri = gregorianKeyToHijri(todayKey, hijriAdj);

  const fmt = (d: Date) => formatTime(d, { timeZone: location.timeZone, locale, hour12: !time24h });
  return {
    now,
    location,
    isLocationSet: isSet,
    todayKey,
    today,
    tomorrow,
    next,
    nextPrayer: nextPrayerOnly,
    remainingMs: next.time.getTime() - now.getTime(),
    hijri,
    hijriText: formatHijri(hijri, lang),
    gregorianText: formatGregorian(now, { timeZone: location.timeZone, locale, style: 'long' }),
    formatTime: fmt,
    dayFor: (key: string): PrayerDay => computePrayerDay(key, location, prayer),
  };
}
