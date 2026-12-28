import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { dailyIndex, ayahOfTheDay } from '@/core/dailyContent';
import { activePeriod, normalise, predictions } from '@/core/cycle';
import { debtLeft, isFastingWhiteDay, isForbiddenFastDay, specialFast } from '@/core/fasting';
import { gregorianKeyToHijri } from '@/core/hijri';
import { computePrayerDay, PRAYERS, type PrayerDay, type PrayerName } from '@/core/prayer';
import { naflTimes, parseReminder, resolveReminder } from '@/core/planner';
import { getHifzToday, getSurahGoalsToday } from '@/data/repositories/hifzRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { goalDoneToday, isPlanDay } from '@/core/hifzGoals';
import { getDayProgress, isScheduled, listGoals, SETTINGS_REMINDER } from '@/data/repositories/plannerRepository';
import { isHifzDay } from '@/core/hifz';
import { addDays, formatTime, parseHHMM, toDateKey, weekdayOfKey, zonedDateTime, type DateKey } from '@/core/time';
import { getVoice, getVoices } from '@/config/sounds';
import { HADITH } from '@/data/content';
import { friendMessage } from '@/data/friendMessages';
import i18n, { intlLocale, setLanguage } from '@/i18n';
import { readSettingsSync, useSettings, type SettingsState } from '@/stores/settingsStore';

/**
 * Local notification scheduling (no push, no server). Prayer alerts are scheduled a few days ahead
 * with exact alarms and re-planned whenever the app opens, settings change, or the periodic background
 * task runs — so they keep working after reboots and while the app is closed.
 */

const CH = {
  silent: 'azan-silent',
  reminder: 'prayer-reminder',
  content: 'daily-content',
  ramadan: 'ramadan',
  goals: 'goals',
  general: 'general',
} as const;

export const azanChannel = (voiceId: string) => `azan-${voiceId}`;

let channelsReady = false;

export async function setupNotificationChannels() {
  if (Platform.OS !== 'android' || channelsReady) return;
  const t = i18n.t.bind(i18n);
  const common: Partial<Notifications.NotificationChannelInput> = {
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    enableVibrate: true,
    showBadge: false,
  };
  await Notifications.setNotificationChannelGroupAsync?.('prayers', { name: t('notif.groupPrayers') }).catch(() => undefined);
  for (const v of getVoices()) {
    await Notifications.setNotificationChannelAsync(azanChannel(v.id), {
      ...common,
      name: `${t('notif.channelAzan')} · ${v.label ?? t(`voices.${v.labelKey}`)}`,
      importance: Notifications.AndroidImportance.MAX,
      sound: v.file ?? 'default',
      vibrationPattern: [0, 400, 250, 400],
      groupId: 'prayers',
      audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    });
  }
  await Notifications.setNotificationChannelAsync(CH.silent, {
    ...common,
    name: t('notif.channelSilent'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: null,
    vibrationPattern: [0, 250, 200, 250],
    groupId: 'prayers',
  });
  await Notifications.setNotificationChannelAsync(CH.reminder, {
    ...common,
    name: t('notif.channelReminder'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'reminder_chime.wav',
    groupId: 'prayers',
  });
  await Notifications.setNotificationChannelAsync(CH.content, {
    ...common,
    name: t('notif.channelContent'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'reminder_chime.wav',
  });
  await Notifications.setNotificationChannelAsync(CH.ramadan, {
    ...common,
    name: t('notif.channelRamadan'),
    importance: Notifications.AndroidImportance.HIGH,
    sound: 'reminder_chime.wav',
  });
  await Notifications.setNotificationChannelAsync(CH.goals, {
    ...common,
    name: t('notif.channelGoals'),
    importance: Notifications.AndroidImportance.DEFAULT,
    sound: 'reminder_chime.wav',
  });
  await Notifications.setNotificationChannelAsync(CH.general, {
    ...common,
    name: t('notif.channelGeneral'),
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  channelsReady = true;
}

export async function setupNotificationCategories() {
  const t = i18n.t.bind(i18n);
  await Notifications.setNotificationCategoryAsync('prayer', [
    { identifier: 'prayed', buttonTitle: t('notif.actionPrayed'), options: { opensAppToForeground: true } },
    { identifier: 'snooze', buttonTitle: t('notif.actionSnooze'), options: { opensAppToForeground: false } },
  ]).catch(() => undefined);
}

export function configureForegroundPresentation() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? 'granted' : p.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<boolean> {
  const p = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false, allowCriticalAlerts: false },
  });
  return p.granted;
}

export async function exactAlarmsAllowed(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const r = await Notifications.getExactAlarmPermissionsAsync();
    return r.granted;
  } catch {
    return true;
  }
}

export async function requestExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  try {
    const r = await Notifications.requestExactAlarmPermissionsAsync();
    return r.granted;
  } catch {
    return false;
  }
}

