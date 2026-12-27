import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ArabicText, TranslationText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, Chip, HeroCard, Icon, Row, SectionHeader, Segmented, Sheet, StatTile, Text } from '@/components/ui';
import { ramadanInfo } from '@/core/hijri';
import { addDays, clockParts, formatGregorian, keyToUtcNoon, localizeDigits, zonedDateTime } from '@/core/time';
import { DUAS } from '@/data/content';
import { ramadanLeft } from '@/core/fasting';
import { getFastingTotals, getFasts, type FastKind, type FastStatus } from '@/data/repositories/activityRepository';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { logFast } from '@/viewmodels/actions';
import { useAsync } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

export default function RamadanScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const vm = usePrayerTimes(1000);
  const adj = useSettings((s) => s.hijriAdjustment);
  const info = ramadanInfo(vm.todayKey, adj);
  const [tab, setTab] = useState<'tracker' | 'timetable'>('tracker');
  const [logSheet, setLogSheet] = useState(false);
  const fasts = useAsync(() => getFasts(info.startKey, info.endKey), [info.startKey, info.endKey]);
  const totals = useAsync(getFastingTotals, []);
  const iftarDua = DUAS.find((d) => d.id === 'iftar');

  const target = vm.now < vm.today.fajr ? { label: t('ramadan.sehriEnds'), time: vm.today.fajr } : vm.now < vm.today.maghrib ? { label: t('ramadan.iftarIn'), time: vm.today.maghrib } : { label: t('ramadan.sehriEnds'), time: vm.tomorrow.fajr };
  const c = clockParts(target.time.getTime() - vm.now.getTime());
  const untilMs = Math.max(0, zonedDateTime(info.startKey, 0, 0, vm.location.timeZone).getTime() - vm.now.getTime());
  const untilDays = Math.floor(untilMs / 86400000);
  const countdownClock = clockParts(untilMs % 86400000);
  const days = Array.from({ length: info.length }, (_, i) => addDays(info.startKey, i));
  // Days owed from the log, plus earlier ones added in My fasts.
  const extraQada = useSettings((s) => s.fasts.extraQada);
  const qadaOwed = ramadanLeft(totals.data?.missedRamadan ?? 0, extraQada, totals.data?.qadaDone ?? 0);
  const cycle: (FastStatus | null)[] = ['fasted', 'missed', 'excused', null];

  return (
    <Screen back title={t('features.ramadan')} subtitle={t('ramadan.year', { year: info.hijriYear })}>
      <HeroCard>
        {info.inRamadan ? (
          <>
            <Text variant="overline" color={colors.goldSoft}>
              {t('ramadan.dayOf', { day: info.day, total: info.length })}
            </Text>
            <Text variant="title" color="onHero" style={{ marginTop: 4 }}>
              {target.label}
            </Text>
            <Text variant="display" color="onHero" script="latin" tabular>
              {localizeDigits(`${c.h}:${c.m}:${c.s}`, lang)}
            </Text>
            <Row justify="space-between" style={{ marginTop: spacing.md }}>
              <View>
                <Text variant="caption" color="onHeroMuted">{t('ramadan.sehri')}</Text>
                <Text variant="subtitle" color="onHero">{vm.formatTime(vm.today.imsak)} – {vm.formatTime(vm.today.fajr)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text variant="caption" color="onHeroMuted">{t('ramadan.iftar')}</Text>
                <Text variant="subtitle" color={colors.goldSoft}>{vm.formatTime(vm.today.maghrib)}</Text>
              </View>
            </Row>
          </>
        ) : (
          <>
            <Text variant="overline" color={colors.goldSoft}>
              {t('ramadan.untilRamadan')}
            </Text>
            <Row gap={spacing.lg} align="flex-end" style={{ marginTop: spacing.sm }}>
              <View>
                <Text variant="display" color="onHero" script="latin">{localizeDigits(String(untilDays), lang)}</Text>
                <Text variant="caption" color="onHeroMuted">{t('ramadan.days')}</Text>
              </View>
              <View>
                <Text variant="headline" color="onHero" script="latin" tabular>{localizeDigits(`${countdownClock.h}:${countdownClock.m}`, lang)}</Text>
                <Text variant="caption" color="onHeroMuted">{t('ramadan.hoursMinutes')}</Text>
              </View>
            </Row>
            <Text variant="bodySmall" color="onHeroMuted" style={{ marginTop: spacing.md }}>
              {t('ramadan.expectedRange', {
                start: formatGregorian(keyToUtcNoon(info.startKey), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' }),
                end: formatGregorian(keyToUtcNoon(info.endKey), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' }),
              })}
            </Text>
            <Text variant="caption" color={colors.goldSoft} style={{ marginTop: 4 }}>
              {t('ramadan.moonNote')}
            </Text>
          </>
        )}
      </HeroCard>

      <Row gap={spacing.sm}>
        <StatTile icon="check-decagram" value={String(totals.data?.ramadanFasted ?? 0)} label={t('fasting.ramadanFasted')} compact />
        <StatTile icon="calendar-remove" value={String(qadaOwed)} label={t('fasting.qadaOwed')} tint={colors.warning} compact />
        <StatTile icon="heart-outline" value={String(totals.data?.voluntary ?? 0)} label={t('fasting.voluntary')} tint={colors.secondary} compact />
      </Row>
      <Row gap={8}>
        <Button label={t('fasting.logToday')} icon="plus" variant="tonal" onPress={() => setLogSheet(true)} style={{ flexGrow: 1, flexBasis: 140 }} />
        <Button label={t('features.fasts')} icon="hand-heart-outline" variant="outlined" onPress={() => router.push('/fasts')} style={{ flexGrow: 1, flexBasis: 140 }} />
      </Row>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'tracker', label: t('ramadan.tracker'), icon: 'grid' },
          { value: 'timetable', label: t('ramadan.timetable'), icon: 'table-clock' },
        ]}
      />

      {tab === 'tracker' ? (
        <Card>
          <Text variant="bodySmall" color="onSurfaceVariant" style={{ marginBottom: spacing.md }}>
            {t('ramadan.trackerHint')}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {days.map((d, i) => {
              const f = fasts.data?.[d];
              const future = d > vm.todayKey;
              const bg = f?.status === 'fasted' ? colors.primary : f?.status === 'missed' ? colors.errorContainer : f?.status === 'excused' ? colors.warningContainer : colors.surfaceContainer;
              const fg = f?.status === 'fasted' ? colors.onPrimary : f?.status === 'missed' ? colors.error : colors.onSurfaceVariant;
              return (
                <View key={d} style={{ width: `${100 / 6}%`, padding: 3 }}>
                  <Pressable
                    disabled={future}
                    accessibilityRole="button"
                    accessibilityLabel={`${t('ramadan.dayN', { n: i + 1 })}: ${f ? t(`fasting.status.${f.status}`) : t('tracker.notMarked')}`}
                    onPress={() => {
                      const next = cycle[(cycle.indexOf(f?.status ?? null) + 1) % cycle.length];
                      void logFast(d, 'ramadan', next, vm.todayKey).then(() => fasts.reload());
                    }}
                    style={{ aspectRatio: 1, borderRadius: radius.sm, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: future ? 0.45 : 1, borderWidth: d === vm.todayKey ? 2 : 0, borderColor: colors.gold }}
                  >
                    <Text variant="subtitle" weight="bold" script="latin" color={fg}>{i + 1}</Text>
                    {i >= 20 && (i + 1) % 2 === 1 ? <Icon name="star" size={10} color={colors.gold} /> : null}
                  </Pressable>
                </View>
              );
            })}
          </View>
          <Row gap={10} wrap style={{ marginTop: spacing.md }}>
            <Badge tone="emerald" label={t('fasting.status.fasted')} />
            <Badge tone="error" label={t('fasting.status.missed')} />
            <Badge tone="warning" label={t('fasting.status.excused')} />
            <Row gap={4}><Icon name="star" size={12} color={colors.gold} /><Text variant="caption" color="onSurfaceVariant">{t('ramadan.oddNights')}</Text></Row>
          </Row>
        </Card>
      ) : (
        <Card padding={0}>
          <Row style={{ padding: spacing.md }} gap={0}>
            <Text variant="caption" weight="bold" color="onSurfaceVariant" style={{ width: 44 }}>#</Text>
            <Text variant="caption" weight="bold" color="onSurfaceVariant" style={{ flex: 1.3 }}>{t('prayer.date')}</Text>
            <Text variant="caption" weight="bold" color="onSurfaceVariant" align="center" style={{ flex: 1 }}>{t('ramadan.sehri')}</Text>
            <Text variant="caption" weight="bold" color="onSurfaceVariant" align="center" style={{ flex: 1 }}>{t('ramadan.iftar')}</Text>
          </Row>
          {days.map((d, i) => {
            const pd = vm.dayFor(d);
            return (
              <Row key={d} gap={0} style={{ paddingHorizontal: spacing.md, paddingVertical: 9, backgroundColor: d === vm.todayKey ? colors.secondaryContainer : i % 2 ? colors.surfaceContainerLow : 'transparent' }}>
                <Text variant="caption" weight="bold" script="latin" style={{ width: 44 }}>{i + 1}</Text>
                <Text variant="caption" style={{ flex: 1.3 }} numberOfLines={1}>
                  {formatGregorian(keyToUtcNoon(d), { locale: intlLocale(lang), style: 'short', timeZone: 'UTC' })}
                </Text>
                <Text variant="caption" align="center" style={{ flex: 1 }}>{vm.formatTime(pd.fajr)}</Text>
                <Text variant="caption" weight="bold" color="primary" align="center" style={{ flex: 1 }}>{vm.formatTime(pd.maghrib)}</Text>
              </Row>
            );
          })}
          <Text variant="caption" color="onSurfaceVariant" style={{ padding: spacing.md }}>
            {t('ramadan.timetableNote', { city: vm.location.city })}
          </Text>
        </Card>
      )}

      {iftarDua ? (
        <>
          <SectionHeader title={t('ramadan.iftarDua')} />
          <Card variant="filled">
            <ArabicText size={22}>{iftarDua.ar}</ArabicText>
            <TranslationText lang={lang === 'ur' ? 'ur' : 'en'} style={{ marginTop: spacing.sm }}>{lang === 'ur' ? iftarDua.ur : iftarDua.en}</TranslationText>
            <Badge tone="emerald" label={iftarDua.ref} />
          </Card>
        </>
      ) : null}

      <Sheet visible={logSheet} onClose={() => setLogSheet(false)} title={t('fasting.logToday')}>
        <Text variant="bodySmall" color="onSurfaceVariant">{t('fasting.kindHint')}</Text>
        <Row gap={8} wrap style={{ marginTop: spacing.md }}>
          {(['voluntary', 'qada', 'nadhr', 'kaffarah', 'ramadan'] as FastKind[]).map((k) => (
            <Chip
              key={k}
              label={t(`fasting.kind.${k}`)}
              onPress={() => {
                void logFast(vm.todayKey, k, 'fasted', vm.todayKey).then(() => {
                  totals.reload();
                  fasts.reload();
                  setLogSheet(false);
                });
              }}
            />
          ))}
        </Row>
      </Sheet>
    </Screen>
  );
}
