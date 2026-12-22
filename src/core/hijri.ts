import { toGregorian, toHijri } from 'hijri-converter';
import { addDays, diffDays, pad2, parseDateKey, type DateKey } from './time';

/**
 * Hijri calendar based on the Umm al-Qura tables (1343–1500 AH) with a user adjustment of ±2 days
 * to follow local moon-sighting announcements.
 */
export interface HijriDate {
  year: number;
  month: number; // 1..12
  day: number;
}

export const HIJRI_MONTHS: Record<'en' | 'ar' | 'ur', string[]> = {
  en: [
    'Muharram',
    'Safar',
    'Rabi al-Awwal',
    'Rabi al-Thani',
    'Jumada al-Ula',
    'Jumada al-Akhirah',
    'Rajab',
    'Shaban',
    'Ramadan',
    'Shawwal',
    'Dhul Qadah',
    'Dhul Hijjah',
  ],
  ar: ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'],
  ur: ['محرم', 'صفر', 'ربیع الاول', 'ربیع الثانی', 'جمادی الاولیٰ', 'جمادی الثانیہ', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذوالقعدہ', 'ذوالحجہ'],
};

export function gregorianKeyToHijri(key: DateKey, adjustment = 0): HijriDate {
  const shifted = adjustment ? addDays(key, adjustment) : key;
  const { year, month, day } = parseDateKey(shifted);
  try {
    const h = toHijri(year, month, day);
    return { year: h.hy, month: h.hm, day: h.hd };
  } catch {
    return approximateHijri(shifted);
  }
}

export function hijriToGregorianKey(h: HijriDate, adjustment = 0): DateKey {
  try {
    const g = toGregorian(h.year, h.month, h.day);
    const key = `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`;
    return adjustment ? addDays(key, -adjustment) : key;
  } catch {
    // Arithmetic fallback outside the Umm al-Qura table range.
    const epoch = '0622-07-19';
    const days = Math.floor((h.year - 1) * 354.36667 + (h.month - 1) * 29.5306 + h.day - 1);
    return addDays(epoch, days - adjustment);
  }
}

/** Tabular (Kuwaiti) approximation — only used outside 1343–1500 AH. */
function approximateHijri(key: DateKey): HijriDate {
  const days = diffDays(key, '0622-07-19');
  const year = Math.floor(days / 354.36667) + 1;
  const rem = days - Math.floor((year - 1) * 354.36667);
  const month = Math.min(12, Math.floor(rem / 29.5306) + 1);
  const day = Math.max(1, Math.floor(rem - (month - 1) * 29.5306) + 1);
  return { year, month, day };
}

export function hijriMonthLength(year: number, month: number, adjustment = 0): number {
  const start = hijriToGregorianKey({ year, month, day: 1 }, adjustment);
  const nextMonth = month === 12 ? { year: year + 1, month: 1, day: 1 } : { year, month: month + 1, day: 1 };
  const end = hijriToGregorianKey(nextMonth, adjustment);
  const len = diffDays(end, start);
  return len >= 29 && len <= 30 ? len : 30;
}

export function formatHijri(h: HijriDate, lang: 'en' | 'ar' | 'ur'): string {
  const month = HIJRI_MONTHS[lang][h.month - 1];
  if (lang === 'ar') {
    const d = String(h.day).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);
    const y = String(h.year).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]);
    return `${d} ${month} ${y} هـ`;
  }
  if (lang === 'ur') return `${h.day} ${month} ${h.year} ھ`;
  return `${h.day} ${month} ${h.year} AH`;
}

export interface IslamicEvent {
  id: string;
  month: number;
  day: number;
  /** Event spans this many days (e.g. Eid al-Adha + days of Tashreeq). */
  length?: number;
  kind: 'eid' | 'fast' | 'night' | 'month' | 'remembrance';
  en: string;
  ar: string;
  ur: string;
  noteEn?: string;
  noteUr?: string;
}