// ───────────────────────────── planning

export interface Planned {
  id: string;
  date: Date;
  priority: number; // lower = more important (kept first under the iOS 64 limit)
  title: string;
  body: string;
  channel: string;
  sound?: string | boolean;
  data: Record<string, unknown>;
  category?: string;
  alarm?: boolean;
}

/** Fasts still owed from My fasts (vows, expiations, other, and Ramadan days added by hand). */
function owedFastCount(): number {
  const f = useSettings.getState().fasts;
  if (!f) return 0;
  return f.debts.reduce((sum, d) => sum + debtLeft(d), 0) + Math.max(0, f.extraQada ?? 0);
}

type PlanSettings = Pick<SettingsState, 'location' | 'prayer' | 'notifications' | 'language' | 'time24h' | 'hijriAdjustment'>;

export function plannedPrayerNotifications(s: PlanSettings, now: Date, days: number): Planned[] {
  const loc = s.location!;
  const t = i18n.t.bind(i18n);
  const n = s.notifications;
  const fmt = (d: Date) => formatTime(d, { timeZone: loc.timeZone, locale: intlLocale(s.language), hour12: !s.time24h });
  const out: Planned[] = [];
  const today = toDateKey(now, loc.timeZone);
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i);
    const day = computePrayerDay(key, loc, s.prayer);
    for (const p of PRAYERS) {
      const cfg = n.perPrayer[p];
      if (!cfg || cfg.mode === 'off') continue;
      const time = day[p];
      const name = p === 'dhuhr' && day.isFriday ? t('prayers.jumuah') : t(`prayers.${p}`);
      if (time > now) {
        const voice = getVoice(p === 'fajr' ? n.fajrVoice : n.voice);
        const channel = cfg.mode === 'azan' ? azanChannel(voice.id) : cfg.mode === 'silent' ? CH.silent : CH.reminder;
        out.push({
          id: `prayer-${key}-${p}`,
          date: time,
          priority: 0,
          title: t('notif.prayerTitle', { prayer: name, time: fmt(time) }),
          body: p === 'fajr' ? t('notif.prayerBodyFajr') : t('notif.prayerBody', { prayer: name, city: loc.city }),
          channel,
          sound: cfg.mode === 'azan' ? (voice.file ?? true) : cfg.mode === 'notify' ? 'reminder_chime.wav' : false,
          data: { type: 'prayer', prayer: p, date: key, mode: cfg.mode },
          category: 'prayer',
          alarm: n.alarmClockMode,
        });
      }
      if (cfg.before > 0) {
        const pre = new Date(time.getTime() - cfg.before * 60000);
        if (pre > now) {
          out.push({
            id: `pre-${key}-${p}`,
            date: pre,
            priority: 2,
            title: t('notif.beforeTitle', { prayer: name, minutes: cfg.before }),
            body: t('notif.beforeBody', { prayer: name, time: fmt(time) }),
            channel: CH.reminder,
            sound: 'reminder_chime.wav',
            data: { type: 'prayer-pre', prayer: p, date: key },
          });
        }
      }
    }
    if (n.sunrise && day.sunrise > now) {
      out.push({
        id: `sunrise-${key}`,
        date: day.sunrise,
        priority: 3,
        title: t('notif.sunriseTitle', { time: fmt(day.sunrise) }),
        body: t('notif.sunriseBody'),
        channel: CH.reminder,
        sound: 'reminder_chime.wav',
        data: { type: 'sunrise', date: key },
      });
    }
    addContentForDay(out, s, key, day, now);
  }
  return out;
}

