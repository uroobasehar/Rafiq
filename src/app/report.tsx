import React, { useState } from 'react';
import { View } from 'react-native';
import { shareText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { BarChart, Button, Card, IconButton, ProgressBar, Row, StatTile, Text } from '@/components/ui';
import { formatGregorian, formatMonthYear, keyToUtcNoon, parseDateKey } from '@/core/time';
import { getPeriodReport, monthBounds, shiftMonth } from '@/data/repositories/statsRepository';
import { intlLocale, useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync, useToday } from '@/viewmodels/common';

export default function ReportScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const [offset, setOffset] = useState(0);
  const { year, month } = shiftMonth(today, offset);
  const bounds = monthBounds(year, month);
  const report = useAsync(() => getPeriodReport(bounds.from, bounds.to, today), [bounds.from, bounds.to, today]);
  const r = report.data;
  const weeks = r
    ? [0, 1, 2, 3, 4]
        .map((w) => {
          const slice = r.days.slice(w * 7, w * 7 + 7);
          return { label: `W${w + 1}`, value: slice.reduce((n, d) => n + d.prayers, 0) };
        })
        .filter((w, i) => i < Math.ceil(r.days.length / 7))
    : [];
  const title = formatMonthYear(bounds.from, intlLocale(lang));
  return (
    <Screen back title={t('stats.monthlyReport')} subtitle={title}>
      <Row justify="space-between">
        <IconButton icon="chevron-left" label={t('calendar.prevMonth')} onPress={() => setOffset((o) => o - 1)} />
        <Text variant="title">{title}</Text>
        <IconButton icon="chevron-right" label={t('calendar.nextMonth')} disabled={offset >= 0} onPress={() => setOffset((o) => Math.min(0, o + 1))} />
      </Row>
      {r && r.days.length === 0 ? (
        <Card variant="filled">
          <Text variant="body" color="onSurfaceVariant" align="center">
            {t('stats.noData')}
          </Text>
        </Card>
      ) : null}
      <Card>
        <Row justify="space-between">
          <Text variant="subtitle">{t('stats.prayerRate')}</Text>
          <Text variant="title" script="latin" color="primary">{`${Math.round((r?.prayerRate ?? 0) * 100)}%`}</Text>
        </Row>
        <View style={{ marginTop: 8 }}>
          <ProgressBar progress={r?.prayerRate ?? 0} />
        </View>
        <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: 6 }}>
          {t('stats.prayedOf', { prayed: r?.prayersPrayed ?? 0, possible: r?.prayersPossible ?? 0 })}
        </Text>
        <View style={{ marginTop: spacing.lg }}>
          <BarChart data={weeks} color={colors.primary} height={110} />
        </View>
      </Card>
      <Row gap={spacing.sm}>
        <StatTile icon="account-group" value={String(r?.jamaah ?? 0)} label={t('stats.jamaah')} tint={colors.success} />
        <StatTile icon="book-open-page-variant" value={String(r?.quranPages ?? 0)} label={t('stats.pagesRead')} tint={colors.secondary} />
      </Row>
      <Row gap={spacing.sm}>
        <StatTile icon="counter" value={(r?.dhikr ?? 0).toLocaleString('en-US')} label={t('stats.dhikrCount')} tint={colors.tertiary} />
        <StatTile icon="weather-sunset" value={String(r?.adhkarSessions ?? 0)} label={t('stats.adhkarSessions')} />
      </Row>
      <Row gap={spacing.sm}>
        <StatTile icon="food-off-outline" value={String(r?.fasts ?? 0)} label={t('stats.fasts')} tint={colors.warning} />
        <StatTile icon="star-circle-outline" value={String(r?.perfectDays ?? 0)} label={t('stats.perfectDays')} tint={colors.gold} />
      </Row>
      <Card variant="filled">
        <Text variant="subtitle">{t('stats.goalCompletion')}</Text>
        <View style={{ marginTop: 8 }}>
          <ProgressBar progress={r?.goalCompletion ?? 0} color={colors.gold} />
        </View>
        {r?.bestDay ? (
          <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: 8 }}>
            {t('stats.bestDay', { date: formatGregorian(keyToUtcNoon(r.bestDay.date), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' }) })}
          </Text>
        ) : null}
      </Card>
      <Button
        label={t('stats.shareMonth')}
        icon="share-variant"
        variant="tonal"
        disabled={!r}
        onPress={() =>
          r &&
          void shareText(
            t('stats.shareText', { month: title, prayers: r.prayersPrayed, possible: r.prayersPossible, pages: r.quranPages, dhikr: r.dhikr, fasts: r.fasts }),
          )
        }
      />
      <Text variant="caption" color="onSurfaceVariant" align="center">
        {t('stats.privacyNote')} · {parseDateKey(bounds.from).year}
      </Text>
    </Screen>
  );
}
