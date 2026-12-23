import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Icon, IconButton, ProgressBar, ProgressRing, Row, Text, type IconName } from '@/components/ui';
import { parseReminder, type ReminderSpec } from '@/core/planner';
import { formatTime, localizeDigits, type DateKey } from '@/core/time';
import type { Goal, GoalProgress } from '@/data/repositories/plannerRepository';
import type { Surah } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { GOAL_TINTS, radius, spacing } from '@/theme/tokens';
import { addGoalProgress, logFast, recordSurahRead } from '@/viewmodels/actions';

type TFn = ReturnType<typeof useT>['t'];

/** Display name of a goal: built-ins are translated, user goals keep their own title. */
export function goalTitle(goal: Goal, t: TFn): string {
  return goal.builtin ? t(`goals.builtin.${goal.builtin}` as 'goals.builtin.quran', { defaultValue: goal.title }) : goal.title;
}

export function useGoalTint(goal: Goal) {
  const { colors, dark } = useTheme();
  return GOAL_TINTS[goal.color]?.[dark ? 'dark' : 'light'] ?? colors.primary;
}

/** "After Fajr + 20 min", "06:30", "Last third of the night" … */
export function reminderLabel(spec: ReminderSpec | null, t: TFn, lang: string, time24h: boolean): string | null {
  if (!spec) return null;
  if (spec.anchor === 'time') {
    const [h, m] = (spec.time ?? '00:00').split(':').map(Number);
    const d = new Date(Date.UTC(2020, 0, 1, h, m));
    return formatTime(d, { timeZone: 'UTC', locale: intlLocale(lang as 'en'), hour12: !time24h });
  }
  const anchor = t(`planner.anchor.${spec.anchor}` as 'planner.anchor.fajr');
  if (!spec.offset) return anchor;
  return t(spec.offset > 0 ? 'planner.afterAnchor' : 'planner.beforeAnchor', { anchor, minutes: Math.abs(spec.offset) });
}

/** One line under the goal title explaining today's state. */
function subtitleFor(p: GoalProgress, t: TFn, lang: string, surahs: Map<number, Surah>): string {
  const g = p.goal;
  const unit = (n: number) => t(`goals.count.${g.unit}` as 'goals.count.times', { count: n });
  if (p.surahPlan) {
    const sp = p.surahPlan;
    const range = sp.pages.length ? (sp.pages.length > 1 ? `${sp.pages[0]}–${sp.pages[sp.pages.length - 1]}` : `${sp.pages[0]}`) : '';
    return t('planner.surahPlanToday', { day: sp.cycleDay, days: g.meta.days ?? 7, pages: localizeDigits(range, lang as 'en'), read: p.value, total: p.target });
  }
  if (g.period !== 'daily') {
    return t(`planner.periodProgress.${g.period}` as 'planner.periodProgress.weekly', { value: p.value, target: unit(p.target) });
  }
  switch (g.kind) {
    case 'surah': {
      const s = g.meta.surah ? surahs.get(g.meta.surah) : undefined;
      return p.done ? t('planner.surahDone') : s ? t('planner.surahInfo', { ayahs: s.ayahCount }) : '';
    }
    case 'nafl':
    case 'charity':
    case 'fasting':
      return p.done ? t('planner.doneToday') : t('planner.tapToMark');
    case 'adhkar':
      return p.done ? t('planner.doneToday') : t('planner.openToRead');
    default:
      return `${p.value} / ${unit(p.target)}${g.kind !== 'custom' ? ' · ' + t('goals.autoTracked') : ''}`;
  }
}

/** A tick-box style goal: done once a day. */
export const isBinary = (g: Goal) =>
  g.period === 'daily' && (g.kind === 'nafl' || g.kind === 'surah' || g.kind === 'fasting' || g.kind === 'charity' || (g.kind === 'adhkar' && !!g.meta.category) || (g.kind === 'custom' && g.target === 1));

export function openGoal(g: Goal, p?: GoalProgress) {
  switch (g.kind) {
    case 'salah':
      return router.push('/prayer');
    case 'adhkar':
      return router.push(g.meta.category ? `/adhkar/${g.meta.category}` : '/adhkar');
    case 'surah':
      return g.meta.surah ? router.push(`/quran/${g.meta.surah}`) : undefined;
    case 'surahPlan': {
      const next = p?.surahPlan?.pages.find((pg) => !p.surahPlan?.readPages.includes(pg)) ?? p?.surahPlan?.pages[0];
      return router.push({ pathname: '/mushaf', params: next ? { page: String(next) } : {} });
    }
    case 'khatm':
      return router.push('/khatm');
    case 'quran':
      return router.push('/quran');
    case 'dhikr':
      return router.push('/tasbeeh');
    case 'fasting':
      return router.push('/ramadan');
    default:
      return router.push({ pathname: '/goal-editor', params: { id: g.id } });
  }
}

/** Ticks a tick-box goal done (or undoes a manual tick); adhkar open their reading screen instead. */
export function toggleGoal(p: GoalProgress, today: DateKey) {
  const g = p.goal;
  if (g.kind === 'surah' && g.meta.surah) return void recordSurahRead(g.meta.surah, today, !p.done);
  if (g.kind === 'fasting' && !p.done) return void logFast(today, 'voluntary', 'fasted', today);
  if (g.kind === 'adhkar' && !p.done) return openGoal(g, p);
  if (p.done) {
    if (p.manualToday > 0) void addGoalProgress(g, today, -p.manualToday, today);
    return;
  }
  void addGoalProgress(g, today, Math.max(1, p.target - p.value), today);
}

