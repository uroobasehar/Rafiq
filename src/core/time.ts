/**
 * Time-zone aware date helpers. Prayer times are absolute instants (Date); everything shown to the
 * user is rendered in the selected location's IANA time zone so a manually chosen city abroad shows
 * its own local times.
 */

export type DateKey = string; // YYYY-MM-DD in the location's time zone

export interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = Sunday
}

const partsCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat | null {
  const key = timeZone || 'local';
  let f = partsCache.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: timeZone || undefined,
        year: 'numeric',
        month: 'numeric',
        day: 'numeric',
        hour: 'numeric',
        minute: 'numeric',
        second: 'numeric',
        weekday: 'short',
        hourCycle: 'h23',
      });
      partsCache.set(key, f);
    } catch {
      return null;
    }
  }
  return f;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function getZonedParts(date: Date, timeZone?: string): ZonedParts {
  const f = timeZone ? partsFormatter(timeZone) : null;
  if (f && typeof f.formatToParts === 'function') {
    try {
      const out: Partial<ZonedParts> = {};
      for (const p of f.formatToParts(date)) {
        switch (p.type) {
          case 'year':
            out.year = Number(p.value);
            break;
          case 'month':
            out.month = Number(p.value);
            break;
          case 'day':
            out.day = Number(p.value);
            break;
          case 'hour':
            out.hour = Number(p.value) % 24;
            break;
          case 'minute':
            out.minute = Number(p.value);
            break;
          case 'second':
            out.second = Number(p.value);
            break;
          case 'weekday':
            out.weekday = WEEKDAYS[p.value] ?? 0;
            break;
        }
      }
      if (out.year && out.month && out.day !== undefined) return out as ZonedParts;
    } catch {
      // fall through to device-local
    }
  }
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
    second: date.getSeconds(),
    weekday: date.getDay(),
  };
}

export const pad2 = (n: number) => (n < 10 ? `0${n}` : String(n));

export function toDateKey(date: Date, timeZone?: string): DateKey {
  const p = getZonedParts(date, timeZone);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function parseDateKey(key: DateKey): { year: number; month: number; day: number } {
  const [y, m, d] = key.split('-').map(Number);
  return { year: y, month: m, day: d };
}

/** Calendar arithmetic on date keys (time-zone independent). */
export function addDays(key: DateKey, days: number): DateKey {
  const { year, month, day } = parseDateKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function diffDays(a: DateKey, b: DateKey): number {
  const pa = parseDateKey(a);
  const pb = parseDateKey(b);
  return Math.round((Date.UTC(pa.year, pa.month - 1, pa.day) - Date.UTC(pb.year, pb.month - 1, pb.day)) / 86400000);
}

export function weekdayOfKey(key: DateKey): number {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Noon UTC of the calendar day — a safe Date to hand to calendar formatters. */
export function keyToUtcNoon(key: DateKey): Date {
  const { year, month, day } = parseDateKey(key);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function formatter(locale: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat | null {
  const key = locale + JSON.stringify(opts);
  let f = fmtCache.get(key);
  if (!f) {
    try {
      f = new Intl.DateTimeFormat(locale, opts);
    } catch {
      try {
        const { timeZone: _tz, ...rest } = opts;
        f = new Intl.DateTimeFormat(locale, rest);
      } catch {
        return null;
      }
    }
    fmtCache.set(key, f);
  }
  return f;
}

export function formatTime(date: Date, opts: { timeZone?: string; locale?: string; hour12?: boolean } = {}): string {
  const f = formatter(opts.locale ?? 'en', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: opts.hour12 ?? true,
    timeZone: opts.timeZone,
  });
  if (f) {
    const text = f.format(date);
    // Urdu keeps Latin digits and "AM/PM": isolate the run so RTL layouts don't show "AM 7:13".
    return opts.locale?.startsWith('ur') ? `\u2066${text}\u2069` : text;
  }
  const p = getZonedParts(date, opts.timeZone);
  if (opts.hour12 === false) return `${pad2(p.hour)}:${pad2(p.minute)}`;
  const h = p.hour % 12 || 12;
  return `${h}:${pad2(p.minute)} ${p.hour < 12 ? 'AM' : 'PM'}`;
}

export function formatGregorian(
  date: Date,
  opts: { timeZone?: string; locale?: string; style?: 'long' | 'medium' | 'short' | 'weekday' | 'month' } = {},
): string {
  const style = opts.style ?? 'long';
  const o: Intl.DateTimeFormatOptions =
    style === 'long'
      ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
      : style === 'medium'
        ? { day: 'numeric', month: 'short', year: 'numeric' }
        : style === 'weekday'
          ? { weekday: 'short' }
          : style === 'month'
            ? { month: 'short' }
            : { day: 'numeric', month: 'short' };
  const f = formatter(opts.locale ?? 'en', { ...o, timeZone: opts.timeZone });
  return f ? f.format(date) : date.toDateString();
}

/** "2h 14m", "14m 05s" style countdown text using localised unit labels. */
export function formatCountdown(ms: number, units: { h: string; m: string; s: string }, withSeconds = true): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}${units.h} ${pad2(m)}${units.m}`;
  if (withSeconds) return `${m}${units.m} ${pad2(s)}${units.s}`;
  return `${m}${units.m}`;
}

export function clockParts(ms: number): { h: string; m: string; s: string } {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    h: pad2(Math.floor(total / 3600)),
    m: pad2(Math.floor((total % 3600) / 60)),
    s: pad2(total % 60),
  };
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Localise western digits for Arabic UI. */
export function localizeDigits(text: string, lang: string): string {
  if (lang === 'ar') return text.replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  return text;
}

export const toArabicIndic = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);

/**
 * The instant at which the wall clock in `timeZone` reads `hh:mm` on calendar day `key`.
 * Uses two correction passes, which also handles DST transitions.
 */
export function zonedDateTime(key: DateKey, hh: number, mm: number, timeZone?: string): Date {
  const { year, month, day } = parseDateKey(key);
  const target = Date.UTC(year, month - 1, day, hh, mm);
  let guess = target;
  for (let i = 0; i < 3; i++) {
    const p = getZonedParts(new Date(guess), timeZone);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    const diff = target - shown;
    if (diff === 0) break;
    guess += diff;
  }
  return new Date(guess);
}

export function parseHHMM(s: string | null | undefined): { h: number; m: number } | null {
  const m = s?.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return { h, m: mi };
}

export function formatMonthYear(key: DateKey, locale = 'en'): string {
  const f = formatter(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return f ? f.format(keyToUtcNoon(key)) : key.slice(0, 7);
}
