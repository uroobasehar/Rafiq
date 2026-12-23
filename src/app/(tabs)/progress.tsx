import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PrayerTracker } from '@/components/prayer';
import { Screen } from '@/components/Screen';
import { shareText } from '@/components/islamic';
import { BarChart, Button, Card, EmptyState, Icon, IconButton, ProgressBar, ProgressRing, Row, SectionHeader, Segmented, StatTile, Text, type IconName } from '@/components/ui';
import { evaluateBadges } from '@/core/achievements';
import { addDays, formatGregorian, formatMonthYear, keyToUtcNoon, parseDateKey } from '@/core/time';
import { HifzTodayCard } from '@/components/hifz';
import { GoalRow, KhatmCard } from '@/components/planner';
import { DayTiles, MonthScoreGrid, PeriodGoals, ScoreLegend, WeekStrip, YearScoreGrid } from '@/components/progressViz';
import { averageScore, fractionLevel, scoreLevel } from '@/core/dayScore';
import { goalDoneToday } from '@/core/hifzGoals';
import { DAY_SLOTS, periodRange, type DaySlot } from '@/core/planner';
import { getHifzToday, getSurahGoalsToday } from '@/data/repositories/hifzRepository';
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

type View_ = 'today' | 'week' | 'month' | 'year';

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
  const hifzGoals = useSettings((s) => s.hifzGoals);
  const hifzGoalDays = useAsync(() => getSurahGoalsToday(hifzGoals, today), [hifzGoals, today]);
  const todaySummary = useAsync(async () => (await getDaySummaries(today, today))[0], [today]);
  const weekRange = periodRange('weekly', today);
  const thisWeek = useAsync(() => getDaySummaries(weekRange.from, weekRange.to), [weekRange.from, weekRange.to, today]);
  const yearReport = useAsync(async () => (view === 'year' ? getPeriodReport(`${year}-01-01`, `${year}-12-31`, today) : null), [view, year, today]);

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
  const goalCards = hifzGoals
    .map((g) => ({ goal: g, day: hifzGoalDays.data?.get(g.id), name: surahs.get(g.surah)?.nameTranslit ?? String(g.surah) }))
    .filter((x): x is { goal: typeof x.goal; day: NonNullable<typeof x.day>; name: string } => !!x.day);
  const showHifz = !!hifzDay.data || goalCards.some((x) => x.day.status === 'active' || x.day.status === 'rest');

  // Today's parts as coloured tiles.
  const ts = todaySummary.data;
  const quranGoal = all.find((p) => p.goal.kind === 'quran' && p.goal.period === 'daily');
  const dhikrGoal = all.find((p) => p.goal.kind === 'dhikr' && p.goal.period === 'daily');
  const hifzItems = [
    ...(hifzDay.data ? [!!hifzDay.data.sabaq && !hifzDay.data.sabaq.done ? 0 : 1, hifzDay.data.sabqi.every((p) => p.done) ? 1 : 0, hifzDay.data.manzil.every((p) => p.done) ? 1 : 0] : []),
    ...goalCards.filter((x) => x.day.status === 'active').map((x) => (goalDoneToday(x.day) ? 1 : 0)),
  ];
  const tiles = ts
    ? [
        { key: 'prayers', icon: 'mosque' as IconName, label: t('progressViz.tile.prayers'), value: `${ts.prayers}/5`, level: fractionLevel(ts.prayers, 5), onPress: () => router.push('/prayer') },
        { key: 'quran', icon: 'book-open-page-variant' as IconName, label: t('progressViz.tile.quran'), value: t('progressViz.pagesShort', { count: ts.quranPages }), level: fractionLevel(ts.quranPages, quranGoal?.target ?? 1), onPress: () => router.push('/quran') },
        { key: 'adhkar', icon: 'weather-sunset-up' as IconName, label: t('progressViz.tile.adhkar'), value: `${Math.min(ts.adhkar, 2)}/2`, level: fractionLevel(Math.min(ts.adhkar, 2), 2), onPress: () => router.push('/adhkar') },
        { key: 'dhikr', icon: 'counter' as IconName, label: t('progressViz.tile.dhikr'), value: String(ts.dhikr), level: fractionLevel(ts.dhikr, dhikrGoal?.target ?? 100), onPress: () => router.push('/tasbeeh') },
        { key: 'goals', icon: 'target' as IconName, label: t('progressViz.tile.goals'), value: `${done}/${scheduled.length}`, level: fractionLevel(done, scheduled.length) },
        hifzItems.length
          ? { key: 'hifz', icon: 'head-heart-outline' as IconName, label: t('progressViz.tile.hifz'), value: `${hifzItems.reduce((a, b) => a + b, 0)}/${hifzItems.length}`, level: fractionLevel(hifzItems.reduce((a, b) => a + b, 0), hifzItems.length), onPress: () => router.push('/hifz') }
          : { key: 'streak', icon: 'fire' as IconName, label: t('stats.prayerStreak'), value: String(streaks.data?.prayer.current ?? 0), level: scoreLevel(null) },
      ]
    : [];
  const weekly = all.filter((p) => p.goal.period === 'weekly');
  const monthly = all.filter((p) => p.goal.period === 'monthly');
  const yearly = all.filter((p) => p.goal.period === 'yearly');
  const yr = yearReport.data;
  const monthAverages = yr
    ? Array.from({ length: 12 }, (_, m) => {
        const key = `${year}-${String(m + 1).padStart(2, '0')}`;
        const avg = averageScore(yr.days.filter((d) => d.date.startsWith(key)));
        return { label: String(m + 1), value: avg == null ? 0 : Math.round(avg * 100) };
      })
    : [];
  const weekAvg = averageScore((thisWeek.data ?? []).filter((d) => d.date <= today));
  const monthAvg = averageScore(monthReport.data?.days ?? []);
  const yearAvg = yr ? averageScore(yr.days) : null;
  const pctText = (x: number | null) => (x == null ? '–' : `${Math.round(x * 100)}%`);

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
          { value: 'year', label: t('progressViz.year') },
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

          {tiles.length ? (
            <Card style={{ gap: spacing.sm }}>
              <Row justify="space-between">
                <Text variant="subtitle">{t('progressViz.dayTitle')}</Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {t('progressViz.tapTile')}
                </Text>
              </Row>
              <DayTiles tiles={tiles} />
              <ScoreLegend />
            </Card>
          ) : null}

          <Row gap={spacing.sm}>
            <StatTile icon="fire" value={String(streaks.data?.prayer.current ?? 0)} label={t('stats.prayerStreak')} tint={colors.gold} compact />
            <StatTile icon="book-open-variant" value={String(streaks.data?.quran.current ?? 0)} label={t('stats.quranStreak')} tint={colors.primary} compact />
            <StatTile icon="shield-sun-outline" value={String(streaks.data?.adhkar.current ?? 0)} label={t('stats.adhkarStreak')} tint={colors.tertiary} compact />
          </Row>

          {showHifz ? <HifzTodayCard day={hifzDay.data ?? null} goals={goalCards} /> : null}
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
          <Card style={{ gap: spacing.md }}>
            <Row justify="space-between">
              <Text variant="subtitle">{t('progressViz.thisWeek')}</Text>
              <Text variant="subtitle" script="latin" color="primary">
                {pctText(weekAvg)}
              </Text>
            </Row>
            <WeekStrip days={thisWeek.data ?? []} today={today} />
            <ScoreLegend />
            <Text variant="caption" color="onSurfaceVariant">
              {t('progressViz.scoreNote')}
            </Text>
          </Card>
          <PeriodGoals period="weekly" items={weekly} today={today} surahs={surahs} />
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
      ) : view === 'month' ? (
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
            <MonthScoreGrid days={monthReport.data?.days ?? []} from={monthBounds(year, month).from} total={Number(monthBounds(year, month).to.slice(8, 10))} today={today} />
            <View style={{ marginTop: spacing.md, gap: 6 }}>
              <ScoreLegend />
              <Text variant="caption" color="onSurfaceVariant" align="center">
                {t('progressViz.average', { pct: pctText(monthAvg) })}
              </Text>
            </View>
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
          <PeriodGoals period="monthly" items={monthly} today={today} surahs={surahs} />
          <Button label={t('stats.shareMonth')} icon="share-variant" variant="tonal" onPress={shareReport} />
        </>
      ) : (
        <>
          <Card style={{ gap: spacing.md }}>
            <Row justify="space-between">
              <Text variant="subtitle" script="latin">
                {String(year)}
              </Text>
              <Text variant="subtitle" script="latin" color="primary">
                {pctText(yearAvg)}
              </Text>
            </Row>
            <YearScoreGrid year={year} days={yr?.days ?? []} today={today} />
            <ScoreLegend />
          </Card>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="percent" value={`${Math.round((yr?.prayerRate ?? 0) * 100)}%`} label={t('stats.prayerRate')} />
            <StatTile icon="book-open-page-variant" value={String(yr?.quranPages ?? 0)} label={t('stats.pagesRead')} tint={colors.secondary} />
          </Row>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="counter" value={String(yr?.dhikr ?? 0)} label={t('stats.dhikrCount')} tint={colors.tertiary} />
            <StatTile icon="star-circle-outline" value={String(yr?.perfectDays ?? 0)} label={t('stats.perfectDays')} tint={colors.gold} />
          </Row>
          <Row gap={spacing.sm} wrap>
            <StatTile icon="food-apple-outline" value={String(yr?.fasts ?? 0)} label={t('progressViz.fasts')} tint={colors.success} />
            <StatTile icon="account-group" value={String(yr?.jamaah ?? 0)} label={t('stats.jamaah')} tint={colors.primary} />
          </Row>
          <Card>
            <Text variant="subtitle">{t('progressViz.monthlyAverage')}</Text>
            <View style={{ marginTop: spacing.md }}>
              <BarChart data={monthAverages} max={100} color={colors.primary} />
            </View>
          </Card>
          <PeriodGoals period="yearly" items={yearly} today={today} surahs={surahs} />
        </>
      )}
      <View style={{ height: radius.md }} />
    </Screen>
  );
}