/** Counted goals that take +1 taps. */
export const hasStepper = (g: Goal) => !isBinary(g) && (g.kind === 'custom' || g.kind === 'quran' || g.kind === 'surahPlan' || g.kind === 'charity');

export function GoalRow({ p, today, surahs }: { p: GoalProgress; today: DateKey; surahs: Map<number, Surah> }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const time24h = useSettings((s) => s.time24h);
  const g = p.goal;
  const tint = useGoalTint(g);
  const title = goalTitle(g, t);
  const binary = isBinary(g);
  const reminder = reminderLabel(parseReminder(g.reminder), t, lang, time24h);

  const toggle = () => toggleGoal(p, today);
  const stepper = hasStepper(g);

  return (
    <Card padding={spacing.md} style={{ gap: spacing.sm, opacity: p.scheduled ? 1 : 0.55 }} onPress={() => openGoal(g, p)} accessibilityLabel={title}>
      <Row gap={12}>
        <View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: tint + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={g.icon as IconName} size={22} color={tint} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="subtitle" numberOfLines={1}>
            {title}
          </Text>
          <Text variant="caption" color="onSurfaceVariant" numberOfLines={2}>
            {subtitleFor(p, t, lang, surahs)}
            {reminder ? `  ·  ⏰ ${reminder}` : ''}
          </Text>
        </View>
        {binary ? (
          <IconButton
            icon={p.done ? 'check-circle' : 'checkbox-blank-circle-outline'}
            size={42}
            color={p.done ? colors.success : colors.outline}
            label={p.done ? t('planner.markUndone', { goal: title }) : t('planner.markDone', { goal: title })}
            onPress={toggle}
          />
        ) : stepper ? (
          <Row gap={0}>
            {p.manualToday > 0 ? <IconButton icon="minus" size={36} label={t('goals.remove1', { goal: title })} onPress={() => void addGoalProgress(g, today, -1, today)} /> : null}
            <IconButton icon="plus" size={38} variant="tonal" label={t('goals.add1', { goal: title })} onPress={() => void addGoalProgress(g, today, 1, today)} />
          </Row>
        ) : (
          <IconButton icon={p.done ? 'check-decagram' : 'chevron-right'} color={p.done ? colors.success : undefined} size={38} label={t('common.open')} onPress={() => openGoal(g, p)} />
        )}
      </Row>
      {!binary && p.target > 0 ? <ProgressBar progress={p.value / p.target} color={p.done ? colors.success : tint} height={6} /> : null}
    </Card>
  );
}

export function KhatmCard({ p }: { p: GoalProgress }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const k = p.khatm;
  if (!k) return null;
  const pct = k.position / k.totalPages;
  const paceTone = k.pace === 'behind' ? 'warning' : k.pace === 'ahead' ? 'success' : 'emerald';
  return (
    <Card onPress={() => router.push('/khatm')} style={{ gap: spacing.md }}>
      <Row gap={spacing.lg}>
        <ProgressRing progress={pct} size={78} stroke={8} color={colors.gold}>
          <Text variant="label" weight="heavy" script="latin">{`${Math.round(pct * 100)}%`}</Text>
        </ProgressRing>
        <View style={{ flex: 1, gap: 4 }}>
          <Row gap={8} justify="space-between">
            <Text variant="subtitle">{t('khatm.title')}</Text>
            <Badge label={t(`khatm.pace.${k.pace}` as 'khatm.pace.onTrack')} tone={paceTone} />
          </Row>
          {k.finished ? (
            <Text variant="bodySmall" color="success">
              {t('khatm.finished')}
            </Text>
          ) : (
            <>
              <Text variant="bodySmall">
                {k.todayTarget > 0
                  ? t('khatm.todayRange', { from: localizeDigits(String(k.todayFrom), lang), to: localizeDigits(String(k.todayTo), lang), count: k.todayTarget })
                  : t('khatm.notStarted')}
              </Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('khatm.statusLine', { read: k.readToday, days: k.daysLeft, position: k.position, total: k.totalPages })}
              </Text>
            </>
          )}
        </View>
      </Row>
      {!k.finished ? (
        <Row gap={spacing.sm}>
          <Button
            label={t('khatm.readNow')}
            icon="book-open-page-variant"
            size="sm"
            style={{ flex: 1 }}
            onPress={() => router.push({ pathname: '/mushaf', params: { page: String(Math.max(1, k.todayFrom || k.position + 1)) } })}
          />
          <Button label={t('khatm.logShort')} icon="notebook-edit-outline" size="sm" variant="tonal" style={{ flex: 1 }} onPress={() => router.push('/khatm')} />
        </Row>
      ) : null}
    </Card>
  );
}

/** A small GitHub-style year grid: one cell per day, coloured when the goal was completed. */
export function YearHeatmap({ days, color }: { days: { date: DateKey; level: number }[]; color: string }) {
  const { colors } = useTheme();
  const weeks: { date: DateKey; level: number }[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const shade = (l: number) => (l <= 0 ? colors.surfaceContainerHighest : l < 0.5 ? color + '55' : l < 1 ? color + 'AA' : color);
  return (
    <View style={{ flexDirection: 'row', gap: 2, direction: 'ltr' }}>
      {weeks.map((w, i) => (
        <View key={i} style={{ gap: 2, flex: 1 }}>
          {w.map((d) => (
            <View key={d.date} style={{ aspectRatio: 1, borderRadius: radius.xs / 3, backgroundColor: shade(d.level) }} />
          ))}
        </View>
      ))}
    </View>
  );
}
