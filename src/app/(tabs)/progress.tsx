import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PrayerTracker } from '@/components/prayer';
import { Screen } from '@/components/Screen';
import { shareText } from '@/components/islamic';
import { BarChart, Button, Card, EmptyState, Icon, IconButton, ProgressBar, ProgressRing, Row, SectionHeader, Segmented, StatTile, Text, type IconName } from '@/components/ui';
import { evaluateBadges } from '@/core/achievements';
import { addDays, formatGregorian, formatMonthYear, keyToUtcNoon, parseDateKey, weekdayOfKey } from '@/core/time';
import { HifzTodayCard } from '@/components/hifz';
import { GoalRow, KhatmCard } from '@/components/planner';
import { DAY_SLOTS, type DaySlot } from '@/core/planner';
import { getHifzToday } from '@/data/repositories/hifzRepository';
import { getDayProgress } from '@/data/repositories/plannerRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { getDayLog } from '@/data/repositories/prayerRepository';
import { getAchievementStats, getDaySummaries, getPeriodReport, getStreaks, monthBounds } from '@/data/repositories/statsRepository';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { useAsync, useNow } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

type View_ = 'today' | 'week' | 'month';

function Heatmap({ days, month, year }: { days: { date: string; prayers: number }[]; month: number; year: number }) {
  const { colors } = useTheme();
  const { t, lang } = useT();
  const { from } = monthBounds(year, month);
  const lead = weekdayOfKey(from);
  const map = new Map(days.map((d) => [d.date, d.prayers]));
  const total = parseDateKey(addDays(monthBounds(year, month).to, 0)).day;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(from, i))];
  const shade = (n: number) => (n >= 5 ? colors.primary : n >= 3 ? colors.primary + 'AA' : n >= 1 ? colors.primary + '55' : colors.surfaceContainerHighest);
  const weekdays = Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-01', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' }));
  return (
    <View accessibilityLabel={t('stats.heatmapA11y')}>
      <Row gap={4} style={{ marginBottom: 4 }}>
        {weekdays.map((w, i) => (
          <Text key={i} variant="caption" color="onSurfaceVariant" align="center" style={{ flex: 1 }} numberOfLines={1}>
            {w}
          </Text>
        ))}
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => (
          <View key={i} style={{ width: `${100 / 7}%`, padding: 2 }}>
            {d ? (
              <View style={{ aspectRatio: 1, borderRadius: 8, backgroundColor: shade(map.get(d) ?? 0), alignItems: 'center', justifyContent: 'center' }}>
                <Text variant="caption" script="latin" color={(map.get(d) ?? 0) >= 3 ? colors.onPrimary : colors.onSurfaceVariant}>
                  {parseDateKey(d).day}
                </Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

export default function ProgressScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const pt = usePrayerTimes(60_000);
  const now = useNow(60_000);
  const today = pt.todayKey;
  const [view, setView] = useState<View_>('today');
  const { year, month } = parseDateKey(today);

  const progress = useAsync(() => getDayProgress(today), [today]);
  const surahList = useAsync(getSurahs, []);
  const surahs = useMemo(() => new Map((surahList.data ?? []).map((x) => [x.id, x])), [surahList.data]);
  const log = useAsync(() => getDayLog(today), [today]);
  const streaks = useAsync(() => getStreaks(today), [today]);
  const week = useAsync(() => getDaySummaries(addDays(today, -6), today), [today]);
  const monthReport = useAsync(() => getPeriodReport(monthBounds(year, month).from, monthBounds(year, month).to, today), [today, year, month]);
  const badges = useAsync(async () => evaluateBadges(await getAchievementStats(today)), [today]);
  const hifzPlan = useSettings((s) => s.hifz);
  const layout = useSettings((s) => s.mushafLayout);
  const hifzDay = useAsync(async () => (hifzPlan.enabled ? getHifzToday(hifzPlan, layout, today) : null), [hifzPlan, layout, today]);

  const all = progress.data ?? [];
  const daily = all.filter((p) => p.goal.period === 'daily' && p.goal.kind !== 'khatm');
  const periodic = all.filter((p) => p.goal.period !== 'daily');
  const plans = all.filter((p) => p.goal.kind === 'khatm');
  const scheduled = all.filter((p) => p.scheduled && p.goal.period === 'daily');
  const bySlot = DAY_SLOTS.map((slot) => ({ slot, items: daily.filter((p) => p.slot === slot) })).filter((x) => x.items.length);
  const slotIcon: Record<DaySlot, IconName> = { morning: 'weather-sunset-up', day: 'white-balance-sunny', evening: 'weather-sunset-down', night: 'weather-night', anytime: 'clock-outline' };
  const done = scheduled.filter((p) => p.done).length;
  const wk = week.data ?? [];
  const dayLabel = (d: string) => formatGregorian(keyToUtcNoon(d), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' });
  const nextBadges = useMemo(() => (badges.data ?? []).filter((b) => !b.unlocked).sort((a, b) => b.progress - a.progress).slice(0, 3), [badges.data]);
  const unlockedCount = (badges.data ?? []).filter((b) => b.unlocked).length;

  const shareReport = () => {
    const r = monthReport.data;
    if (!r) return;
    void shareText(
      t('stats.shareText', {
        month: formatMonthYear(r.from, intlLocale(lang)),
        prayers: r.prayersPrayed,
        possible: r.prayersPossible,
        pages: r.quranPages,
        dhikr: r.dhikr,
        fasts: r.fasts,
      }),
    );
  };

  return (
    <Screen
      tab
      title={t('progress.title')}
      subtitle={pt.hijriText}
      actions={
        <>
          <IconButton icon="trophy-outline" label={t('features.achievements')} onPress={() => router.push('/achievements')} />
          <IconButton icon="format-list-checks" label={t('planner.manage')} onPress={() => router.push('/routine')} />
        </>
      }
    >
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'today', label: t('progress.today') },
          { value: 'week', label: t('progress.week') },
          { value: 'month', label: t('progress.month') },
        ]}
      />

      {view === 'today' ? (
        <>
          <Card>
            <Row gap={spacing.lg}>
              <ProgressRing progress={scheduled.length ? done / scheduled.length : 0} size={92} stroke={9} color={colors.gold}>
                <Text variant="title" weight="heavy" script="latin">{`${done}/${scheduled.length}`}</Text>
              </ProgressRing>
              <View style={{ flex: 1, gap: 6 }}>
                <Text variant="title">{done === scheduled.length && scheduled.length ? t('progress.allDone') : t('progress.keepGoing')}</Text>
                <Text variant="bodySmall" color="onSurfaceVariant">
                  {t('progress.summary', { done, total: scheduled.length })}
                </Text>
              </View>
            </Row>
            <View style={{ marginTop: spacing.lg }}>
              <PrayerTracker day={pt.today} log={log.data ?? {}} date={today} today={today} now={now} />
            </View>
          </Card>

          <Row gap={spacing.sm}>
            <StatTile icon="fire" value={String(streaks.data?.prayer.current ?? 0)} label={t('stats.prayerStreak')} tint={colors.gold} compact />
            <StatTile icon="book-open-variant" value={String(streaks.data?.quran.current ?? 0)} label={t('stats.quranStreak')} tint={colors.primary} compact />
            <StatTile icon="shield-sun-outline" value={String(streaks.data?.adhkar.current ?? 0)} label={t('stats.adhkarStreak')} tint={colors.tertiary} compact />
          </Row>

          {hifzDay.data ? <HifzTodayCard day={hifzDay.data} /> : null}
          {plans.map((p) => (
            <KhatmCard key={p.goal.id} p={p} />
          ))}
          {plans.length === 0 ? (
            <Card variant="filled" onPress={() => router.push('/khatm')}>
              <Row gap={12}>
                <Icon name="calendar-check-outline" color="primary" />
                <View style={{ flex: 1 }}>
                  <Text variant="subtitle">{t('khatm.setUp')}</Text>
                  <Text variant="caption" color="onSurfaceVariant">
                    {t('khatm.setUpHint')}
                  </Text>
                </View>
                <Icon name="chevron-right" />
              </Row>
            </Card>
          ) : null}

          <SectionHeader title={t('planner.todayRoutine')} action={t('planner.manage')} onAction={() => router.push('/routine')} />
          {all.length === 0 ? (
            <EmptyState icon="target" title={t('goals.empty')} action={t('planner.manage')} onAction={() => router.push('/routine')} />
          ) : (
            bySlot.map(({ slot, items }) => (
              <View key={slot} style={{ gap: spacing.sm }}>
                <Row gap={6} style={{ marginTop: spacing.xs }}>
                  <Icon name={slotIcon[slot]} size={16} color="onSurfaceVariant" />
                  <Text variant="label" color="onSurfaceVariant">
                    {t(`planner.slot.${slot}` as 'planner.slot.morning')}
                  </Text>
                </Row>
                {items.map((p) => (
                  <GoalRow key={p.goal.id} p={p} today={today} surahs={surahs} />
                ))}
              </View>
            ))
          )}

          {periodic.length ? (
            <>
              <SectionHeader title={t('planner.longerGoals')} />
              {periodic.map((p) => (
                <GoalRow key={p.goal.id} p={p} today={today} surahs={surahs} />
              ))}
            </>
          ) : null}
          <Button label={t('planner.addHabit')} icon="plus" variant="outlined" onPress={() => router.push('/routine')} />

          <SectionHeader title={t('progress.nextBadges', { count: unlockedCount })} action={t('common.seeAll')} onAction={() => router.push('/achievements')} />
          <Row gap={spacing.sm}>
            {nextBadges.map((b) => (
              <Card key={b.id} variant="filled" padding={spacing.md} style={{ flex: 1, alignItems: 'center', gap: 6 }} onPress={() => router.push('/achievements')}>
                <ProgressRing progress={b.progress} size={54} stroke={5} color={colors.gold}>
                  <Icon name={b.icon as IconName} size={22} color="secondary" />
                </ProgressRing>
                <Text variant="caption" align="center" numberOfLines={2}>
                  {t(`badges.${b.id}.title` as 'badges.first-prayer.title')}
                </Text>
              </Card>
            ))}
          </Row>
        </>
      ) : view === 'week' ? (
        <>
          <Card>
            <Text variant="subtitle">{t('stats.prayersPerDay')}</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={wk.map((d) => ({ label: dayLabel(d.date), value: d.prayers }))} max={5} highlightLast />
            </View>
          </Card>
          <Card>
            <Text variant="subtitle">{t('stats.quranPerDay')}</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={wk.map((d) => ({ label: dayLabel(d.date), value: d.quranPages }))} color={colors.secondary} highlightLast />
            </View>
          </Card>
          <Card>
            <Text variant="subtitle">{t('stats.dhikrPerDay')}</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={wk.map((d) => ({ label: dayLabel(d.date), value: d.dhikr }))} color={colors.tertiary} highlightLast />
            </View>
          </Card>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="mosque" value={`${wk.reduce((n, d) => n + d.prayers, 0)}/35`} label={t('stats.prayersWeek')} />
            <StatTile icon="account-group" value={String(wk.reduce((n, d) => n + d.jamaah, 0))} label={t('stats.jamaah')} tint={colors.success} />
          </Row>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="target" value={`${Math.round((wk.reduce((n, d) => n + d.goalsDone, 0) / Math.max(1, wk.reduce((n, d) => n + d.goalsScheduled, 0))) * 100)}%`} label={t('stats.goalCompletion')} tint={colors.gold} />
            <StatTile icon="weather-sunset" value={String(wk.reduce((n, d) => n + d.adhkar, 0))} label={t('stats.adhkarSessions')} tint={colors.tertiary} />
          </Row>
        </>
      ) : (
        <>
          <Card>
            <Row justify="space-between" style={{ marginBottom: spacing.md }}>
              <Text variant="subtitle">{formatMonthYear(monthBounds(year, month).from, intlLocale(lang))}</Text>
              <Pressable onPress={() => router.push('/report')} accessibilityRole="button">
                <Text variant="label" color="primary">
                  {t('stats.fullReport')}
                </Text>
              </Pressable>
            </Row>
            <Heatmap days={monthReport.data?.days ?? []} month={month} year={year} />
            <Row gap={6} style={{ marginTop: spacing.md }} justify="center">
              <Text variant="caption" color="onSurfaceVariant">{t('stats.less')}</Text>
              {[colors.surfaceContainerHighest, colors.primary + '55', colors.primary + 'AA', colors.primary].map((c, i) => (
                <View key={i} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: c }} />
              ))}
              <Text variant="caption" color="onSurfaceVariant">{t('stats.more')}</Text>
            </Row>
          </Card>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="percent" value={`${Math.round((monthReport.data?.prayerRate ?? 0) * 100)}%`} label={t('stats.prayerRate')} />
            <StatTile icon="book-open-page-variant" value={String(monthReport.data?.quranPages ?? 0)} label={t('stats.pagesRead')} tint={colors.secondary} />
          </Row>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="counter" value={String(monthReport.data?.dhikr ?? 0)} label={t('stats.dhikrCount')} tint={colors.tertiary} />
            <StatTile icon="star-circle-outline" value={String(monthReport.data?.perfectDays ?? 0)} label={t('stats.perfectDays')} tint={colors.gold} />
          </Row>
          <Card variant="filled">
            <Row gap={10}>
              <Icon name="chart-timeline-variant-shimmer" color="primary" />
              <View style={{ flex: 1 }}>
                <Text variant="subtitle">{t('stats.goalCompletion')}</Text>
                <View style={{ marginTop: 6 }}>
                  <ProgressBar progress={monthReport.data?.goalCompletion ?? 0} color={colors.gold} />
                </View>
              </View>
              <Text variant="title" script="latin">{`${Math.round((monthReport.data?.goalCompletion ?? 0) * 100)}%`}</Text>
            </Row>
          </Card>
          <Button label={t('stats.shareMonth')} icon="share-variant" variant="tonal" onPress={shareReport} />
        </>
      )}
      <View style={{ height: radius.md }} />
    </Screen>
  );
}
