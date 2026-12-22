// jest.mock calls below are hoisted above these imports by babel-jest.
import { computePrayerDay, DEFAULT_PRAYER_SETTINGS } from '@/core/prayer';
import { plannedPrayerNotifications } from '@/services/notifications';
import { DEFAULT_NOTIFICATIONS, type NotificationSettings, type SavedLocation } from '@/stores/settingsStore';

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
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn() } }));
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

function plan(notifications: Partial<NotificationSettings>, now: Date, days = 2) {
  return plannedPrayerNotifications(
    {
      location: karachi,
      prayer,
      notifications: { ...DEFAULT_NOTIFICATIONS, ...notifications },
      language: 'en',
      time24h: false,
      hijriAdjustment: 0,
    },
    now,
    days,
  );
}

describe('notification planner', () => {
  // 05:00 local time on Thursday 24 December 2026 (before Fajr).
  const now = new Date(Date.UTC(2026, 11, 24, 0, 0));

  it('schedules each of the five prayers per day, only in the future, with unique ids', () => {
    const items = plan({}, now, 2);
    const prayers = items.filter((p) => p.data.type === 'prayer');
    expect(prayers).toHaveLength(10);
    expect(items.every((p) => p.date.getTime() > now.getTime())).toBe(true);
    expect(new Set(items.map((p) => p.id)).size).toBe(items.length);
    const day = computePrayerDay('2026-12-24', karachi, prayer);
    expect(prayers.find((p) => p.id === 'prayer-2026-12-24-asr')?.date.getTime()).toBe(day.asr.getTime());
  });

  it('uses the Fajr voice for Fajr and the main voice otherwise', () => {
    const items = plan({}, now, 1);
    expect(items.find((p) => p.id === 'prayer-2026-12-24-fajr')?.channel).toBe('azan-adhan_dawn');
    expect(items.find((p) => p.id === 'prayer-2026-12-24-maghrib')?.channel).toBe('azan-adhan_emerald');
  });

  it("calls Friday's Dhuhr Jumu'ah and adds the Surah al-Kahf reminder", () => {
    const items = plan({}, now, 2);
    expect(items.find((p) => p.id === 'prayer-2026-12-25-dhuhr')?.title).toMatch(/Jumu/);
    expect(items.find((p) => p.id === 'prayer-2026-12-24-dhuhr')?.title).toMatch(/Dhuhr/);
    expect(items.some((p) => p.id === 'kahf-2026-12-25')).toBe(true);
  });

  it('respects per-prayer modes and pre-prayer reminders', () => {
    const items = plan(
      {
        perPrayer: {
          ...DEFAULT_NOTIFICATIONS.perPrayer,
          isha: { mode: 'off', before: 0 },
          asr: { mode: 'silent', before: 15 },
        },
      },
      now,
      1,
    );
    expect(items.some((p) => p.id === 'prayer-2026-12-24-isha')).toBe(false);
    expect(items.find((p) => p.id === 'prayer-2026-12-24-asr')?.channel).toBe('azan-silent');
    const pre = items.find((p) => p.id === 'pre-2026-12-24-asr');
    const asr = items.find((p) => p.id === 'prayer-2026-12-24-asr');
    expect(pre && asr && (asr.date.getTime() - pre.date.getTime()) / 60000).toBe(15);
  });

  it('adds Sehri and Iftar reminders only during Ramadan', () => {
    const outside = plan({}, now, 3);
    expect(outside.some((p) => p.id.startsWith('sehri-'))).toBe(false);
    const inRamadan = plan({}, new Date(Date.UTC(2027, 1, 14, 18, 0)), 2); // 23:00 local, 7 Ramadan 1448
    expect(inRamadan.some((p) => p.id === 'sehri-2027-02-15')).toBe(true);
    const iftar = inRamadan.find((p) => p.id === 'iftar-2027-02-15');
    const day = computePrayerDay('2027-02-15', karachi, prayer);
    expect(iftar && (day.maghrib.getTime() - iftar.date.getTime()) / 60000).toBe(10);
  });

  it('schedules the daily Ayah at the chosen local time', () => {
    const items = plan({ dailyAyah: { enabled: true, time: '07:30' } }, now, 1);
    expect(items.find((p) => p.id === 'ayah-2026-12-24')?.date.toISOString()).toBe('2026-12-24T02:30:00.000Z');
  });
});