export const ISLAMIC_EVENTS: IslamicEvent[] = [
  { id: 'new-year', month: 1, day: 1, kind: 'month', en: 'Islamic New Year', ar: 'رأس السنة الهجرية', ur: 'اسلامی نیا سال' },
  { id: 'tasua', month: 1, day: 9, kind: 'fast', en: "Tasu'a (9 Muharram)", ar: 'تاسوعاء', ur: 'تاسوعاء (۹ محرم)', noteEn: 'Recommended to fast with Ashura', noteUr: 'عاشورا کے ساتھ روزہ رکھنا مستحب ہے' },
  { id: 'ashura', month: 1, day: 10, kind: 'fast', en: 'Day of Ashura', ar: 'يوم عاشوراء', ur: 'یومِ عاشورا', noteEn: 'Fasting expiates the previous year (Muslim 1162)', noteUr: 'روزہ گزشتہ سال کے گناہوں کا کفارہ ہے (مسلم ۱۱۶۲)' },
  { id: 'mawlid', month: 3, day: 12, kind: 'remembrance', en: "12 Rabi' al-Awwal (Mawlid, observed by many)", ar: '١٢ ربيع الأول', ur: '۱۲ ربیع الاول' },
  { id: 'isra-miraj', month: 7, day: 27, kind: 'night', en: "Isra' and Mi'raj (commonly observed)", ar: 'الإسراء والمعراج', ur: 'شبِ معراج' },
  { id: 'mid-shaban', month: 8, day: 15, kind: 'night', en: "Mid-Sha'ban (15 Sha'ban)", ar: 'ليلة النصف من شعبان', ur: 'شبِ برات (۱۵ شعبان)' },
  { id: 'ramadan', month: 9, day: 1, kind: 'month', en: 'First day of Ramadan', ar: 'أول رمضان', ur: 'یکم رمضان' },
  { id: 'last-ten', month: 9, day: 21, kind: 'night', en: 'Last ten nights of Ramadan begin', ar: 'العشر الأواخر', ur: 'آخری عشرہ' },
  { id: 'laylat-qadr', month: 9, day: 27, kind: 'night', en: 'Laylat al-Qadr (sought in odd nights; 27th night)', ar: 'ليلة القدر (تُتحرى في الوتر)', ur: 'لیلۃ القدر (طاق راتوں میں تلاش کریں)' },
  { id: 'eid-fitr', month: 10, day: 1, kind: 'eid', en: 'Eid al-Fitr', ar: 'عيد الفطر', ur: 'عید الفطر' },
  { id: 'dhul-hijjah', month: 12, day: 1, kind: 'month', en: 'First ten days of Dhul Hijjah', ar: 'العشر من ذي الحجة', ur: 'ذوالحجہ کا پہلا عشرہ' },
  { id: 'arafah', month: 12, day: 9, kind: 'fast', en: 'Day of Arafah', ar: 'يوم عرفة', ur: 'یومِ عرفہ', noteEn: 'Fasting expiates two years (Muslim 1162)', noteUr: 'روزہ دو سال کے گناہوں کا کفارہ ہے (مسلم ۱۱۶۲)' },
  { id: 'eid-adha', month: 12, day: 10, length: 4, kind: 'eid', en: 'Eid al-Adha & Days of Tashreeq', ar: 'عيد الأضحى وأيام التشريق', ur: 'عید الاضحیٰ اور ایامِ تشریق' },
];

export interface UpcomingEvent {
  event: IslamicEvent;
  date: DateKey;
  hijri: HijriDate;
  daysAway: number;
}

export function upcomingEvents(todayKey: DateKey, adjustment = 0, limit = 8): UpcomingEvent[] {
  const today = gregorianKeyToHijri(todayKey, adjustment);
  const out: UpcomingEvent[] = [];
  for (const yearOffset of [0, 1]) {
    for (const event of ISLAMIC_EVENTS) {
      const hijri = { year: today.year + yearOffset, month: event.month, day: event.day };
      const date = hijriToGregorianKey(hijri, adjustment);
      const daysAway = diffDays(date, todayKey);
      const lastDay = daysAway + (event.length ?? 1) - 1;
      if (lastDay >= 0) out.push({ event, date, hijri, daysAway });
    }
  }
  out.sort((a, b) => a.daysAway - b.daysAway);
  return out.slice(0, limit);
}

/** Days 13, 14, 15 of each Hijri month ("White days") — recommended voluntary fasts. */
export function isWhiteDay(h: HijriDate) {
  return h.day >= 13 && h.day <= 15;
}

export interface RamadanInfo {
  inRamadan: boolean;
  day: number; // 1..30 when in Ramadan
  startKey: DateKey; // start of current or next Ramadan
  endKey: DateKey; // last day of that Ramadan
  daysUntil: number; // days until start (0 when in Ramadan)
  hijriYear: number;
  length: number;
}

export function ramadanInfo(todayKey: DateKey, adjustment = 0): RamadanInfo {
  const h = gregorianKeyToHijri(todayKey, adjustment);
  const year = h.month > 9 ? h.year + 1 : h.year;
  const length = hijriMonthLength(year, 9, adjustment);
  const startKey = hijriToGregorianKey({ year, month: 9, day: 1 }, adjustment);
  const endKey = addDays(startKey, length - 1);
  const inRamadan = h.month === 9;
  return {
    inRamadan,
    day: inRamadan ? h.day : 0,
    startKey,
    endKey,
    daysUntil: inRamadan ? 0 : Math.max(0, diffDays(startKey, todayKey)),
    hijriYear: year,
    length,
  };
}
