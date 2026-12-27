import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Icon, IconButton, Row, SectionHeader, SwitchRow, Text, type IconName } from '@/components/ui';
import { PRAYERS, type PrayerName } from '@/core/prayer';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';
import { activePeriod, averages, daysBetween, normalise, predictions } from '@/core/cycle';
import { addDays, formatGregorian, keyToUtcNoon, toDateKey, type DateKey } from '@/core/time';
import { intlLocale, useT } from '@/i18n';
import { endPeriod, removePeriod, startPeriod, syncCycle } from '@/services/cycle';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** What she can do on these days to keep close to Allah, each with a shortcut. */
type ActKey = 'dhikr' | 'adhkar' | 'dua' | 'salawat' | 'listen' | 'learn' | 'charity';
const ACTS: { key: ActKey; icon: IconName; href?: string }[] = [
  { key: 'dhikr', icon: 'counter', href: '/tasbeeh' },
  { key: 'adhkar', icon: 'weather-sunset', href: '/adhkar' },
  { key: 'dua', icon: 'hands-pray', href: '/duas' },
  { key: 'salawat', icon: 'star-crescent', href: '/tasbeeh' },
  { key: 'listen', icon: 'headphones', href: '/quran' },
  { key: 'learn', icon: 'book-open-outline', href: '/hadith' },
  { key: 'charity', icon: 'hand-heart-outline' },
];

