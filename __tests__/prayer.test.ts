import { computePrayerDay, DEFAULT_PRAYER_SETTINGS, getNextPrayer, METHODS, recommendedForCountry, TIMINGS, type PrayerSettings } from '@/core/prayer';
import { addDays, getZonedParts, toDateKey, zonedDateTime } from '@/core/time';

const KARACHI = { latitude: 24.8607, longitude: 67.0011 };
const LONDON = { latitude: 51.5074, longitude: -0.1278 };
const NEW_YORK = { latitude: 40.7128, longitude: -74.006 };
const OSLO = { latitude: 59.9139, longitude: 10.7522 };
const MAKKAH = { latitude: 21.4225, longitude: 39.8262 };

const karachiSettings: PrayerSettings = { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi', madhab: 'hanafi' };

function minutesOfDay(d: Date, tz: string) {
  const p = getZonedParts(d, tz);
  return p.hour * 60 + p.minute;
}

describe('prayer times', () => {
  it('orders the six timings and keeps Imsak before Fajr', () => {
    const day = computePrayerDay('2025-03-15', KARACHI, karachiSettings);
    for (let i = 1; i < TIMINGS.length; i++) {
      expect(day[TIMINGS[i]].getTime()).toBeGreaterThan(day[TIMINGS[i - 1]].getTime());
    }
    expect(day.fajr.getTime() - day.imsak.getTime()).toBe(10 * 60000);
    expect(day.lastThird.getTime()).toBeGreaterThan(day.midnight.getTime());
  });

  it('puts Dhuhr just after solar noon in Karachi (≈12:35 local in early January)', () => {
    const day = computePrayerDay('2025-01-01', KARACHI, karachiSettings);
    // Solar noon at 67.0°E in UTC+5 ≈ 12:32 + equation of time (~3 min) → 12:35, plus adhan's 1-minute safety offset.
    const m = minutesOfDay(day.dhuhr, 'Asia/Karachi');
    expect(m).toBeGreaterThanOrEqual(12 * 60 + 33);
    expect(m).toBeLessThanOrEqual(12 * 60 + 39);
  });

  it('matches published timetables within 2 minutes', () => {
    const near = (d: Date, hhmm: string) => {
      const [hh, mm] = hhmm.split(':').map(Number);
      expect(Math.abs(minutesOfDay(d, 'Asia/Karachi') - (hh * 60 + mm))).toBeLessThanOrEqual(2);
    };
    // Karachi, University of Islamic Sciences + Hanafi Asr, 1 May 2026 (edarabia.com timetable):
    // 04:35 · 05:57 · 12:29 · 17:06 · 19:02 · 20:23
    const may = computePrayerDay('2026-05-01', KARACHI, karachiSettings);
    ['04:35', '05:57', '12:29', '17:06', '19:02', '20:23'].forEach((v, i) => near(may[TIMINGS[i]], v));
    // Karachi, Muslim World League, 4 January 2025 (truecalendar.com): 05:56 · 07:17 · 12:36 · 15:36 · 17:55 · 19:12
    const jan = computePrayerDay('2025-01-04', KARACHI, { ...DEFAULT_PRAYER_SETTINGS, method: 'mwl' });
    ['05:56', '07:17', '12:36', '15:36', '17:55', '19:12'].forEach((v, i) => near(jan[TIMINGS[i]], v));
  });

  it('makes Hanafi Asr later than the majority (Shafi) Asr', () => {
    const shafi = computePrayerDay('2025-06-01', KARACHI, { ...karachiSettings, madhab: 'shafi' });
    const hanafi = computePrayerDay('2025-06-01', KARACHI, karachiSettings);
    const diffMin = (hanafi.asr.getTime() - shafi.asr.getTime()) / 60000;
    expect(diffMin).toBeGreaterThan(30);
    expect(diffMin).toBeLessThan(90);
  });

  it('uses the method twilight angle: ISNA (15°) Fajr is later than MWL (18°)', () => {
    // (At London's latitude both can be clamped by the high-latitude rule, so use New York.)
    const mwl = computePrayerDay('2025-04-10', NEW_YORK, { ...DEFAULT_PRAYER_SETTINGS, method: 'mwl' });
    const isna = computePrayerDay('2025-04-10', NEW_YORK, { ...DEFAULT_PRAYER_SETTINGS, method: 'isna' });
    expect(isna.fajr.getTime()).toBeGreaterThan(mwl.fajr.getTime());
    expect(isna.isha.getTime()).toBeLessThan(mwl.isha.getTime());
  });

  it('applies per-prayer minute adjustments exactly', () => {
    const base = computePrayerDay('2025-05-05', MAKKAH, { ...DEFAULT_PRAYER_SETTINGS, method: 'makkah' });
    const adjusted = computePrayerDay('2025-05-05', MAKKAH, {
      ...DEFAULT_PRAYER_SETTINGS,
      method: 'makkah',
      adjustments: { fajr: 2, sunrise: 0, dhuhr: -3, asr: 0, maghrib: 5, isha: 0 },
    });
    expect((adjusted.fajr.getTime() - base.fajr.getTime()) / 60000).toBe(2);
    expect((adjusted.dhuhr.getTime() - base.dhuhr.getTime()) / 60000).toBe(-3);
    expect((adjusted.maghrib.getTime() - base.maghrib.getTime()) / 60000).toBe(5);
  });

  it('Umm al-Qura sets Isha a fixed 90 minutes after Maghrib outside Ramadan', () => {
    const day = computePrayerDay('2025-05-05', MAKKAH, { ...DEFAULT_PRAYER_SETTINGS, method: 'makkah' });
    expect(Math.round((day.isha.getTime() - day.maghrib.getTime()) / 60000)).toBe(90);
  });

  it('produces valid times at high latitudes in midsummer for every rule', () => {
    for (const highLatitude of ['auto', 'middle', 'seventh', 'angle'] as const) {
      const day = computePrayerDay('2025-06-21', OSLO, { ...DEFAULT_PRAYER_SETTINGS, highLatitude });
      for (const k of TIMINGS) expect(Number.isFinite(day[k].getTime())).toBe(true);
      expect(day.isha.getTime()).toBeGreaterThan(day.maghrib.getTime());
      expect(day.fajr.getTime()).toBeLessThan(day.sunrise.getTime());
    }
  });

  it('computes every calculation method without errors', () => {
    for (const m of METHODS) {
      const day = computePrayerDay('2025-09-01', LONDON, { ...DEFAULT_PRAYER_SETTINGS, method: m.id });
      expect(day.dhuhr.getTime()).toBeGreaterThan(day.fajr.getTime());
    }
  });

  it('flags Fridays', () => {
    expect(computePrayerDay('2025-03-14', KARACHI, karachiSettings).isFriday).toBe(true);
    expect(computePrayerDay('2025-03-15', KARACHI, karachiSettings).isFriday).toBe(false);
  });

  it('finds the next prayer and rolls over to tomorrow after Isha', () => {
    const tz = 'Asia/Karachi';
    const key = '2025-03-15';
    const day = computePrayerDay(key, KARACHI, karachiSettings);
    const beforeDhuhr = new Date(day.dhuhr.getTime() - 5 * 60000);
    const n1 = getNextPrayer(beforeDhuhr, tz, KARACHI, karachiSettings);
    expect(n1.name).toBe('dhuhr');
    expect(n1.current).toBeNull(); // between sunrise and dhuhr
    const lateNight = zonedDateTime(key, 23, 30, tz);
    const n2 = getNextPrayer(lateNight, tz, KARACHI, karachiSettings);
    expect(n2.name).toBe('fajr');
    expect(n2.dayOfNext).toBe(addDays(key, 1));
    expect(n2.current).toBe('isha');
    expect(n2.progress).toBeGreaterThan(0);
    expect(n2.progress).toBeLessThan(1);
  });

  it('keeps the calendar day of the location, not the device', () => {
    // 21:00 UTC on 15 March is already 16 March in Karachi (UTC+5).
    const now = new Date(Date.UTC(2025, 2, 15, 21, 0));
    expect(toDateKey(now, 'Asia/Karachi')).toBe('2025-03-16');
    const next = getNextPrayer(now, 'Asia/Karachi', KARACHI, karachiSettings);
    expect(next.name).toBe('fajr');
    expect(next.dayOfNext).toBe('2025-03-16');
  });

  it('recommends the locally customary method', () => {
    expect(recommendedForCountry('PK')).toEqual({ method: 'karachi', madhab: 'hanafi' });
    expect(recommendedForCountry('sa')).toEqual({ method: 'makkah', madhab: 'shafi' });
    expect(recommendedForCountry('US').method).toBe('isna');
    expect(recommendedForCountry('TR')).toEqual({ method: 'turkey', madhab: 'hanafi' });
    expect(recommendedForCountry(undefined).method).toBe('mwl');
  });
});
