import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  Rounding,
  SunnahTimes,
} from 'adhan';
import { addDays, parseDateKey, toDateKey, weekdayOfKey, type DateKey } from './time';

export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];
export const TIMINGS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type TimingName = (typeof TIMINGS)[number];

export type MethodId =
  | 'mwl'
  | 'karachi'
  | 'isna'
  | 'egypt'
  | 'makkah'
  | 'dubai'
  | 'kuwait'
  | 'qatar'
  | 'singapore'
  | 'tehran'
  | 'turkey'
  | 'moonsighting'
  | 'jafari'
  | 'france'
  | 'russia'
  | 'custom';

export type MadhabId = 'shafi' | 'hanafi';
export type HighLatId = 'auto' | 'middle' | 'seventh' | 'angle';

export interface MethodInfo {
  id: MethodId;
  name: string; // English name; localised labels come from i18n
  detail: string;
}

export const METHODS: MethodInfo[] = [
  { id: 'mwl', name: 'Muslim World League', detail: 'Fajr 18°, Isha 17°' },
  { id: 'karachi', name: 'University of Islamic Sciences, Karachi', detail: 'Fajr 18°, Isha 18°' },
  { id: 'isna', name: 'Islamic Society of North America', detail: 'Fajr 15°, Isha 15°' },
  { id: 'egypt', name: 'Egyptian General Authority of Survey', detail: 'Fajr 19.5°, Isha 17.5°' },
  { id: 'makkah', name: 'Umm al-Qura University, Makkah', detail: 'Fajr 18.5°, Isha 90 min (120 in Ramadan)' },
  { id: 'dubai', name: 'Dubai (UAE)', detail: 'Fajr 18.2°, Isha 18.2°' },
  { id: 'kuwait', name: 'Kuwait', detail: 'Fajr 18°, Isha 17.5°' },
  { id: 'qatar', name: 'Qatar', detail: 'Fajr 18°, Isha 90 min' },
  { id: 'singapore', name: 'Singapore, Malaysia & Indonesia', detail: 'Fajr 20°, Isha 18°' },
  { id: 'tehran', name: 'Institute of Geophysics, Tehran', detail: 'Fajr 17.7°, Isha 14°, Maghrib 4.5°' },
  { id: 'turkey', name: 'Diyanet, Turkey', detail: 'Fajr 18°, Isha 17°' },
  { id: 'moonsighting', name: 'Moonsighting Committee Worldwide', detail: 'Fajr 18°, Isha 18° with seasonal adjustment' },
  { id: 'jafari', name: 'Shia Ithna-Ashari (Leva Institute, Qum)', detail: 'Fajr 16°, Isha 14°, Maghrib 4°' },
  { id: 'france', name: 'Union des Organisations Islamiques de France', detail: 'Fajr 12°, Isha 12°' },
  { id: 'russia', name: 'Spiritual Administration of Muslims of Russia', detail: 'Fajr 16°, Isha 15°' },
  { id: 'custom', name: 'Custom angles', detail: 'Set your own Fajr and Isha angles' },
];

