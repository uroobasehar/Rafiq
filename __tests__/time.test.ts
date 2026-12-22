import { addDays, clockParts, diffDays, formatCountdown, formatTime, getZonedParts, localizeDigits, parseHHMM, toDateKey, weekdayOfKey, zonedDateTime } from '@/core/time';

describe('time helpers', () => {
  it('does calendar arithmetic across months, years and leap days', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2024-02-29', 1)).toBe('2024-03-01');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(diffDays('2026-01-01', '2025-01-01')).toBe(365);
    expect(diffDays('2025-01-01', '2026-01-01')).toBe(-365);
  });

  it('knows weekdays (0 = Sunday)', () => {
    expect(weekdayOfKey('2026-12-21')).toBe(1); // Monday
    expect(weekdayOfKey('2026-12-25')).toBe(5); // Friday
  });

  it('reads the wall clock of another time zone', () => {
    const instant = new Date(Date.UTC(2026, 11, 21, 19, 30));
    expect(toDateKey(instant, 'Asia/Karachi')).toBe('2026-12-22');
    expect(toDateKey(instant, 'America/New_York')).toBe('2026-12-21');
    const p = getZonedParts(instant, 'Asia/Kolkata');
    expect([p.hour, p.minute]).toEqual([1, 0]);
  });

  it('builds zoned instants, including across DST changes', () => {
    expect(zonedDateTime('2026-12-21', 5, 30, 'Asia/Karachi').toISOString()).toBe('2026-12-21T00:30:00.000Z');
    // London: GMT in winter, BST (UTC+1) in summer.
    expect(zonedDateTime('2026-01-15', 12, 0, 'Europe/London').toISOString()).toBe('2026-01-15T12:00:00.000Z');
    expect(zonedDateTime('2026-07-15', 12, 0, 'Europe/London').toISOString()).toBe('2026-07-15T11:00:00.000Z');
    // The day clocks go forward (29 March 2026, 01:00 → 02:00).
    expect(zonedDateTime('2026-03-29', 3, 0, 'Europe/London').toISOString()).toBe('2026-03-29T02:00:00.000Z');
  });

  it('formats times in 12h and 24h', () => {
    const d = new Date(Date.UTC(2026, 0, 1, 13, 5));
    expect(formatTime(d, { timeZone: 'UTC', hour12: false })).toMatch(/13:05/);
    expect(formatTime(d, { timeZone: 'UTC', hour12: true })).toMatch(/1:05/);
    // Urdu times are wrapped in a left-to-right isolate so they read correctly inside RTL text.
    expect(formatTime(d, { timeZone: 'UTC', locale: 'ur-PK-u-ca-gregory' })).toMatch(/^\u2066.*1:05.*\u2069$/);
  });

  it('formats countdowns', () => {
    const units = { h: 'h', m: 'm', s: 's' };
    expect(formatCountdown((2 * 3600 + 14 * 60 + 9) * 1000, units)).toBe('2h 14m');
    expect(formatCountdown((14 * 60 + 5) * 1000, units)).toBe('14m 05s');
    expect(formatCountdown(-5000, units)).toBe('0m 00s');
    expect(clockParts(3723000)).toEqual({ h: '01', m: '02', s: '03' });
  });

  it('parses HH:MM and localises Arabic digits only for Arabic', () => {
    expect(parseHHMM('05:30')).toEqual({ h: 5, m: 30 });
    expect(parseHHMM('24:00')).toBeNull();
    expect(parseHHMM(null)).toBeNull();
    expect(localizeDigits('12:45', 'ar')).toBe('١٢:٤٥');
    expect(localizeDigits('12:45', 'ur')).toBe('12:45');
  });
});
