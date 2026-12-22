import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { ayahOfTheHour, localHourNumber } from '@/core/dailyContent';
import { getAyah, getSurah } from '@/data/repositories/quranRepository';
import i18n from '@/i18n';
import { effectiveTranslation, readSettingsSync, useSettings, type SettingsState } from '@/stores/settingsStore';

/**
 * "Hourly Ayah" on the lock screen: one quiet notification (same identifier, so each new verse replaces the
 * previous one) showing a verse and its translation. It is refreshed when the app opens, by the periodic
 * background task (about hourly while this is on) and by a notification pre-scheduled for the next full hour.
 */
export const HOURLY_ID = 'hourly-ayah';
export const HOURLY_CHANNEL = 'hourly-ayah';

let channelReady = false;
async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(HOURLY_CHANNEL, {
    name: i18n.t('notif.channelHourly'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: null,
    enableVibrate: false,
    vibrationPattern: null,
    showBadge: false,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  channelReady = true;
}

function settings(): Partial<SettingsState> {
  const live = useSettings.getState();
  return live.hydrated ? live : { ...live, ...(readSettingsSync() ?? {}) };
}

async function contentFor(at: Date): Promise<Notifications.NotificationContentInput | null> {
  const s = settings();
  const [surah, ayah] = ayahOfTheHour(at, s.location?.timeZone);
  const [a, meta] = await Promise.all([getAyah(surah, ayah), getSurah(surah)]);
  if (!a) return null;
  const tr = effectiveTranslation(s.translation ?? 'auto', s.language ?? 'en');
  const translation = tr === 'ur' ? a.ur : tr === 'en' ? a.en : '';
  const name = s.language === 'en' ? meta?.nameTranslit : meta?.nameAr;
  return {
    title: i18n.t('notif.hourlyTitle', { surah: name ?? '', ref: `${surah}:${ayah}` }),
    body: translation ? `${a.text}\n${translation}` : a.text,
    data: { type: 'ayah', surah, ayah, hourly: true },
    sound: false,
    sticky: false,
    autoDismiss: false,
    priority: Notifications.AndroidNotificationPriority.DEFAULT,
    interruptionLevel: 'passive',
  };
}

/** Shows the verse for the current hour now and schedules the next one for the top of the next hour. */
export async function refreshHourlyAyah(): Promise<void> {
  if (Platform.OS === 'web') return;
  const s = settings();
  if (!s.notifications?.hourlyAyah) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await ensureChannel();
    const now = new Date();
    const current = await contentFor(now);
    if (current) await Notifications.scheduleNotificationAsync({ identifier: HOURLY_ID, content: current, trigger: Platform.OS === 'android' ? { channelId: HOURLY_CHANNEL } : null });
    await scheduleNextHourlyAyah(now);
  } catch {
    // non-critical
  }
}

/** Pre-schedules the next hour's verse (called after every full re-plan, which clears scheduled alerts). */
export async function scheduleNextHourlyAyah(now = new Date()): Promise<void> {
  if (Platform.OS === 'web') return;
  const s = settings();
  if (!s.notifications?.hourlyAyah) return;
  try {
    await ensureChannel();
    const nextHourStart = (localHourNumber(now, s.location?.timeZone) + 1) * 3600000;
    const localNowMs = localHourNumber(now, s.location?.timeZone) * 3600000 + (now.getTime() % 3600000);
    const at = new Date(now.getTime() + (nextHourStart - localNowMs) + 5000);
    const next = await contentFor(at);
    if (!next) return;
    // Same identifier as the visible one: when it fires it replaces the previous verse instead of stacking.
    await Notifications.scheduleNotificationAsync({
      identifier: HOURLY_ID,
      content: next,
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: HOURLY_CHANNEL },
    });
  } catch {
    // non-critical
  }
}

/** Removes the lock-screen verse (when the setting is turned off). */
export async function clearHourlyAyah(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(HOURLY_ID).catch(() => undefined);
  await Notifications.dismissNotificationAsync(HOURLY_ID).catch(() => undefined);
}
