import { toast } from '@/components/Toaster';
import type { PrayerName } from '@/core/prayer';
import type { DateKey } from '@/core/time';
import {
  addCharity,
  addTasbeehSession,
  markAdhkarComplete,
  setFast,
  type FastKind,
  type FastStatus,
} from '@/data/repositories/activityRepository';
import { addManualProgress, type Goal } from '@/data/repositories/plannerRepository';
import { setPrayerStatus, type PrayerStatus } from '@/data/repositories/prayerRepository';
import { markPageRead, markSurahRead, unmarkSurahRead } from '@/data/repositories/quranRepository';
import type { LayoutId } from '@/core/mushafLayout';
import { syncAchievements } from '@/data/repositories/statsRepository';
import i18n from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { refreshWidgetSnapshot } from '@/services/snapshot';
import { bumpData } from './common';

/**
 * Write-side of the view models. Every mutation updates the database, notifies observers,
 * refreshes widgets and checks for newly earned badges.
 */
async function afterWrite(opts: { reschedule?: boolean; today?: DateKey } = {}) {
  bumpData();
  void refreshWidgetSnapshot().catch(() => undefined);
  if (opts.reschedule) void rescheduleAll('goal-progress').catch(() => undefined);
  if (opts.today) {
    try {
      const { fresh } = await syncAchievements(opts.today);
      if (fresh.length) {
        const title = i18n.t(`badges.${fresh[0].id}.title` as 'badges.first-prayer.title');
        toast(i18n.t('badges.unlocked', { badge: title }), 'trophy');
        bumpData();
      }
    } catch {
      // badges are non-critical
    }
  }
}

export async function markPrayer(date: DateKey, prayer: PrayerName, status: PrayerStatus | null, today: DateKey) {
  await setPrayerStatus(date, prayer, status);
  await afterWrite({ reschedule: true, today });
}

export async function addGoalProgress(goal: Goal, date: DateKey, delta: number, today: DateKey) {
  if (goal.kind === 'charity' && delta > 0) await addCharity(date, 0);
  else await addManualProgress(goal.id, date, delta);
  await afterWrite({ reschedule: true, today });
}

export async function completeAdhkar(date: DateKey, category: string) {
  await markAdhkarComplete(date, category);
  await afterWrite({ reschedule: true, today: date });
}

export async function logFast(date: DateKey, kind: FastKind, status: FastStatus | null, today: DateKey) {
  await setFast(date, kind, status);
  await afterWrite({ today });
}

export async function logCharity(date: DateKey, amount: number, note?: string) {
  await addCharity(date, amount, note);
  await afterWrite({ reschedule: true, today: date });
}

export async function saveTasbeeh(dhikrId: string, count: number, target: number, date: DateKey) {
  await addTasbeehSession(dhikrId, count, target, date);
  await afterWrite({ today: date });
}

export async function recordPageRead(page: number, date: DateKey, layout: LayoutId = 15) {
  const r = await markPageRead(page, date, layout);
  if (r.khatm) toast(i18n.t('quran.khatmDone'), 'star-crescent');
  if (r.newToday || r.khatm) await afterWrite({ today: date });
  return r;
}

/** A whole surah was read (reached its last verse in the reader, or ticked in the planner). */
export async function recordSurahRead(surah: number, date: DateKey, read = true) {
  if (read) await markSurahRead(surah, date);
  else await unmarkSurahRead(surah, date);
  await afterWrite({ reschedule: true, today: date });
}