function addContentForDay(out: Planned[], s: PlanSettings, key: DateKey, day: PrayerDay, now: Date) {
  const t = i18n.t.bind(i18n);
  const n = s.notifications;
  const tz = s.location!.timeZone;
  const push = (p: Planned) => {
    if (p.date > now) out.push(p);
  };
  if (n.morningAdhkar.enabled) {
    push({
      id: `adhkar-m-${key}`,
      date: new Date(day.fajr.getTime() + n.morningAdhkar.minutesAfterFajr * 60000),
      priority: 4,
      title: t('notif.morningAdhkarTitle'),
      body: t('notif.morningAdhkarBody'),
      channel: CH.content,
      data: { type: 'adhkar', category: 'morning' },
    });
  }
  if (n.eveningAdhkar.enabled) {
    push({
      id: `adhkar-e-${key}`,
      date: new Date(day.asr.getTime() + n.eveningAdhkar.minutesAfterAsr * 60000),
      priority: 4,
      title: t('notif.eveningAdhkarTitle'),
      body: t('notif.eveningAdhkarBody'),
      channel: CH.content,
      data: { type: 'adhkar', category: 'evening' },
    });
  }
  const ayahTime = parseHHMM(n.dailyAyah.time);
  if (n.dailyAyah.enabled && ayahTime) {
    const [surah, ayah] = ayahOfTheDay(key);
    push({
      id: `ayah-${key}`,
      date: zonedDateTime(key, ayahTime.h, ayahTime.m, tz),
      priority: 5,
      title: t('notif.ayahTitle'),
      body: t('notif.ayahBody', { ref: `${surah}:${ayah}` }),
      channel: CH.content,
      data: { type: 'ayah', surah, ayah },
    });
  }
  const hadithTime = parseHHMM(n.dailyHadith.time);
  if (n.dailyHadith.enabled && hadithTime) {
    push({
      id: `hadith-${key}`,
      date: zonedDateTime(key, hadithTime.h, hadithTime.m, tz),
      priority: 5,
      title: t('notif.hadithTitle'),
      body: t('notif.hadithBody'),
      channel: CH.content,
      data: { type: 'hadith', index: dailyIndex(key, HADITH.length) },
    });
  }
  const weekday = weekdayOfKey(key);
  if (n.kahfFriday && weekday === 5) {
    push({
      id: `kahf-${key}`,
      date: new Date(day.sunrise.getTime() + 90 * 60000),
      priority: 4,
      title: t('notif.kahfTitle'),
      body: t('notif.kahfBody'),
      channel: CH.content,
      data: { type: 'surah', surah: 18 },
    });
  }
  {
    // The evening before a fast: special days first (Ashura, Arafah…), then Mondays, Thursdays and white days.
    // Never for Ramadan (it has its own alerts), the two Eids or the days of tashreeq.
    const tomorrow = addDays(key, 1);
    const tw = weekdayOfKey(tomorrow);
    const hijriTomorrow = gregorianKeyToHijri(tomorrow, s.hijriAdjustment);
    const special = n.specialFasts ? specialFast(hijriTomorrow) : null;
    const routine = n.sunnahFasts ? (tw === 1 ? t('notif.fastMonday') : tw === 4 ? t('notif.fastThursday') : isFastingWhiteDay(hijriTomorrow) ? t('notif.fastWhiteDay') : null) : null;
    if ((special || routine) && hijriTomorrow.month !== 9 && !isForbiddenFastDay(hijriTomorrow)) {
      const owed = n.owedFastNudge ? owedFastCount() : 0;
      const body: string = special ? String(t(`fasts.special.${special}Body` as 'fasts.special.ashuraBody')) : (routine as string);
      push({
        id: `fast-${key}`,
        date: new Date(day.isha.getTime() + 30 * 60000),
        priority: special ? 3 : 4,
        title: special ? String(t(`fasts.special.${special}` as 'fasts.special.ashura')) : t('notif.fastTitle'),
        body: owed ? `${body} ${t('fasts.owedNudge', { count: owed })}` : body,
        channel: CH.content,
        data: { type: 'fasts' },
      });
    }
  }
  const hijri = gregorianKeyToHijri(key, s.hijriAdjustment);
  if (hijri.month === 9) {
    const fmt = (d: Date) => formatTime(d, { timeZone: tz, locale: intlLocale(s.language), hour12: !s.time24h });
    if (n.ramadan.sehri) {
      push({
        id: `sehri-${key}`,
        date: new Date(day.fajr.getTime() - n.ramadan.sehriMinutesBefore * 60000),
        priority: 1,
        title: t('notif.sehriTitle'),
        body: t('notif.sehriBody', { minutes: n.ramadan.sehriMinutesBefore, time: fmt(day.fajr) }),
        channel: CH.ramadan,
        data: { type: 'ramadan' },
      });
    }
    if (n.ramadan.iftar) {
      push({
        id: `iftar-${key}`,
        date: new Date(day.maghrib.getTime() - n.ramadan.iftarMinutesBefore * 60000),
        priority: 1,
        title: t('notif.iftarTitle'),
        body: t('notif.iftarBody', { minutes: n.ramadan.iftarMinutesBefore, time: fmt(day.maghrib) }),
        channel: CH.ramadan,
        data: { type: 'ramadan' },
      });
    }
  }
  if (n.lastThird) {
    push({
      id: `tahajjud-${key}`,
      date: day.lastThird,
      priority: 6,
      title: t('notif.tahajjudTitle'),
      body: t('notif.tahajjudBody'),
      channel: CH.content,
      data: { type: 'prayer-tab' },
    });
  }
  const nafl = naflTimes(day);
  const fmt = (d: Date) => formatTime(d, { timeZone: tz, locale: intlLocale(s.language), hour12: !s.time24h });
  if (n.ishraq) {
    push({ id: `ishraq-${key}`, date: nafl.ishraq.start, priority: 6, title: t('notif.ishraqTitle'), body: t('notif.ishraqBody'), channel: CH.content, data: { type: 'prayer-tab' } });
  }
  if (n.chasht) {
    push({ id: `chasht-${key}`, date: nafl.chasht.start, priority: 6, title: t('notif.chashtTitle'), body: t('notif.chashtBody', { time: fmt(nafl.chasht.end ?? day.dhuhr) }), channel: CH.content, data: { type: 'prayer-tab' } });
  }
  if (n.awwabin) {
    push({ id: `awwabin-${key}`, date: nafl.awwabin.start, priority: 6, title: t('notif.awwabinTitle'), body: t('notif.awwabinBody'), channel: CH.content, data: { type: 'prayer-tab' } });
  }
}

