import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { computePrayerDay, getNextPrayer, PRAYERS } from '@/core/prayer';
import { formatTime, toDateKey } from '@/core/time';
import i18n, { intlLocale } from '@/i18n';
import { readSettingsSync, useSettings, type SettingsState } from '@/stores/settingsStore';

/**
 * "Prayer times on the lock screen": one quiet notification (always the same identifier, so each update replaces
 * the previous one) with the next prayer and today's five times. Unlike a widget it shows on every phone's lock
 * screen. It is refreshed when the app opens, by the hourly background task, and by an update pre-scheduled for
 * the moment the next prayer begins.
 */
export const LOCK_PRAYERS_ID = 'lock-prayers';
export const LOCK_PRAYERS_CHANNEL = 'lock-prayers';

let channelReady = false;
async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(LOCK_PRAYERS_CHANNEL, {
    name: i18n.t('lockPrayers.channel'),
    importance: Notifications.AndroidImportance.LOW,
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

/** What the notification says at a given moment (null without a location). */
export function lockPrayersContent(at: Date, s: Partial<SettingsState>): { title: string; body: string; next: Date } | null {
  if (!s.location || !s.prayer) return null;
  const tz = s.location.timeZone;
  const next = getNextPrayer(at, tz, s.location, s.prayer, false);
  const day = computePrayerDay(next.dayOfNext === toDateKey(at, tz) ? toDateKey(at, tz) : next.dayOfNext, s.location, s.prayer);
  const fmt = (d: Date) => formatTime(d, { timeZone: tz, locale: intlLocale(s.language ?? 'en'), hour12: !s.time24h });
  const name = (p: string) => (p === 'dhuhr' && day.isFriday ? i18n.t('prayers.jumuah') : i18n.t(`prayers.${p}` as 'prayers.fajr'));
  return {
    title: i18n.t('lockPrayers.title', { prayer: name(next.name), time: fmt(next.time) }),
    body: PRAYERS.map((p) => `${name(p)} ${fmt(day[p])}`).join('  ·  '),
    next: next.time,
  };
}

function toRequest(c: { title: string; body: string }): Notifications.NotificationContentInput {
  return {
    title: c.title,
    body: c.body,
    data: { type: 'prayer-tab', lockPrayers: true },
    sound: false,
    sticky: false,
    autoDismiss: false,
    priority: Notifications.AndroidNotificationPriority.LOW,
    interruptionLevel: 'passive',
  };
}

/** Shows the current next-prayer card now and schedules its update for when that prayer begins. */
export async function refreshLockPrayers(): Promise<void> {
  if (Platform.OS === 'web') return;
  const s = settings();
  if (!s.notifications?.lockPrayers) return;
  try {
    const perm = await Notifications.getPermissionsAsync();
    if (!perm.granted) return;
    await ensureChannel();
    const now = new Date();
    const current = lockPrayersContent(now, s);
    if (!current) return;
    await Notifications.scheduleNotificationAsync({ identifier: LOCK_PRAYERS_ID, content: toRequest(current), trigger: Platform.OS === 'android' ? { channelId: LOCK_PRAYERS_CHANNEL } : null });
    await scheduleNextLockPrayers(now);
  } catch {
    // non-critical
  }
}

/** Pre-schedules the update for the moment the next prayer begins (re-done after every full re-plan). */
export async function scheduleNextLockPrayers(now = new Date()): Promise<void> {
  if (Platform.OS === 'web') return;
  const s = settings();
  if (!s.notifications?.lockPrayers) return;
  try {
    await ensureChannel();
    const current = lockPrayersContent(now, s);
    if (!current) return;
    const at = new Date(current.next.getTime() + 30000);
    const then = lockPrayersContent(at, s);
    if (!then) return;
    // Same identifier as the visible one: it replaces the card instead of stacking.
    await Notifications.scheduleNotificationAsync({
      identifier: LOCK_PRAYERS_ID,
      content: toRequest(then),
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: LOCK_PRAYERS_CHANNEL },
    });
  } catch {
    // non-critical
  }
}

export async function clearLockPrayers(): Promise<void> {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(LOCK_PRAYERS_ID).catch(() => undefined);
  await Notifications.dismissNotificationAsync(LOCK_PRAYERS_ID).catch(() => undefined);
}
