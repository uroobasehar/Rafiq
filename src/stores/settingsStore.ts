import { DEFAULT_QAZA, type QazaSettings } from '@/core/qaza';
import { DEFAULT_HIFZ_PLAN, type HifzPlan } from '@/core/hifz';
import type { SurahGoal } from '@/core/hifzGoals';
import type { Period } from '@/core/cycle';
import type { FastDebt } from '@/core/fasting';
import type { TajweedPref } from '@/core/tajweed';
import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { DEFAULT_PRAYER_SETTINGS, type PrayerName, type PrayerSettings } from '@/core/prayer';
import type { SchemeId } from '@/theme/schemes';

export type Language = 'en' | 'ar' | 'ur';
export type ThemePref = 'system' | 'light' | 'dark';
export type AzanMode = 'azan' | 'notify' | 'silent' | 'off';
export type QuranFont = 'hafs' | 'amiri';

/** A scanned Mushaf PDF the user imported or downloaded (the file lives in the app's documents folder). */
export interface Profile {
  name: string;
  gender: 'male' | 'female' | null;
  /** The setup question was shown (answered or skipped). */
  asked: boolean;
}

export interface CycleSettings {
  periods: Period[];
  /** No Azan or prayer reminders while a period is going on. */
  muteAzan: boolean;
  /** A gentle reminder on the day it is expected to end (ghusl, prayers resume). */
  remindEnd: boolean;
  /** Rest-day acts ticked per day (kept for the last few weeks). */
  dayChecks: Record<string, string[]>;
}

export interface FriendReminder {
  id: string;
  /** Message template key (see src/data/friendMessages.ts). */
  template: string;
  /** Days of the week, 0 = Sunday. */
  days: number[];
  /** "HH:MM", local time. */
  time: string;
}

export interface Friend {
  id: string;
  name: string;
  /** International number for WhatsApp (digits, optional +). Empty: pick the chat in WhatsApp. */
  phone: string;
  reminders: FriendReminder[];
}

export interface PdfMushaf {
  id: string;
  name: string;
  /** file:// URI of the PDF */
  file: string;
  pageCount: number;
  /** height / width of the first page */
  pageRatio: number;
  /** PDF page index (0-based) showing Mushaf page 1 */
  offset: number;
  /** printed layout the scan follows (15 or 16 lines), or null */
  layout: 15 | 16 | null;
  sizeBytes: number;
  addedAt: number;
  source: 'import' | 'download' | 'builtin';
  /** For the built-in PDF: which design it was copied from (a newer app copies it again). */
  version?: number;
  url?: string;
  /** PDF page index last open */
  lastIndex: number;
}
export type TranslationPref = 'auto' | 'en' | 'ur' | 'none';
/** Lines per Mushaf page: 15 = Madani (604 pages), 16 = Indo-Pak Taj Company (548 pages). */
export type MushafLayout = 15 | 16;
export type TafsirLang = 'auto' | 'ur' | 'en';

export interface SavedLocation {
  mode: 'gps' | 'manual';
  latitude: number;
  longitude: number;
  city: string;
  country: string;
  iso2: string;
  timeZone: string;
  updatedAt: number;
}

export interface PrayerNotifySettings {
  mode: AzanMode;
  /** Minutes before the prayer for a gentle heads-up (0 = none). */
  before: number;
}

export interface NotificationSettings {
  enabled: boolean;
  perPrayer: Record<PrayerName, PrayerNotifySettings>;
  voice: string; // sound id
  fajrVoice: string;
  /** Use AlarmManager.setAlarmClock (exact even in Doze; shows an alarm icon). */
  alarmClockMode: boolean;
  sunrise: boolean;
  dailyAyah: { enabled: boolean; time: string };
  dailyHadith: { enabled: boolean; time: string };
  morningAdhkar: { enabled: boolean; minutesAfterFajr: number };
  eveningAdhkar: { enabled: boolean; minutesAfterAsr: number };
  kahfFriday: boolean;
  sunnahFasts: boolean; // reminder the evening before Monday/Thursday & white days
  /** Reminder the evening before Tasu'a and Ashura, Arafah, the six of Shawwal and the start of Dhul Hijjah. */
  specialFasts: boolean;
  /** With those reminders, a word about the fasts still owed (My fasts). */
  owedFastNudge: boolean;
  ramadan: { sehri: boolean; sehriMinutesBefore: number; iftar: boolean; iftarMinutesBefore: number };
  goalReminders: boolean;
  lastThird: boolean;
  /** Nafl prayer reminders: Ishraq (≈20 min after sunrise), Chasht (mid-morning) and Awwabin (after Maghrib). */
  ishraq: boolean;
  chasht: boolean;
  awwabin: boolean;
  /** A quiet notification on the lock screen with a verse and its translation, refreshed about every hour. */
  hourlyAyah: boolean;
  /** The verse of the hour as the lock-screen wallpaper (Android; the home screen keeps its own). */
  lockWallpaper: boolean;
  /** Next prayer and today's times as a quiet lock-screen notification (works on every phone, unlike widgets). */
  lockPrayers: boolean;
}