/** A daily hifz reminder at the plan's time on hifz days (unless today's hifz is done), and one per surah plan. */
/** On the day her period is expected to end: a gentle note about ghusl and marking it as ended. */
export function cycleReminders(s: PlanSettings, now: Date): Planned[] {
  const st = useSettings.getState();
  if (!s.location || st.profile.gender !== 'female' || !st.cycle.remindEnd) return [];
  const tz = s.location.timeZone;
  const today = toDateKey(now, tz);
  const periods = normalise(st.cycle.periods);
  const active = activePeriod(periods, today);
  if (!active || active.end) return [];
  const end = predictions(periods, today).expectedEnd;
  if (!end || end < today) return [];
  const day = computePrayerDay(end, s.location, s.prayer);
  const date = new Date(day.dhuhr.getTime() - 60 * 60_000);
  if (date <= now) return [];
  const t = i18n.t.bind(i18n);
  return [{ id: `cycle-end-${end}`, date, priority: 6, title: t('cycle.notifTitle'), body: t('cycle.notifBody'), channel: CH.reminder, data: { type: 'cycle' } }];
}

/** Qaza prayers: one gentle reminder each evening after Isha while prayers are still owed (if turned on). */
export async function qazaReminders(s: PlanSettings, now: Date, days: number): Promise<Planned[]> {
  const q = useSettings.getState().qaza;
  if (!s.location || !q?.reminder) return [];
  const { getMissedCounts } = await import('@/data/repositories/prayerRepository');
  const { qazaOwed, totalOwed } = await import('@/core/qaza');
  const owed = totalOwed(qazaOwed(await getMissedCounts().catch(() => ({})), q), q);
  if (!owed) return [];
  const t = i18n.t.bind(i18n);
  const today = toDateKey(now, s.location.timeZone);
  const out: Planned[] = [];
  for (let i = 0; i < days; i++) {
    const key = addDays(today, i);
    const day = computePrayerDay(key, s.location, s.prayer);
    const date = new Date(day.isha.getTime() + 45 * 60_000);
    if (date <= now) continue;
    out.push({ id: `qaza-${key}`, date, priority: 5, title: t('qaza.notifTitle'), body: t('qaza.notifBody', { count: owed }), channel: CH.reminder, data: { type: 'qaza' } });
  }
  return out;
}