function DayStepper({ value, onChange, min, max }: { value: DateKey; onChange: (d: DateKey) => void; min?: DateKey; max: DateKey }) {
  const { lang } = useT();
  return (
    <Row gap={6} justify="center">
      <IconButton icon="chevron-left" size={36} label="-1" onPress={() => onChange(addDays(value, -1))} disabled={!!min && value <= min} />
      <Text variant="subtitle" align="center" style={{ minWidth: 150 }}>
        {formatGregorian(keyToUtcNoon(value), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' })}
      </Text>
      <IconButton icon="chevron-right" size={36} label="+1" onPress={() => onChange(addDays(value, 1))} disabled={value >= max} />
    </Row>
  );
}

export default function CycleScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const tz = useSettings((s) => s.location?.timeZone);
  const cycle = useSettings((s) => s.cycle);
  const update = useSettings((s) => s.update);
  const today = toDateKey(new Date(), tz);
  const periods = normalise(cycle.periods);
  const active = activePeriod(periods, today);
  const pred = predictions(periods, today);
  const avg = averages(periods);
  const [picking, setPicking] = useState<null | 'start' | 'end'>(null);
  const [pick, setPick] = useState<DateKey>(today);
  // Which prayer the change happens at: the first not prayed (start), the first prayed again (end) or tomorrow.
  const vm = usePrayerTimes(60_000);
  const nowPrayer: PrayerName = vm.next.current ?? ((PRAYERS as readonly string[]).includes(vm.next.name) ? (vm.next.name as PrayerName) : 'dhuhr');
  const [prayerPick, setPrayerPick] = useState<PrayerName | 'tomorrow'>('fajr');
  const begin = (which: 'start' | 'end') => {
    setPick(today);
    setPrayerPick(nowPrayer);
    setPicking(which);
  };
  const fmt = (d: DateKey) => formatGregorian(keyToUtcNoon(d), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' });
  const checks = cycle.dayChecks[today] ?? [];

  // Keep the prayer log and alerts in step whenever her dates or choices change.
  useEffect(() => {
    void syncCycle().then(() => rescheduleAll('cycle'));
  }, [cycle.periods, cycle.muteAzan, cycle.remindEnd]);

  // The choice is when it happened: "before Fajr", "after Fajr" … "after Isha". Stored as the first prayer not
  // prayed (start) or the first prayer prayed again (end); 'tomorrow' = after Isha.
  const order = (p: PrayerName | 'tomorrow') => (p === 'tomorrow' ? PRAYERS.length : PRAYERS.indexOf(p));
  const afterLabel = (p: PrayerName | 'tomorrow') => (p === 'fajr' ? t('cycle.beforeFajr') : t('cycle.afterPrayer', { prayer: t(`prayers.${PRAYERS[order(p) - 1]}`) }));
  // A period that ends on the day it began must end after it began.
  const invalid =
    picking === 'end' && !!active && pick === active.start && order(prayerPick) <= order((active.from ?? 'fajr') as PrayerName);
  const commit = () => {
    if (invalid) return;
    if (picking === 'start') {
      if (prayerPick === 'tomorrow') startPeriod(addDays(pick, 1), 'fajr');
      else startPeriod(pick, prayerPick);
    }
    if (picking === 'end') endPeriod(pick, prayerPick === 'tomorrow' ? null : prayerPick);
    setPicking(null);
  };
  const toggleAct = (k: ActKey) =>
    update('cycle', (c) => {
      const cur = c.dayChecks[today] ?? [];
      const next = cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k];
      // keep three weeks of ticks
      const kept = Object.fromEntries(Object.entries(c.dayChecks).filter(([d]) => d >= addDays(today, -21)));
      return { ...c, dayChecks: { ...kept, [today]: next } };
    });

  return (
    <Screen back title={t('cycle.title')} subtitle={t('cycle.subtitle')}>
      <View style={{ borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.tertiaryContainer }}>
        <Row gap={12}>
          <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flower-tulip-outline" size={26} color="tertiary" />
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="subtitle" color="onTertiaryContainer">
              {active ? t('cycle.activeTitle', { day: pred.day ?? 1 }) : t('cycle.notActive')}
            </Text>
            <Text variant="bodySmall" color="onTertiaryContainer" style={{ opacity: 0.85 }}>
              {active
                ? pred.expectedEnd
                  ? t('cycle.expectedEnd', { date: fmt(pred.expectedEnd) })
                  : t('cycle.excusedNote')
                : pred.nextStart
                  ? t('cycle.nextStart', { date: fmt(pred.nextStart) })
                  : t('cycle.firstHint')}
            </Text>
          </View>
        </Row>
        {picking ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.xs }}>
            <Text variant="label" color="onTertiaryContainer" align="center">
              {picking === 'start' ? t('cycle.pickStart') : t('cycle.pickEnd')}
            </Text>
            <DayStepper value={pick} onChange={setPick} max={today} min={picking === 'end' && active ? active.start : addDays(today, -40)} />
            <Text variant="label" color="onTertiaryContainer" align="center">
              {picking === 'start' ? t('cycle.whenStart') : t('cycle.whenEnd')}
            </Text>
            <Row gap={6} wrap justify="center">
              {([...PRAYERS, 'tomorrow'] as (PrayerName | 'tomorrow')[]).map((p) => (
                <Chip key={p} compact label={afterLabel(p)} selected={prayerPick === p} onPress={() => setPrayerPick(p)} />
              ))}
            </Row>
            <Text variant="caption" color={invalid ? 'error' : 'onTertiaryContainer'} align="center" style={{ opacity: invalid ? 1 : 0.8 }}>
              {invalid ? t('cycle.endBeforeStart') : picking === 'start' ? t('cycle.fromPrayerHint') : t('cycle.resumePrayerHint')}
            </Text>
            <Row gap={8} justify="center">
              <Button label={t('common.cancel')} variant="text" onPress={() => setPicking(null)} />
              <Button label={t('common.save')} icon="check" onPress={commit} disabled={invalid} />
            </Row>
          </View>
        ) : (
          <Row gap={8} wrap style={{ marginTop: spacing.xs }}>
            {active ? (
              <>
                <Button label={t('cycle.endedToday')} icon="check-circle-outline" onPress={() => begin('end')} />
              </>
            ) : (
              <>
                <Button label={t('cycle.startedToday')} icon="flower-tulip-outline" onPress={() => begin('start')} />
              </>
            )}
          </Row>
        )}
      </View>

      <SectionHeader title={active ? t('cycle.actsTitleActive') : t('cycle.actsTitle')} icon="heart-outline" />
      <Text variant="bodySmall" color="onSurfaceVariant">
        {t('cycle.actsHint')}
      </Text>
      <Card padding={0}>
        {ACTS.map((a, i) => {
          const on = checks.includes(a.key);
          return (
            <View key={a.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.lg, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.outlineVariant }}>
              <Pressable
                onPress={() => toggleAct(a.key)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={t(`cycle.act.${a.key}`)}
                hitSlop={8}
                style={{ width: 28, height: 28, borderRadius: 9, borderWidth: on ? 0 : 2, borderColor: colors.outline, backgroundColor: on ? colors.tertiary : 'transparent', alignItems: 'center', justifyContent: 'center' }}
              >
                {on ? <Icon name="check-bold" size={17} color="#FFFFFF" /> : null}
              </Pressable>
              <Icon name={a.icon} size={20} color="tertiary" />
              <View style={{ flex: 1 }}>
                <Text variant="body">{t(`cycle.act.${a.key}`)}</Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {t(`cycle.act.${a.key}Hint`)}
                </Text>
              </View>
              {a.href ? <IconButton icon="arrow-top-right" size={32} label={t('common.open')} onPress={() => router.push(a.href as never)} /> : null}
            </View>
          );
        })}
      </Card>

      <SectionHeader title={t('cycle.history')} icon="calendar-heart" />
      {periods.length ? (
        <Card padding={0}>
          <Row gap={spacing.lg} style={{ padding: spacing.lg }}>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="onSurfaceVariant">
                {t('cycle.avgLength')}
              </Text>
              <Text variant="title">{t('cycle.days', { count: avg.length })}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text variant="caption" color="onSurfaceVariant">
                {t('cycle.avgCycle')}
              </Text>
              <Text variant="title">{avg.known ? t('cycle.days', { count: avg.cycle }) : '—'}</Text>
            </View>
          </Row>
          {periods.slice(0, 8).map((p) => (
            <Row key={p.start} gap={10} style={{ paddingHorizontal: spacing.lg, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
              <Icon name="water-outline" size={18} color="tertiary" />
              <Text variant="bodySmall" style={{ flex: 1 }}>
                {p.end ? `${fmt(p.start)} – ${fmt(p.end)}` : t('cycle.since', { date: fmt(p.start) })}
              </Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('cycle.days', { count: daysBetween(p.start, p.end ?? today) + 1 })}
              </Text>
              <IconButton icon="delete-outline" size={32} label={t('common.delete')} onPress={() => removePeriod(p.start)} />
            </Row>
          ))}
        </Card>
      ) : (
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('cycle.noHistory')}
        </Text>
      )}

      <SectionHeader title={t('settings.title')} icon="cog-outline" />
      <Card padding={0}>
        <SwitchRow icon="bell-off-outline" title={t('cycle.muteAzan')} subtitle={t('cycle.muteAzanHint')} value={cycle.muteAzan} onValueChange={(v) => update('cycle', (c) => ({ ...c, muteAzan: v }))} />
        <SwitchRow icon="bell-ring-outline" title={t('cycle.remindEnd')} subtitle={t('cycle.remindEndHint')} value={cycle.remindEnd} onValueChange={(v) => update('cycle', (c) => ({ ...c, remindEnd: v }))} />
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('cycle.fiqhNote')}
      </Text>
      <Row gap={6}>
        <Icon name="cellphone-lock" size={14} color="onSurfaceVariant" />
        <Text variant="caption" color="onSurfaceVariant" style={{ flex: 1 }}>
          {t('cycle.privacy')}
        </Text>
      </Row>
    </Screen>
  );
}
