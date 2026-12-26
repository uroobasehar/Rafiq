// jest.mock calls below are hoisted above these imports by babel-jest.
import { DEFAULT_PRAYER_SETTINGS } from '@/core/prayer';
import i18n from '@/i18n';
import { lockPrayersContent } from '@/services/lockPrayers';
import type { SavedLocation } from '@/stores/settingsStore';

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
jest.mock('expo-notifications', () => ({}));

const karachi: SavedLocation = {
  mode: 'manual',
  latitude: 24.8607,
  longitude: 67.0011,
  city: 'Karachi',
  country: 'Pakistan',
  iso2: 'PK',
  timeZone: 'Asia/Karachi',
  updatedAt: 0,
};
const prayer = { ...DEFAULT_PRAYER_SETTINGS, method: 'karachi' as const, madhab: 'hanafi' as const };

beforeAll(async () => {
  await i18n.changeLanguage('en');
});

describe('prayer times on the lock screen', () => {
  it('names the next prayer and lists the five prayers of the day', () => {
    // 10:00 in Karachi on a Saturday: Dhuhr is next.
    const at = new Date('2026-12-26T05:00:00Z');
    const c = lockPrayersContent(at, { location: karachi, prayer, language: 'en', time24h: false })!;
    expect(c.title).toMatch(/^Next: Dhuhr · \d{1,2}:\d{2}\s?PM$/);
    expect(c.body.split('  ·  ')).toHaveLength(5);
    expect(c.body).toContain('Fajr');
    expect(c.body).toContain('Isha');
    expect(c.next.getTime()).toBeGreaterThan(at.getTime());
  });

  it('says Jumuah on Friday and moves to tomorrow after Isha', () => {
    const friday = new Date('2026-12-25T05:00:00Z');
    expect(lockPrayersContent(friday, { location: karachi, prayer, language: 'en' })!.title).toContain("Jumu'ah");
    const late = new Date('2026-12-26T19:30:00Z'); // 00:30 on Sunday in Karachi
    const c = lockPrayersContent(late, { location: karachi, prayer, language: 'en' })!;
    expect(c.title).toContain('Fajr');
  });

  it('has nothing to show without a location', () => {
    expect(lockPrayersContent(new Date(), { prayer, language: 'en' })).toBeNull();
  });
});