export interface SettingsState {
  hydrated: boolean;
  onboarded: boolean;
  language: Language;
  theme: ThemePref;
  colorScheme: SchemeId;
  uiScale: number; // 0.9 .. 1.3
  arabicSize: number; // pt for Quran text
  translationSize: number; // pt
  quranFont: QuranFont;
  translation: TranslationPref;
  showTransliteration: boolean;
  time24h: boolean;
  hijriAdjustment: number; // -2..+2
  location: SavedLocation | null;
  prayer: PrayerSettings;
  notifications: NotificationSettings;
  reciter: string;
  audioRepeatAyah: number; // times each ayah plays (1 = no repeat)
  audioAutoScroll: boolean;
  keepScreenOn: boolean;
  tasbeehHaptics: boolean;
  tasbeehSound: boolean;
  lastRead: { surah: number; ayah: number; page: number; at: number } | null;
  mushafMode: 'page' | 'list';
  mushafLayout: MushafLayout;
  /** Ruku, quarter, juz, manzil and sajdah signs in the Mushaf margin. */
  mushafMarkers: boolean;
  /** Colour the tajweed rules in the Mushaf and the verse reader, after one printed mushaf's legend. */
  tajweed: TajweedPref;
  /** 'text' = the built-in line-by-line Mushaf, otherwise the id of a PDF Mushaf. */
  mushafSource: string;
  pdfMushafs: PdfMushaf[];
  /** Hifz plan: sabaq size, sabqi and manzil amounts, order and test options. */
  hifz: HifzPlan;
  /** Surah plans: memorise one surah at a set pace (alongside or instead of the main plan). */
  hifzGoals: SurahGoal[];
  /** Translation shown with the ayah and hadith of the day on Home ('auto' follows the app). */
  homeTranslation: 'auto' | 'en' | 'ur';
  /** Translation shown under adhkar and duas (EN | UR switch on each card). */
  duaTranslation: 'auto' | 'en' | 'ur';
  /** Translation on the lock-screen Ayah card widget ('auto' follows the ayah cards' default). */
  lockCardLang: 'auto' | 'en' | 'ur';
  /** How often the Ayah card shows a new verse. */
  lockCardEvery: 'hour' | 'day';
  /** The Ayah card's height in dp; 0 = the widget's whole height. */
  lockCardHeight: number;
  /** Asked once during setup; changeable in Settings. Used for greetings and the sisters' features. */
  profile: Profile;
  /** My fasts: Ramadan days owed from before the app's log, and vows, expiations and other fasts to keep. */
  fasts: { extraQada: number; debts: FastDebt[] };
  /** Qaza prayers: missed prayers added by hand, the ones made up, and the evening reminder. */
  qaza: QazaSettings;
  /** Sisters' period tracking: excused prayer days and gentle predictions. Stored only on this phone. */
  cycle: CycleSettings;
  /** Friends to remind (saved on this phone only) and the weekly nudges to remind them. */
  friends: Friend[];
  /** The PDF last read, so the Mushaf's PDF tab can return to it. */
  lastPdfSource: string | null;
  tafsirLang: TafsirLang;
  adsConsent: 'unknown' | 'granted' | 'denied';
  showAds: boolean;
  set: (patch: Partial<Omit<SettingsState, 'set' | 'update' | 'reset' | 'hydrated'>>) => void;
  update: <K extends keyof SettingsState>(key: K, fn: (v: SettingsState[K]) => SettingsState[K]) => void;
  reset: () => void;
}

const prayerNotify = (mode: AzanMode, before = 0): PrayerNotifySettings => ({ mode, before });

export const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  perPrayer: {
    fajr: prayerNotify('azan', 0),
    dhuhr: prayerNotify('azan', 0),
    asr: prayerNotify('azan', 0),
    maghrib: prayerNotify('azan', 0),
    isha: prayerNotify('azan', 0),
  },
  voice: 'adhan_emerald',
  fajrVoice: 'adhan_dawn',
  alarmClockMode: false,
  sunrise: false,
  dailyAyah: { enabled: true, time: '07:30' },
  dailyHadith: { enabled: false, time: '13:00' },
  morningAdhkar: { enabled: true, minutesAfterFajr: 20 },
  eveningAdhkar: { enabled: true, minutesAfterAsr: 30 },
  kahfFriday: true,
  sunnahFasts: false,
  specialFasts: true,
  owedFastNudge: true,
  ramadan: { sehri: true, sehriMinutesBefore: 30, iftar: true, iftarMinutesBefore: 10 },
  goalReminders: true,
  lastThird: false,
  ishraq: false,
  chasht: false,
  awwabin: false,
  hourlyAyah: false,
  lockWallpaper: false,
  lockPrayers: false,
};

