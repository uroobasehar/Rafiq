import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Badge, Card, Chip, Icon, IconButton, Row, SectionHeader, Sheet, Text } from '@/components/ui';
import {
  formatHijri,
  gregorianKeyToHijri,
  HIJRI_MONTHS,
  hijriMonthLength,
  hijriToGregorianKey,
  ISLAMIC_EVENTS,
  isWhiteDay,
  upcomingEvents,
  type HijriDate,
} from '@/core/hijri';
import { addDays, formatGregorian, formatMonthYear, keyToUtcNoon, parseDateKey, weekdayOfKey, type DateKey } from '@/core/time';
import { getFasts, type FastStatus } from '@/data/repositories/activityRepository';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { logFast } from '@/viewmodels/actions';
import { useAsync, useToday } from '@/viewmodels/common';

export default function CalendarScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const adj = useSettings((s) => s.hijriAdjustment);
  const todayH = gregorianKeyToHijri(today, adj);
  const [view, setView] = useState<{ year: number; month: number }>({ year: todayH.year, month: todayH.month });
  const [selected, setSelected] = useState<DateKey | null>(null);

  const len = hijriMonthLength(view.year, view.month, adj);
  const startKey = hijriToGregorianKey({ year: view.year, month: view.month, day: 1 }, adj);
  const endKey = addDays(startKey, len - 1);
  const fasts = useAsync(() => getFasts(startKey, endKey), [startKey, endKey]);
  const lead = weekdayOfKey(startKey);
  const cells = useMemo(() => [...Array(lead).fill(null), ...Array.from({ length: len }, (_, i) => i + 1)], [lead, len]);
  const weekdays = Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-01', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' }));
  const eventsByDay = new Map(ISLAMIC_EVENTS.filter((e) => e.month === view.month).map((e) => [e.day, e]));
  const shift = (d: number) => {
    const m = view.month - 1 + d;
    setView({ year: view.year + Math.floor(m / 12), month: (((m % 12) + 12) % 12) + 1 });
  };
  const sel = selected ? { key: selected, h: gregorianKeyToHijri(selected, adj) } : null;
  const selEvent = sel ? ISLAMIC_EVENTS.find((e) => e.month === sel.h.month && e.day === sel.h.day) : undefined;
  const selFast = sel ? fasts.data?.[sel.key] : undefined;

  return (
    <Screen back title={t('features.calendar')} subtitle={formatHijri(todayH, lang)} actions={<IconButton icon="calendar-today" label={t('common.today')} onPress={() => setView({ year: todayH.year, month: todayH.month })} />}>
      <Card>
        <Row justify="space-between">
          <IconButton icon="chevron-left" label={t('calendar.prevMonth')} onPress={() => shift(-1)} />
          <View style={{ alignItems: 'center', flex: 1 }}>
            <Text variant="title" align="center">{`${HIJRI_MONTHS[lang][view.month - 1]} ${lang === 'ar' ? String(view.year).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : view.year}`}</Text>
            <Text variant="caption" color="onSurfaceVariant" align="center">
              {`${formatMonthYear(startKey, intlLocale(lang))} – ${formatMonthYear(endKey, intlLocale(lang))}`}
            </Text>
          </View>
          <IconButton icon="chevron-right" label={t('calendar.nextMonth')} onPress={() => shift(1)} />
        </Row>
        <Row gap={0} style={{ marginTop: spacing.md }}>
          {weekdays.map((w, i) => (
            <Text key={i} variant="caption" weight="bold" color={i === 5 ? 'primary' : 'onSurfaceVariant'} align="center" style={{ flex: 1 }} numberOfLines={1}>
              {w}
            </Text>
          ))}
        </Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 0.8 }} />;
            const key = addDays(startKey, d - 1);
            const isToday = key === today;
            const ev = eventsByDay.get(d);
            const white = isWhiteDay({ year: view.year, month: view.month, day: d });
            const fast = fasts.data?.[key];
            return (
              <Pressable
                key={i}
                onPress={() => setSelected(key)}
                accessibilityRole="button"
                accessibilityLabel={`${d} ${HIJRI_MONTHS[lang][view.month - 1]}${ev ? ', ' + ev[lang] : ''}`}
                style={{ width: `${100 / 7}%`, aspectRatio: 0.8, padding: 2 }}
              >
                <View
                  style={{
                    flex: 1,
                    borderRadius: radius.sm,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: isToday ? colors.primary : ev ? colors.secondaryContainer : white ? colors.primaryContainer + '66' : 'transparent',
                    borderWidth: fast?.status === 'fasted' ? 1.5 : 0,
                    borderColor: colors.gold,
                  }}
                >
                  <Text variant="subtitle" weight="bold" script={lang === 'ar' ? 'arabic' : 'latin'} color={isToday ? colors.onPrimary : colors.onSurface} align="center">
                    {lang === 'ar' ? String(d).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : d}
                  </Text>
                  <Text variant="caption" script="latin" color={isToday ? colors.onPrimary : colors.onSurfaceVariant} align="center" style={{ fontSize: 10 }}>
                    {parseDateKey(key).day}
                  </Text>
                  {ev ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold, marginTop: 1 }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
        <Row gap={12} wrap style={{ marginTop: spacing.md }}>
          <Row gap={4}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: colors.secondaryContainer }} />
            <Text variant="caption" color="onSurfaceVariant">{t('calendar.legendEvent')}</Text>
          </Row>
          <Row gap={4}>
            <View style={{ width: 12, height: 12, borderRadius: 4, backgroundColor: colors.primaryContainer }} />
            <Text variant="caption" color="onSurfaceVariant">{t('calendar.legendWhite')}</Text>
          </Row>
          <Row gap={4}>
            <View style={{ width: 12, height: 12, borderRadius: 4, borderWidth: 1.5, borderColor: colors.gold }} />
            <Text variant="caption" color="onSurfaceVariant">{t('calendar.legendFasted')}</Text>
          </Row>
        </Row>
      </Card>

      <Card variant="filled" onPress={() => router.push('/settings')}>
        <Row gap={10}>
          <Icon name="tune" color="primary" />
          <Text variant="bodySmall" style={{ flex: 1 }}>
            {t('calendar.adjustHint', { n: adj > 0 ? `+${adj}` : String(adj) })}
          </Text>
        </Row>
      </Card>

      <SectionHeader title={t('home.upcoming')} />
      <Card padding={0}>
        {upcomingEvents(today, adj, 10).map((e, i) => (
          <Row key={e.event.id + e.date} gap={12} style={{ padding: spacing.lg, borderTopWidth: i ? 1 : 0, borderColor: colors.outlineVariant }}>
            <Icon name={e.event.kind === 'eid' ? 'star-crescent' : e.event.kind === 'fast' ? 'food-off-outline' : e.event.kind === 'night' ? 'weather-night' : 'calendar-star'} color="secondary" />
            <View style={{ flex: 1 }}>
              <Text variant="bodySmall" weight="semibold">{e.event[lang]}</Text>
              <Text variant="caption" color="onSurfaceVariant">
                {`${formatHijri(e.hijri, lang)} · ${formatGregorian(keyToUtcNoon(e.date), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' })}`}
              </Text>
              {e.event.noteEn ? (
                <Text variant="caption" color="primary">{lang === 'ur' ? e.event.noteUr : e.event.noteEn}</Text>
              ) : null}
            </View>
            <Badge tone={e.daysAway <= 0 ? 'success' : 'neutral'} label={e.daysAway <= 0 ? t('common.today') : t('common.inDays', { count: e.daysAway })} />
          </Row>
        ))}
      </Card>

      <Sheet visible={!!sel} onClose={() => setSelected(null)} title={sel ? formatHijri(sel.h as HijriDate, lang) : ''}>
        {sel ? (
          <View style={{ gap: spacing.md }}>
            <Text variant="body" color="onSurfaceVariant">
              {formatGregorian(keyToUtcNoon(sel.key), { locale: intlLocale(lang), style: 'long', timeZone: 'UTC' })}
            </Text>
            {selEvent ? <Badge icon="star-four-points" label={selEvent[lang]} /> : null}
            {isWhiteDay(sel.h) ? <Badge tone="emerald" icon="moon-full" label={t('calendar.whiteDay')} /> : null}
            {weekdayOfKey(sel.key) === 1 || weekdayOfKey(sel.key) === 4 ? <Badge tone="neutral" icon="calendar-heart" label={t('calendar.sunnahFastDay')} /> : null}
            <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
              {t('calendar.fastLog')}
            </Text>
            <Row gap={8} wrap>
              {(['fasted', 'missed', 'excused'] as FastStatus[]).map((s) => (
                <Chip
                  key={s}
                  label={t(`fasting.status.${s}`)}
                  selected={selFast?.status === s}
                  onPress={() => {
                    if (sel.key > today) return;
                    void logFast(sel.key, sel.h.month === 9 ? 'ramadan' : 'voluntary', selFast?.status === s ? null : s, today).then(() => fasts.reload());
                  }}
                />
              ))}
            </Row>
            {sel.key > today ? (
              <Text variant="caption" color="onSurfaceVariant">
                {t('calendar.futureDay')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
