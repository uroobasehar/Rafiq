import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

/**
 * Battery-friendly periodic refresh (WorkManager on Android, BGTaskScheduler on iOS). It re-plans the
 * next days of prayer notifications and refreshes the home-screen widgets. The OS decides the exact
 * timing (at most every few hours), so prayer alerts themselves are always pre-scheduled exact alarms.
 */
export const REFRESH_TASK = 'rafiq-daily-refresh';

if (Platform.OS !== 'web') {
  TaskManager.defineTask(REFRESH_TASK, async () => {
    try {
      const Storage = (await import('expo-sqlite/kv-store')).default;
      const last = Number(Storage.getItemSync(LAST_FULL_KEY) ?? 0);
      // While the hourly verse is on the task runs about every hour; the full re-plan stays at most every ~5 h.
      if (Date.now() - last > 5 * 3600000) {
        const { rescheduleAll } = await import('./notifications');
        await rescheduleAll('background');
        Storage.setItemSync(LAST_FULL_KEY, String(Date.now()));
      }
      const { refreshHourlyAyah, refreshLockWallpaper } = await import('./hourlyAyah');
      const { refreshLockPrayers } = await import('./lockPrayers');
      const { updateAllWidgets } = await import('@/widgets/updateWidgets');
      await refreshHourlyAyah();
      await refreshLockWallpaper();
      await refreshLockPrayers();
      await updateAllWidgets();
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

const LAST_FULL_KEY = 'bg-last-full-refresh';
const INTERVAL_KEY = 'bg-interval';

/** Registers the periodic task: about hourly while the lock-screen verse is on, otherwise every ~6 hours. */
export async function registerBackgroundRefresh(hourly = false) {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    const Storage = (await import('expo-sqlite/kv-store')).default;
    const minutes = hourly ? 60 : 6 * 60;
    const registered = await TaskManager.isTaskRegisteredAsync(REFRESH_TASK);
    if (registered && Storage.getItemSync(INTERVAL_KEY) === String(minutes)) return;
    if (registered) await BackgroundTask.unregisterTaskAsync(REFRESH_TASK);
    await BackgroundTask.registerTaskAsync(REFRESH_TASK, { minimumInterval: minutes });
    Storage.setItemSync(INTERVAL_KEY, String(minutes));
  } catch {
    // background refresh is an optimisation; the app reschedules on every launch too
  }
}
