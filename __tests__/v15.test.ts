/** Rafeeq 1.5: tajweed joining, the sisters' cycle, paused streaks, rest-day scores, ink room and the new texts. */
import { activePeriod, averages, normalise, periodDates, predictions } from '@/core/cycle';
import { dayScore } from '@/core/dayScore';
import { bestStreak, currentStreak } from '@/core/streaks';
import { bridgeJoins, TAJWEED_SCHEMES, tajweedPieces, decodeRuns } from '@/core/tajweed';
import { FRIEND_MESSAGES, whatsappUrl } from '@/data/friendMessages';
import { PRIVACY } from '@/data/privacy';
import { TAJWEED_RULES } from '@/data/tajweedRules';
import { inkRoom } from '@/components/ui/Text';

jest.mock('expo-sqlite/kv-store', () => {
  const mem = new Map<string, string>();
  const store = {
    getItemSync: (k: string) => mem.get(k) ?? null,
    setItemSync: (k: string, v: string) => void mem.set(k, v),
    removeItemSync: (k: string) => void mem.delete(k),
    getItem: async (k: string) => mem.get(k) ?? null,
    setItem: async (k: string, v: string) => void mem.set(k, v),
    removeItem: async (k: string) => void mem.delete(k),
  };
  return { __esModule: true, default: store, Storage: store };
});

const ZWJ = '\u200D';

describe('tajweed pieces stay joined', () => {
  it('adds joiners where the letters on both sides of a cut join', () => {
    // ٱلرَّحِيمِ: cut after لـ (dual-joining) before رَّ (right-joining) → both sides get a joiner
    const word = 'ٱلرَّحِيمِ';
    const cut = word.indexOf('ر');
    const pieces = bridgeJoins(tajweedPieces(word, 0, decodeRuns(`${cut}.2.0`)));
    expect(pieces[0].text.endsWith(ZWJ)).toBe(true);
    expect(pieces[1].text.startsWith(ZWJ)).toBe(true);
    expect(pieces.map((p) => p.text).join('').replace(/\u200D/g, '')).toBe(word);
  });

  it('adds none after a letter that does not join forward (alef, raa, waw, dal)', () => {
    const word = 'وَرَدُوا';
    const cut = word.indexOf('د');
    const pieces = bridgeJoins(tajweedPieces(word, 0, decodeRuns(`${cut}.2.0`)));
    // the piece before the cut ends with رَ, which never joins to the next letter
    expect(pieces[0].text.includes(ZWJ)).toBe(false);
  });
});

describe('sisters: period days', () => {
  const periods = [
    { start: '2026-11-01', end: '2026-11-06' },
    { start: '2026-11-29', end: '2026-12-05' },
    { start: '2026-12-27', end: null },
  ];
  it('finds the period going on and its days', () => {
    expect(activePeriod(normalise(periods), '2026-12-28')?.start).toBe('2026-12-27');
    expect(activePeriod(normalise(periods), '2026-12-20')).toBeNull();
    expect(periodDates({ start: '2026-12-27', end: null }, '2026-12-29')).toEqual(['2026-12-27', '2026-12-28', '2026-12-29']);
  });
  it('averages length and cycle from her own history and predicts', () => {
    const a = averages(periods);
    expect(a.length).toBe(7); // 6 and 7 days → 6.5 rounds to 7
    expect(a.cycle).toBe(28);
    const p = predictions(periods, '2026-12-28');
    expect(p.day).toBe(2);
    expect(p.expectedEnd).toBe('2027-01-02');
    expect(p.nextStart).toBe('2027-01-24');
  });
  it('merges overlapping entries', () => {
    expect(normalise([{ start: '2026-12-01', end: '2026-12-07' }, { start: '2026-12-03', end: null }])).toHaveLength(1);
  });
});

describe('streaks pause over excused days', () => {
  const days = new Set(['2026-12-01', '2026-12-02', '2026-12-06', '2026-12-07']);
  const paused = new Set(['2026-12-03', '2026-12-04', '2026-12-05']);
  it('carries the current streak across without counting the paused days', () => {
    expect(currentStreak(days, '2026-12-07')).toBe(2);
    expect(currentStreak(days, '2026-12-07', paused)).toBe(4);
    expect(bestStreak(days, paused)).toBe(4);
    expect(bestStreak(days)).toBe(2);
  });
});

describe('rest-day score', () => {
  it('leaves prayers out on an excused day', () => {
    expect(dayScore({ prayers: 0, goalsDone: 0, goalsScheduled: 3, excused: true })).toBeNull();
    expect(dayScore({ prayers: 0, goalsDone: 3, goalsScheduled: 3, excused: true })).toBe(1);
    expect(dayScore({ prayers: 0, goalsDone: 3, goalsScheduled: 3 })).toBe(0.5);
  });
});

describe('room for glyph ink', () => {
  it('gives Nastaliq room above and below its line box, and none to Hafs at its line height', () => {
    const u = inkRoom('urdu', 14, Math.round(14 * 1.9));
    expect(u.top).toBeGreaterThan(5);
    expect(u.bottom).toBeGreaterThan(5);
    expect(inkRoom('hafs', 24, Math.round(24 * 1.95))).toEqual({ top: 0, bottom: 0 });
  });
});

describe('texts in three languages', () => {
  it('has a rule text for every tajweed colour', () => {
    for (const s of TAJWEED_SCHEMES) {
      expect(TAJWEED_RULES[s.id]).toHaveLength(s.legend.length);
      for (const r of TAJWEED_RULES[s.id]) for (const l of ['en', 'ur', 'ar'] as const) expect(r[l].length).toBeGreaterThan(10);
    }
  });
  it('has every friend message and privacy section in every language', () => {
    for (const m of FRIEND_MESSAGES) for (const l of ['en', 'ur', 'ar'] as const) expect(m.text[l].length).toBeGreaterThan(10);
    for (const p of PRIVACY) for (const l of ['en', 'ur', 'ar'] as const) expect(p.body[l].length).toBeGreaterThan(10);
  });
  it('builds WhatsApp links with the number digits only', () => {
    expect(whatsappUrl('Salam & hi', '+92 300-1234567')).toBe('https://wa.me/923001234567?text=Salam%20%26%20hi');
    expect(whatsappUrl('x')).toBe('https://wa.me/?text=x');
  });
});
