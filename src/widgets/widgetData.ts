import Storage from 'expo-sqlite/kv-store';
import { ayahOfTheDay, hourlyAyahIndex, localHourNumber } from '@/core/dailyContent';
import { formatHijri, gregorianKeyToHijri } from '@/core/hijri';
import { computePrayerDay, DEFAULT_PRAYER_SETTINGS, getNextPrayer, PRAYERS, type PrayerName } from '@/core/prayer';
import { formatCountdown, formatGregorian, formatTime, toDateKey } from '@/core/time';
import { resolveLockLang, type LockAyah, type LockLang } from '@/core/lockCard';
import { readSettingsSync, type SettingsState } from '@/stores/settingsStore';

/**
 * Data shared with the Android home-screen widgets. Prayer times are recomputed from settings every
 * time a widget renders (pure JS, no database), while the ayah text and goal progress come from a small
 * snapshot the app writes whenever they change.
 */

const SNAPSHOT_KEY = 'widget-snapshot';

export interface SnapshotAyah {
  surah: number;
  ayah: number;
  ar: string;
  tr: string;
  surahName: string;
}

export interface WidgetSnapshot {
  date: string;
  ayah?: SnapshotAyah;
  /** Verses for the Hourly Ayah widget, in DAILY_AYAHS order; the widget picks one by the current hour. */
  hourly?: SnapshotAyah[];
  /** Verses for the lock-screen Ayah card, with both translations (the card picks one that fits it whole). */
  lock?: LockAyah[];
  /** Hero gradient of the chosen colour scheme. */
  colors?: { light: [string, string]; dark: [string, string] };
  goals?: { title: string; value: number; target: number; done: boolean }[];
  prayersDone?: number;
  labels: Record<string, string>;
}

export function writeWidgetSnapshot(s: WidgetSnapshot) {
  try {
    Storage.setItemSync(SNAPSHOT_KEY, JSON.stringify(s));
  } catch {
    // widgets fall back to their own defaults
  }
}

export function readWidgetSnapshot(): WidgetSnapshot | null {
  try {
    const raw = Storage.getItemSync(SNAPSHOT_KEY);
    return raw ? (JSON.parse(raw) as WidgetSnapshot) : null;
  } catch {
    return null;
  }
}

const L = {
  en: { fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', jumuah: "Jumu'ah", asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha', next: 'Next', in: 'in', setup: 'Open Rafeeq to set your location', h: 'h', m: 'm', s: 's', goals: 'Today', prayers: 'Prayers', hourly: 'Ayah of the hour', setupCard: 'Open Rafeeq once to load the verses' },
  ar: { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', jumuah: 'الجمعة', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء', next: 'التالية', in: 'بعد', setup: 'افتح رفيق لتحديد موقعك', h: 'س', m: 'د', s: 'ث', goals: 'اليوم', prayers: 'الصلوات', hourly: 'آية الساعة', setupCard: 'افتح رفيق مرة لتحميل الآيات' },
  ur: { fajr: 'فجر', sunrise: 'طلوعِ آفتاب', dhuhr: 'ظہر', jumuah: 'جمعہ', asr: 'عصر', maghrib: 'مغرب', isha: 'عشاء', next: 'اگلی', in: 'میں', setup: 'مقام منتخب کرنے کے لیے رفیق کھولیں', h: 'گھ', m: 'م', s: 'س', goals: 'آج', prayers: 'نمازیں', hourly: 'اس گھڑی کی آیت', setupCard: 'آیات لانے کے لیے ایک بار رفیق کھولیں' },
};

export interface WidgetModel {
  ready: boolean;
  dark: boolean;
  rtl: boolean;
  lang: 'en' | 'ar' | 'ur';
  labels: (typeof L)['en'];
  city: string;
  hijri: string;
  gregorian: string;
  prayers: { key: PrayerName; name: string; time: string; next: boolean; past: boolean }[];
  next: { name: string; time: string; remaining: string } | null;
  snapshot: WidgetSnapshot | null;
  /** Verse for the current hour (Hourly Ayah widget). */
  hourAyah: SnapshotAyah | null;
  /** Lock-screen Ayah card: its translation and the local hour number that picks its verse. */
  lockLang: LockLang;
  hour: number;
  lockEvery: 'hour' | 'day';
  /** dp; 0 = the widget's whole height */
  lockHeight: number;
}

export function buildWidgetModel(now = new Date()): WidgetModel {
  const s = (readSettingsSync() ?? {}) as Partial<SettingsState>;
  const lang = (s.language ?? 'en') as 'en' | 'ar' | 'ur';
  const labels = L[lang];
  const loc = s.location;
  const dark = s.theme === 'dark';
  const snapshot = readWidgetSnapshot();
  const pool = snapshot?.hourly ?? [];
  const hour = localHourNumber(now, loc?.timeZone);
  const hourAyah = pool.length ? pool[hourlyAyahIndex(hour, pool.length)] : null;
  const lockLang = resolveLockLang(s.lockCardLang, s.homeTranslation, lang);
  const base: WidgetModel = { ready: false, dark, rtl: lang !== 'en', lang, labels, city: '', hijri: '', gregorian: '', prayers: [], next: null, snapshot, hourAyah, lockLang, hour, lockEvery: s.lockCardEvery ?? 'hour', lockHeight: s.lockCardHeight ?? 0 };
  if (!loc) return base;
  const settings = { ...DEFAULT_PRAYER_SETTINGS, ...s.prayer };
  const locale = lang === 'ar' ? 'ar-u-ca-gregory-nu-arab' : lang === 'ur' ? 'ur-PK' : 'en-US';
  const fmt = (d: Date) => formatTime(d, { timeZone: loc.timeZone, locale, hour12: !s.time24h });
  const key = toDateKey(now, loc.timeZone);
  const day = computePrayerDay(key, loc, settings);
  const next = getNextPrayer(now, loc.timeZone, loc, settings, false);
  const nextName = (p: string) => (p === 'dhuhr' && day.isFriday ? labels.jumuah : labels[p as keyof typeof labels]);
  return {
    ...base,
    ready: true,
    city: loc.city,
    hijri: formatHijri(gregorianKeyToHijri(key, s.hijriAdjustment ?? 0), lang),
    gregorian: formatGregorian(now, { timeZone: loc.timeZone, locale, style: 'short' }),
    prayers: PRAYERS.map((p) => ({
      key: p,
      name: nextName(p),
      time: fmt(day[p]),
      next: next.dayOfNext === key && next.name === p,
      past: day[p].getTime() <= now.getTime(),
    })),
    next: { name: nextName(next.name), time: fmt(next.time), remaining: formatCountdown(next.time.getTime() - now.getTime(), labels, false) },
  };
}

export { ayahOfTheDay };