const DEFAULTS = {
  onboarded: false,
  language: 'en' as Language,
  theme: 'system' as ThemePref,
  colorScheme: 'royal' as SchemeId,
  uiScale: 1,
  arabicSize: 28,
  translationSize: 16,
  quranFont: 'hafs' as QuranFont,
  translation: 'auto' as TranslationPref,
  showTransliteration: true,
  time24h: false,
  hijriAdjustment: 0,
  location: null as SavedLocation | null,
  prayer: DEFAULT_PRAYER_SETTINGS,
  notifications: DEFAULT_NOTIFICATIONS,
  reciter: 'alafasy',
  audioRepeatAyah: 1,
  audioAutoScroll: true,
  keepScreenOn: true,
  tasbeehHaptics: true,
  tasbeehSound: false,
  lastRead: null as SettingsState['lastRead'],
  mushafMode: 'page' as const,
  mushafLayout: 15 as MushafLayout,
  mushafMarkers: true,
  tajweed: 'off' as TajweedPref,
  mushafSource: 'text',
  pdfMushafs: [] as PdfMushaf[],
  hifz: DEFAULT_HIFZ_PLAN,
  hifzGoals: [] as SurahGoal[],
  homeTranslation: 'auto' as 'auto' | 'en' | 'ur',
  duaTranslation: 'auto' as 'auto' | 'en' | 'ur',
  lockCardLang: 'auto' as 'auto' | 'en' | 'ur',
  lockCardEvery: 'hour' as 'hour' | 'day',
  lockCardHeight: 0,
  profile: { name: '', gender: null, asked: false } as Profile,
  fasts: { extraQada: 0, debts: [] as FastDebt[] },
  qaza: DEFAULT_QAZA,
  cycle: { periods: [], muteAzan: true, remindEnd: true, dayChecks: {} } as CycleSettings,
  friends: [] as Friend[],
  lastPdfSource: null as string | null,
  tafsirLang: 'auto' as TafsirLang,
  adsConsent: 'unknown' as const,
  showAds: true,
};

export const SETTINGS_STORAGE_KEY = 'rafiq-settings';

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
      hydrated: false,
      set: (patch) => set(patch as Partial<SettingsState>),
      update: (key, fn) => set((s) => ({ [key]: fn(s[key]) }) as Partial<SettingsState>),
      reset: () => set({ ...DEFAULTS, onboarded: true }),
    }),
    {
      name: SETTINGS_STORAGE_KEY,
      version: 1,
      storage: createJSONStorage(() => Storage),
      partialize: ({ hydrated: _h, set: _s, update: _u, reset: _r, ...rest }) => rest,
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<SettingsState>;
        return {
          ...current,
          ...p,
          prayer: { ...DEFAULT_PRAYER_SETTINGS, ...p.prayer, adjustments: { ...DEFAULT_PRAYER_SETTINGS.adjustments, ...p.prayer?.adjustments } },
          notifications: {
            ...DEFAULT_NOTIFICATIONS,
            ...p.notifications,
            perPrayer: { ...DEFAULT_NOTIFICATIONS.perPrayer, ...p.notifications?.perPrayer },
            ramadan: { ...DEFAULT_NOTIFICATIONS.ramadan, ...p.notifications?.ramadan },
          },
          hifz: { ...DEFAULT_HIFZ_PLAN, ...p.hifz },
          qaza: { ...DEFAULT_QAZA, ...p.qaza },
        };
      },
      onRehydrateStorage: () => () => {
        useSettings.setState({ hydrated: true });
      },
    },
  ),
);

/** Synchronous read for headless contexts (widgets, background tasks) where React is not mounted. */
export function readSettingsSync(): Partial<SettingsState> | null {
  try {
    const raw = Storage.getItemSync(SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { state?: Partial<SettingsState> };
    return parsed.state ?? null;
  } catch {
    return null;
  }
}

export function effectiveTranslation(pref: TranslationPref, lang: Language): 'en' | 'ur' | 'none' {
  if (pref === 'auto') return lang === 'ur' ? 'ur' : lang === 'ar' ? 'none' : 'en';
  return pref;
}

/** Tafsir language: follows the app (Urdu for Urdu and Arabic users, English otherwise) unless chosen. */
export function effectiveTafsirLang(pref: TafsirLang, lang: Language): 'ur' | 'en' {
  if (pref !== 'auto') return pref;
  return lang === 'en' ? 'en' : 'ur';
}
