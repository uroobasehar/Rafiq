import { formatHijri, gregorianKeyToHijri, hijriMonthLength, hijriToGregorianKey, isWhiteDay, ramadanInfo, upcomingEvents } from '@/core/hijri';

describe('Hijri calendar (Umm al-Qura)', () => {
  it('converts well-known dates', () => {
    expect(gregorianKeyToHijri('2024-03-11')).toEqual({ year: 1445, month: 9, day: 1 });
    expect(gregorianKeyToHijri('2024-04-10')).toEqual({ year: 1445, month: 10, day: 1 });
    expect(gregorianKeyToHijri('2024-07-07')).toEqual({ year: 1446, month: 1, day: 1 });
    expect(gregorianKeyToHijri('2026-02-18')).toEqual({ year: 1447, month: 9, day: 1 });
  });

  it('round-trips Hijri ↔ Gregorian', () => {
    for (const key of ['2025-01-01', '2025-06-26', '2026-03-20', '2027-02-08', '2028-12-31']) {
      expect(hijriToGregorianKey(gregorianKeyToHijri(key))).toBe(key);
    }
  });

  it('applies the moon-sighting adjustment', () => {
    // A whole-day shift: with -1 the calendar runs one day behind Umm al-Qura (Sha'ban 1445 had 29 days).
    expect(gregorianKeyToHijri('2024-03-11', -1)).toEqual({ year: 1445, month: 8, day: 29 });
    expect(gregorianKeyToHijri('2024-03-12', -1)).toEqual({ year: 1445, month: 9, day: 1 });
    expect(gregorianKeyToHijri('2024-03-11', 1)).toEqual({ year: 1445, month: 9, day: 2 });
    expect(hijriToGregorianKey({ year: 1445, month: 9, day: 1 }, 1)).toBe('2024-03-10');
  });

  it('knows month lengths are 29 or 30 days', () => {
    for (let m = 1; m <= 12; m++) expect([29, 30]).toContain(hijriMonthLength(1447, m));
  });

  it('reports the next Ramadan (1448 AH ≈ 8 February 2027)', () => {
    const r = ramadanInfo('2026-12-21');
    expect(r.inRamadan).toBe(false);
    expect(r.hijriYear).toBe(1448);
    expect(r.startKey).toBe('2027-02-08');
    expect(r.daysUntil).toBe(49);
    expect([29, 30]).toContain(r.length);
  });

  it('reports the current Ramadan day', () => {
    const r = ramadanInfo('2026-02-27');
    expect(r.inRamadan).toBe(true);
    expect(r.day).toBe(10);
    expect(r.daysUntil).toBe(0);
  });

  it('lists upcoming events in order', () => {
    const events = upcomingEvents('2026-12-21', 0, 6);
    expect(events.length).toBe(6);
    for (let i = 1; i < events.length; i++) expect(events[i].daysAway).toBeGreaterThanOrEqual(events[i - 1].daysAway);
    // Multi-day events that already began are still listed while they last.
    expect(events.every((e) => e.daysAway + (e.event.length ?? 1) - 1 >= 0)).toBe(true);
  });

  it('detects the white days and formats in three languages', () => {
    expect(isWhiteDay({ year: 1447, month: 5, day: 14 })).toBe(true);
    expect(isWhiteDay({ year: 1447, month: 5, day: 16 })).toBe(false);
    const h = { year: 1447, month: 9, day: 1 };
    expect(formatHijri(h, 'en')).toMatch(/Ramadan/);
    expect(formatHijri(h, 'ar')).toMatch(/رمضان/);
    expect(formatHijri(h, 'ur')).toMatch(/رمضان/);
  });
});