/** Weekly nudges to remind a friend: the notification opens the message ready to send. */
export function friendReminders(s: PlanSettings, now: Date, days: number): Planned[] {
  const friends = useSettings.getState().friends ?? [];
  if (!s.location || !friends.length) return [];
  const tz = s.location.timeZone;
  const today = toDateKey(now, tz);
  const t = i18n.t.bind(i18n);
  const lang = s.language === 'ur' ? 'ur' : s.language === 'ar' ? 'ar' : 'en';
  const out: Planned[] = [];
  for (const f of friends) {
    for (const r of f.reminders) {
      const [hh, mm] = r.time.split(':').map(Number);
      for (let i = 0; i < days; i++) {
        const key = addDays(today, i);
        if (!r.days.includes(weekdayOfKey(key))) continue;
        const date = zonedDateTime(key, hh, mm, tz);
        if (date <= now) continue;
        out.push({
          id: `friend-${f.id}-${r.id}-${key}`,
          date,
          priority: 7,
          title: t('friends.notifTitle', { name: f.name }),
          body: friendMessage(r.template).text[lang],
          channel: CH.reminder,
          data: { type: 'friend', friend: f.id, tpl: r.template },
        });
      }
    }
  }
  return out;
}

export async function hifzReminders(s: PlanSettings, now: Date, days: number): Promise<Planned[]> {
  const { hifz: plan, hifzGoals: goals = [], mushafLayout: layout } = useSettings.getState();
  if (!s.location) return [];
  const t = i18n.t.bind(i18n);
  const out: Planned[] = [];
  const tz = s.location.timeZone;
  const today = toDateKey(now, tz);
  const spec = plan.enabled ? parseReminder(plan.reminder) : null;
  if (spec) {
    try {
      const d = await getHifzToday(plan, layout, today);
      const doneToday = (!d.sabaq || d.sabaq.done) && d.sabqi.every((p) => p.done) && d.manzil.every((p) => p.done);
      for (let i = 0; i < days; i++) {
        const key = addDays(today, i);
        if (!isHifzDay(plan, weekdayOfKey(key))) continue;
        if (i === 0 && doneToday) continue;
        const date = resolveReminder(spec, key, tz, computePrayerDay(key, s.location, s.prayer));
        if (!date || date <= now) continue;
        out.push({ id: `hifz-${key}`, date, priority: 5, title: t('notif.hifzTitle'), body: t('notif.hifzBody'), channel: CH.goals, data: { type: 'hifz' } });
      }
    } catch {
      // reminders are best effort
    }
  }
  const withReminder = goals.filter((g) => parseReminder(g.reminder));
  if (withReminder.length) {
    try {
      const [states, surahs] = await Promise.all([getSurahGoalsToday(withReminder, today), getSurahs()]);
      for (const g of withReminder) {
        const st = states.get(g.id);
        if (!st || st.status === 'finished') continue;
        const gspec = parseReminder(g.reminder)!;
        const name = surahs[g.surah - 1]?.nameTranslit ?? String(g.surah);
        for (let i = 0; i < days; i++) {
          const key = addDays(today, i);
          if (key < g.start || !isPlanDay(g.days, key)) continue;
          if (i === 0 && goalDoneToday(st)) continue;
          const date = resolveReminder(gspec, key, tz, computePrayerDay(key, s.location, s.prayer));
          if (!date || date <= now) continue;
          out.push({ id: `hifzgoal-${g.id}-${key}`, date, priority: 5, title: t('notif.hifzGoalTitle', { surah: name }), body: t('notif.hifzGoalBody'), channel: CH.goals, data: { type: 'hifz' } });
        }
      }
    } catch {
      // reminders are best effort
    }
  }
  return out;
}