export interface PrayerSettings {
  method: MethodId;
  madhab: MadhabId;
  highLatitude: HighLatId;
  /** Minutes added to each calculated time (can be negative). */
  adjustments: Record<TimingName, number>;
  customFajrAngle: number;
  customIshaAngle: number;
  /** Minutes before Fajr shown as Imsak / end of Sehri precaution. */
  imsakMinutes: number;
}

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  method: 'mwl',
  madhab: 'shafi',
  highLatitude: 'auto',
  adjustments: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
  customFajrAngle: 18,
  customIshaAngle: 17,
  imsakMinutes: 10,
};

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Locally-customary defaults by ISO country code (users can always override). */
export function recommendedForCountry(iso2?: string): { method: MethodId; madhab: MadhabId } {
  const c = (iso2 || '').toUpperCase();
  const hanafiKarachi = ['PK', 'IN', 'BD', 'AF', 'LK', 'NP'];
  if (hanafiKarachi.includes(c)) return { method: 'karachi', madhab: 'hanafi' };
  if (c === 'SA' || c === 'YE') return { method: 'makkah', madhab: 'shafi' };
  if (c === 'AE' || c === 'OM') return { method: 'dubai', madhab: 'shafi' };
  if (c === 'KW') return { method: 'kuwait', madhab: 'shafi' };
  if (c === 'QA' || c === 'BH') return { method: 'qatar', madhab: 'shafi' };
  if (['EG', 'SD', 'LY', 'SY', 'LB', 'JO', 'PS', 'IQ', 'DZ', 'MA', 'TN'].includes(c)) return { method: 'egypt', madhab: 'shafi' };
  if (['MY', 'SG', 'ID', 'BN', 'TH', 'PH'].includes(c)) return { method: 'singapore', madhab: 'shafi' };
  if (c === 'IR') return { method: 'tehran', madhab: 'shafi' };
  if (['TR', 'AZ'].includes(c)) return { method: 'turkey', madhab: 'hanafi' };
  if (['US', 'CA', 'MX'].includes(c)) return { method: 'isna', madhab: 'shafi' };
  if (c === 'GB' || c === 'IE') return { method: 'moonsighting', madhab: 'shafi' };
  if (c === 'FR') return { method: 'france', madhab: 'shafi' };
  if (['RU', 'KZ', 'UZ', 'TJ', 'KG', 'TM'].includes(c)) return { method: 'russia', madhab: 'hanafi' };
  return { method: 'mwl', madhab: 'shafi' };
}

export function buildParameters(s: PrayerSettings, coords: Coordinates): CalculationParameters {
  let p: CalculationParameters;
  switch (s.method) {
    case 'karachi':
      p = CalculationMethod.Karachi();
      break;
    case 'isna':
      p = CalculationMethod.NorthAmerica();
      break;
    case 'egypt':
      p = CalculationMethod.Egyptian();
      break;
    case 'makkah':
      p = CalculationMethod.UmmAlQura();
      break;
    case 'dubai':
      p = CalculationMethod.Dubai();
      break;
    case 'kuwait':
      p = CalculationMethod.Kuwait();
      break;
    case 'qatar':
      p = CalculationMethod.Qatar();
      break;
    case 'singapore':
      p = CalculationMethod.Singapore();
      break;
    case 'tehran':
      p = CalculationMethod.Tehran();
      break;
    case 'turkey':
      p = CalculationMethod.Turkey();
      break;
    case 'moonsighting':
      p = CalculationMethod.MoonsightingCommittee();
      break;
    case 'jafari':
      p = new CalculationParameters('Other', 16, 14, 0, 4);
      break;
    case 'france':
      p = new CalculationParameters('Other', 12, 12);
      break;
    case 'russia':
      p = new CalculationParameters('Other', 16, 15);
      break;
    case 'custom':
      p = new CalculationParameters('Other', clampAngle(s.customFajrAngle), clampAngle(s.customIshaAngle));
      break;
    case 'mwl':
    default:
      p = CalculationMethod.MuslimWorldLeague();
  }
  p.madhab = s.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  p.highLatitudeRule =
    s.highLatitude === 'middle'
      ? HighLatitudeRule.MiddleOfTheNight
      : s.highLatitude === 'seventh'
        ? HighLatitudeRule.SeventhOfTheNight
        : s.highLatitude === 'angle'
          ? HighLatitudeRule.TwilightAngle
          : HighLatitudeRule.recommended(coords);
  p.polarCircleResolution = PolarCircleResolution.AqrabYaum;
  p.rounding = Rounding.Nearest;
  p.adjustments = {
    fajr: s.adjustments.fajr | 0,
    sunrise: s.adjustments.sunrise | 0,
    dhuhr: s.adjustments.dhuhr | 0,
    asr: s.adjustments.asr | 0,
    maghrib: s.adjustments.maghrib | 0,
    isha: s.adjustments.isha | 0,
  };
  return p;
}

function clampAngle(a: number) {
  if (!Number.isFinite(a)) return 18;
  return Math.min(22, Math.max(8, a));
}

export interface PrayerDay {
  date: DateKey;
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  /** The sun's setting (Maghrib is this plus any adjustment; shown on its own for reference). */
  sunset: Date;
  maghrib: Date;
  isha: Date;
  imsak: Date;
  midnight: Date;
  lastThird: Date;
  isFriday: boolean;
}

const dayCache = new Map<string, PrayerDay>();

