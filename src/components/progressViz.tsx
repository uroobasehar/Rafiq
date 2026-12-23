import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Icon, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import { dayScore, SCORE_COLORS, scoreLevel, type ScoreInput, type ScoreLevel } from '@/core/dayScore';
import type { GoalPeriod } from '@/core/planner';
import { addDays, formatGregorian, keyToUtcNoon, parseDateKey, weekdayOfKey, type DateKey } from '@/core/time';
import type { GoalProgress } from '@/data/repositories/plannerRepository';
import type { Surah } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { GoalRow } from './planner';

export type DayCell = ScoreInput & { date: DateKey };

export function useScoreColor() {
  const { colors } = useTheme();
  return (level: ScoreLevel) => (level === 0 ? colors.surfaceContainerHighest : SCORE_COLORS[level]);
}

/** Colour key: nothing logged, then red → green. */
export function ScoreLegend() {
  const { t } = useT();
  const color = useScoreColor();
  return (
    <Row gap={6} justify="center" wrap>
      <Text variant="caption" color="onSurfaceVariant">
        {t('stats.less')}
      </Text>
      {([0, 1, 2, 3, 4, 5] as const).map((l) => (
        <View key={l} style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: color(l) }} />
      ))}
      <Text variant="caption" color="onSurfaceVariant">
        {t('stats.more')}
      </Text>
    </Row>
  );
}

const pct = (s: number | null) => (s == null ? '–' : `${Math.round(s * 100)}%`);