export async function goalReminders(s: PlanSettings, now: Date, days: number): Promise<Planned[]> {
  if (!s.notifications.goalReminders || !s.location) return [];
  const t = i18n.t.bind(i18n);
  try {
    // Nafl prayers whose reminder is switched on in the prayer settings are announced there, not twice.
    const naflOn: Partial<Record<string, boolean>> = { tahajjud: s.notifications.lastThird, ishraq: s.notifications.ishraq, duha: s.notifications.chasht, awwabin: s.notifications.awwabin };
    const goals = (await listGoals()).filter((g) => g.reminder && !(g.builtin && SETTINGS_REMINDER[g.builtin]) && !(g.kind === 'nafl' && g.meta.prayer && naflOn[g.meta.prayer]));
    const tz = s.location.timeZone;
    const today = toDateKey(now, tz);
    const todayProgress = await getDayProgress(today);
    const out: Planned[] = [];
    for (let i = 0; i < days; i++) {
      const key = addDays(today, i);
      const day = computePrayerDay(key, s.location, s.prayer);
      for (const g of goals) {
        const spec = parseReminder(g.reminder);
        if (!spec || !isScheduled(g, key)) continue;
        // Don't nag about something already done today (or a weekly/monthly target already reached).
        if (i === 0 && todayProgress.find((p) => p.goal.id === g.id)?.done) continue;
        const date = resolveReminder(spec, key, tz, day);
        if (!date || date <= now) continue;
        const title = g.builtin ? t(`goals.builtin.${g.builtin}` as 'goals.builtin.quran', { defaultValue: g.title }) : g.title;
        out.push({
          id: `goal-${g.id}-${key}`,
          date,
          priority: 5,
          title: t('notif.goalTitle', { goal: title }),
          body: g.kind === 'surah' || g.kind === 'surahPlan' || g.kind === 'khatm' ? t('notif.goalBodyQuran') : g.kind === 'nafl' ? t('notif.goalBodyNafl') : t('notif.goalBody'),
          channel: CH.goals,
          data: { type: 'goal', goalId: g.id, kind: g.kind, surah: g.meta.surah },
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

let scheduling: Promise<number> | null = null;

/** Re-plans every local notification. Safe to call often; concurrent calls share one run. */
export function rescheduleAll(reason = 'manual'): Promise<number> {
  if (Platform.OS === 'web') return Promise.resolve(0);
  if (!scheduling) {
    scheduling = doReschedule(reason).finally(() => {
      scheduling = null;
    });
  }
  return scheduling;
}

async function doReschedule(_reason: string): Promise<number> {
  const live = useSettings.getState();
  const s: PlanSettings = live.hydrated ? live : { ...live, ...(readSettingsSync() as PlanSettings) };
  setLanguage(s.language);
  await setupNotificationChannels();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!s.notifications?.enabled || !s.location) return 0;
  const perm = await Notifications.getPermissionsAsync();
  if (!perm.granted) return 0;

  const now = new Date();
  const horizon = Platform.OS === 'ios' ? 4 : 7;
  let planned = [
    ...plannedPrayerNotifications(s, now, horizon),
    ...(await goalReminders(s, now, Math.min(horizon, 3))),
    ...(await hifzReminders(s, now, Math.min(horizon, 3))),
    ...cycleReminders(s, now),
    ...friendReminders(s, now, horizon),
    ...(await qazaReminders(s, now, Math.min(horizon, 3))),
  ];
  // A sister's period: no Azan or prayer reminders until it is expected to end (her choice in My cycle).
  const { azanPausedUntil } = await import('./cycle');
  const pausedUntil = azanPausedUntil(toDateKey(now, s.location.timeZone));
  if (pausedUntil) {
    planned = planned.filter((p) => !(['prayer', 'prayer-pre'].includes(String(p.data.type)) && toDateKey(p.date, s.location!.timeZone) <= pausedUntil));
  }
  planned.sort((a, b) => a.priority - b.priority || a.date.getTime() - b.date.getTime());
  if (Platform.OS === 'ios') planned = planned.slice(0, 60);
  planned.sort((a, b) => a.date.getTime() - b.date.getTime());

  let count = 0;
  for (const p of planned) {
    try {
      await Notifications.scheduleNotificationAsync({
        identifier: p.id,
        content: {
          title: p.title,
          body: p.body,
          data: p.data,
          sound: p.sound === undefined ? 'reminder_chime.wav' : p.sound,
          categoryIdentifier: p.category,
          priority: Notifications.AndroidNotificationPriority.MAX,
          interruptionLevel: p.priority === 0 ? 'timeSensitive' : 'active',
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: p.date,
          channelId: p.channel,
          delivery: p.alarm ? 'alarmClock' : 'bestEffort',
        },
      });
      count++;
    } catch {
      // one bad entry must not stop the rest
    }
  }
  // Re-planning cleared every scheduled alert, including the next lock-screen verse.
  const { scheduleNextHourlyAyah } = await import('./hourlyAyah');
  await scheduleNextHourlyAyah(now);
  const { scheduleNextLockPrayers } = await import('./lockPrayers');
  await scheduleNextLockPrayers(now);
  return count;
}

export async function sendTestNotification(voiceId: string) {
  await setupNotificationChannels();
  const t = i18n.t.bind(i18n);
  const voice = getVoice(voiceId);
  await Notifications.scheduleNotificationAsync({
    content: { title: t('notif.testTitle'), body: t('notif.testBody'), sound: voice.file ?? true, data: { type: 'test' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3, channelId: azanChannel(voice.id) },
  });
}

export async function snoozePrayer(prayer: PrayerName, minutes = 10) {
  const t = i18n.t.bind(i18n);
  await Notifications.scheduleNotificationAsync({
    content: { title: t('notif.snoozeTitle', { prayer: t(`prayers.${prayer}`) }), body: t('notif.snoozeBody'), data: { type: 'prayer-pre', prayer }, sound: 'reminder_chime.wav' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: minutes * 60, channelId: CH.reminder },
  });
}

// ───────────────────────────── responses

export function routeForNotification(data: Record<string, unknown> | undefined) {
  switch (data?.type) {
    case 'prayer':
    case 'prayer-pre':
    case 'sunrise':
    case 'prayer-tab':
      return '/(tabs)/prayer';
    case 'ayah':
      return `/quran/${data.surah}?ayah=${data.ayah}`;
    case 'surah':
      return `/quran/${data.surah}`;
    case 'hadith':
      return '/hadith';
    case 'adhkar':
      return `/adhkar/${data.category ?? 'morning'}`;
    case 'goal':
      if (data.kind === 'surah' && data.surah) return `/quran/${data.surah}`;
      if (data.kind === 'khatm') return '/khatm';
      return '/(tabs)/progress';
    case 'ramadan':
      return '/ramadan';
    case 'hifz':
      return '/hifz';
    case 'cycle':
      return '/cycle';
    case 'fasts':
      return '/fasts';
    case 'qaza':
      return '/qaza';
    case 'friend':
      return `/friends?send=${String(data.friend)}&tpl=${String(data.tpl)}`;
    default:
      return null;
  }
}

export async function handleNotificationResponse(resp: Notifications.NotificationResponse) {
  const data = resp.notification.request.content.data as Record<string, unknown> | undefined;
  if (resp.actionIdentifier === 'prayed' && data?.prayer && data?.date) {
    const { setPrayerStatus } = await import('@/data/repositories/prayerRepository');
    await setPrayerStatus(String(data.date), data.prayer as PrayerName, 'ontime');
  } else if (resp.actionIdentifier === 'snooze' && data?.prayer) {
    await snoozePrayer(data.prayer as PrayerName);
    return;
  }
  const route = routeForNotification(data);
  if (route) router.push(route as never);
}