export function computePrayerDay(date: DateKey, location: GeoPoint, settings: PrayerSettings): PrayerDay {
  const key = `${date}|${location.latitude.toFixed(4)}|${location.longitude.toFixed(4)}|${JSON.stringify(settings)}`;
  const cached = dayCache.get(key);
  if (cached) return cached;
  const coords = new Coordinates(location.latitude, location.longitude);
  const { year, month, day } = parseDateKey(date);
  // adhan reads only the calendar components of this Date.
  const localDate = new Date(year, month - 1, day, 12);
  const params = buildParameters(settings, coords);
  const pt = new PrayerTimes(coords, localDate, params);
  const sunnah = new SunnahTimes(pt);
  const result: PrayerDay = {
    date,
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    sunset: pt.sunset,
    maghrib: pt.maghrib,
    isha: pt.isha,
    imsak: new Date(pt.fajr.getTime() - Math.max(0, settings.imsakMinutes) * 60000),
    midnight: sunnah.middleOfTheNight,
    lastThird: sunnah.lastThirdOfTheNight,
    isFriday: weekdayOfKey(date) === 5,
  };
  if (dayCache.size > 400) dayCache.clear();
  dayCache.set(key, result);
  return result;
}

export interface NextPrayerInfo {
  name: TimingName;
  time: Date;
  /** The prayer whose time is currently running (null between sunrise and dhuhr counts as "duha"). */
  current: PrayerName | null;
  currentStart: Date | null;
  /** Fraction of the interval between the previous and next timing that has elapsed (0..1). */
  progress: number;
  dayOfNext: DateKey;
}

/** Next timing after `now` (Fajr of tomorrow after Isha). Sunrise is included as a timing. */
export function getNextPrayer(
  now: Date,
  timeZone: string,
  location: GeoPoint,
  settings: PrayerSettings,
  includeSunrise = true,
): NextPrayerInfo {
  const todayKey = toDateKey(now, timeZone);
  const today = computePrayerDay(todayKey, location, settings);
  const yesterday = computePrayerDay(addDays(todayKey, -1), location, settings);
  const tomorrow = computePrayerDay(addDays(todayKey, 1), location, settings);
  const order: TimingName[] = includeSunrise ? [...TIMINGS] : [...PRAYERS];
  const t = now.getTime();

  let next: { name: TimingName; time: Date; day: DateKey } | null = null;
  for (const name of order) {
    if (today[name].getTime() > t) {
      next = { name, time: today[name], day: todayKey };
      break;
    }
  }
  if (!next) next = { name: 'fajr', time: tomorrow.fajr, day: tomorrow.date };

  // previous boundary for progress
  const timeline: { name: TimingName; time: Date }[] = [
    { name: 'isha', time: yesterday.isha },
    ...order.map((n) => ({ name: n, time: today[n] })),
    { name: 'fajr', time: tomorrow.fajr },
  ];
  let prev = timeline[0];
  for (const item of timeline) {
    if (item.time.getTime() <= t) prev = item;
  }
  const span = next.time.getTime() - prev.time.getTime();
  const progress = span > 0 ? Math.min(1, Math.max(0, (t - prev.time.getTime()) / span)) : 0;

  let current: PrayerName | null = null;
  let currentStart: Date | null = null;
  if (prev.name !== 'sunrise') {
    current = prev.name as PrayerName;
    currentStart = prev.time;
  }
  return { name: next.name, time: next.time, current, currentStart, progress, dayOfNext: next.day };
}

/** Whether a prayer's time has started on a given day (for tracking). */
export function hasPrayerStarted(day: PrayerDay, prayer: PrayerName, now: Date) {
  return day[prayer].getTime() <= now.getTime();
}

/** End of a prayer's window (approximate, used for "late" detection). */
export function prayerWindowEnd(day: PrayerDay, next: PrayerDay, prayer: PrayerName): Date {
  switch (prayer) {
    case 'fajr':
      return day.sunrise;
    case 'dhuhr':
      return day.asr;
    case 'asr':
      return day.maghrib;
    case 'maghrib':
      return day.isha;
    case 'isha':
      return day.midnight.getTime() > day.isha.getTime() ? day.midnight : next.fajr;
  }
}