/** Seven big cells for the current week (Monday first), coloured by each day's score. */
export function WeekStrip({ days, today }: { days: DayCell[]; today: DateKey }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const color = useScoreColor();
  return (
    <View style={{ flexDirection: 'row', gap: 6, direction: 'ltr' }} accessibilityLabel={t('progressViz.weekA11y')}>
      {days.map((d) => {
        const s = d.date > today ? null : dayScore(d);
        const level = scoreLevel(s);
        const future = d.date > today;
        return (
          <View key={d.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
            <Text variant="caption" color={d.date === today ? 'primary' : 'onSurfaceVariant'} weight={d.date === today ? 'bold' : undefined} numberOfLines={1}>
              {formatGregorian(keyToUtcNoon(d.date), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' })}
            </Text>
            <View
              style={{
                alignSelf: 'stretch',
                aspectRatio: 0.8,
                borderRadius: radius.sm,
                backgroundColor: future ? 'transparent' : color(level),
                borderWidth: future || d.date === today ? 1.5 : 0,
                borderColor: d.date === today ? colors.primary : colors.outlineVariant,
                borderStyle: future ? 'dashed' : 'solid',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="caption" weight="bold" script="latin" color={level >= 1 ? '#FFFFFF' : colors.onSurfaceVariant}>
                {future ? parseDateKey(d.date).day : pct(s)}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** A month as a calendar, each day coloured by its score. */
export function MonthScoreGrid({ days, from, total, today, onDay }: { days: DayCell[]; from: DateKey; total: number; today: DateKey; onDay?: (d: DateKey) => void }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const color = useScoreColor();
  const lead = (weekdayOfKey(from) + 6) % 7; // Monday first
  const map = new Map(days.map((d) => [d.date, d]));
  const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(from, i))];
  const weekdays = Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-02', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' }));
  return (
    <View accessibilityLabel={t('stats.heatmapA11y')} style={{ direction: 'ltr' }}>
      <Row gap={0} style={{ marginBottom: 4 }}>
        {weekdays.map((w, i) => (
          <Text key={i} variant="caption" color="onSurfaceVariant" align="center" style={{ flex: 1 }} numberOfLines={1}>
            {w}
          </Text>
        ))}
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          const cell = d ? map.get(d) : undefined;
          const level = d && d <= today && cell ? scoreLevel(dayScore(cell)) : 0;
          return (
            <View key={i} style={{ width: `${100 / 7}%`, padding: 2 }}>
              {d ? (
                <Pressable
                  onPress={onDay ? () => onDay(d) : undefined}
                  style={{ aspectRatio: 1, borderRadius: 8, backgroundColor: d > today ? 'transparent' : color(level), borderWidth: d === today ? 1.5 : d > today ? 1 : 0, borderColor: d === today ? colors.primary : colors.outlineVariant, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text variant="caption" script="latin" color={level >= 1 ? '#FFFFFF' : colors.onSurfaceVariant}>
                    {parseDateKey(d).day}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

/** The whole year as twelve small month grids. */
export function YearScoreGrid({ year, days, today }: { year: number; days: DayCell[]; today: DateKey }) {
  const { lang, t } = useT();
  const { colors } = useTheme();
  const color = useScoreColor();
  const map = new Map(days.map((d) => [d.date, d]));
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, direction: 'ltr' }} accessibilityLabel={t('progressViz.yearA11y', { year })}>
      {Array.from({ length: 12 }, (_, m) => {
        const from = `${year}-${String(m + 1).padStart(2, '0')}-01`;
        const next = m === 11 ? `${year + 1}-01-01` : `${year}-${String(m + 2).padStart(2, '0')}-01`;
        const total = parseDateKey(addDays(next, -1)).day;
        const lead = (weekdayOfKey(from) + 6) % 7;
        const cells = [...Array<null>(lead).fill(null), ...Array.from({ length: total }, (_, i) => addDays(from, i))];
        const isNow = today.slice(0, 7) === from.slice(0, 7);
        return (
          <View key={m} style={{ width: '33.33%', padding: 4 }}>
            <Text variant="caption" weight={isNow ? 'bold' : 'semibold'} color={isNow ? 'primary' : 'onSurfaceVariant'} numberOfLines={1}>
              {formatGregorian(keyToUtcNoon(from), { locale: intlLocale(lang), style: 'month', timeZone: 'UTC' })}
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 3 }}>
              {cells.map((d, i) => {
                const cell = d ? map.get(d) : undefined;
                const level = d && d <= today && cell ? scoreLevel(dayScore(cell)) : 0;
                return (
                  <View key={i} style={{ width: `${100 / 7}%`, padding: 0.8 }}>
                    {d ? (
                      <View style={{ aspectRatio: 1, borderRadius: 2, backgroundColor: d > today ? colors.surfaceContainer : color(level), borderWidth: d === today ? 1 : 0, borderColor: colors.primary }} />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Today's parts as coloured tiles: prayers, Quran, adhkar, dhikr, goals, hifz. */
export function DayTiles({ tiles }: { tiles: { key: string; icon: IconName; label: string; value: string; level: ScoreLevel; onPress?: () => void }[] }) {
  const color = useScoreColor();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 }}>
      {tiles.map((x) => (
        <View key={x.key} style={{ width: '33.33%', padding: 4 }}>
          <Pressable
            onPress={x.onPress}
            accessibilityRole={x.onPress ? 'button' : undefined}
            accessibilityLabel={`${x.label}: ${x.value}`}
            style={{ borderRadius: radius.md, padding: spacing.sm, minHeight: 76, gap: 2, backgroundColor: x.level === 0 ? colors.surfaceContainerHigh : color(x.level) + '2E', borderWidth: 1.5, borderColor: x.level === 0 ? colors.outlineVariant : color(x.level) }}
          >
            <Icon name={x.icon} size={18} color={x.level === 0 ? colors.onSurfaceVariant : color(x.level)} />
            <Text variant="caption" color="onSurfaceVariant" numberOfLines={1}>
              {x.label}
            </Text>
            <Text variant="subtitle" weight="bold" script="latin" numberOfLines={1}>
              {x.value}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

/** Goals of one period (weekly, monthly or yearly) with a button to add another. */
export function PeriodGoals({ period, items, today, surahs }: { period: Exclude<GoalPeriod, 'daily'>; items: GoalProgress[]; today: DateKey; surahs: Map<number, Surah> }) {
  const { t } = useT();
  return (
    <>
      <SectionHeader title={t(`progressViz.goals.${period}`)} action={t('progressViz.addGoal')} onAction={() => router.push({ pathname: '/goal-editor', params: { period } })} />
      {items.length === 0 ? (
        <Card variant="filled" onPress={() => router.push({ pathname: '/goal-editor', params: { period } })}>
          <Row gap={12}>
            <Icon name="target" color="primary" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle">{t(`progressViz.noGoals.${period}`)}</Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t(`progressViz.goalExamples.${period}`)}
              </Text>
            </View>
            <Icon name="plus" />
          </Row>
        </Card>
      ) : (
        <>
          {items.map((p) => (
            <GoalRow key={p.goal.id} p={p} today={today} surahs={surahs} />
          ))}
          <Button label={t(`progressViz.addPeriodGoal.${period}`)} icon="plus" variant="outlined" onPress={() => router.push({ pathname: '/goal-editor', params: { period } })} />
        </>
      )}
    </>
  );
}
