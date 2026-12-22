import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { PRAYER_ICONS, STATUS_META } from '@/components/islamic';
import { PrayerStatusSheet } from '@/components/prayer';
import { Screen } from '@/components/Screen';
import { Badge, Card, Chip, Divider, HeroCard, Icon, IconButton, Row, SectionHeader, Segmented, Text } from '@/components/ui';
import { METHODS, PRAYERS, TIMINGS, type PrayerName, type TimingName } from '@/core/prayer';
import { qiblaBearing } from '@/core/qibla';
import { addDays, clockParts, formatGregorian, keyToUtcNoon, localizeDigits } from '@/core/time';
import { formatHijri, gregorianKeyToHijri } from '@/core/hijri';
import { getDayLog } from '@/data/repositories/prayerRepository';
import { duhaTime, ishraqTime } from '@/core/planner';
import { intlLocale, useT } from '@/i18n';
import { useSettings, type AzanMode } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

const MODE_ICON: Record<AzanMode, React.ComponentProps<typeof Icon>['name']> = {
  azan: 'volume-high',
  notify: 'bell-ring-outline',
  silent: 'vibrate',
  off: 'bell-off-outline',
};
const MODE_ORDER: AzanMode[] = ['azan', 'notify', 'silent', 'off'];

export default function PrayerScreen() {
  const vm = usePrayerTimes(1000);
  const { t, lang } = useT();
  const { colors } = useTheme();
  const [offset, setOffset] = useState(0);
  const [view, setView] = useState<'day' | 'week'>('day');
  const [sheet, setSheet] = useState<PrayerName | null>(null);
  const notif = useSettings((s) => s.notifications);
  const setSettings = useSettings((s) => s.set);
  const hijriAdj = useSettings((s) => s.hijriAdjustment);
  const methodId = useSettings((s) => s.prayer.method);
  const madhab = useSettings((s) => s.prayer.madhab);
  const dateKey = addDays(vm.todayKey, offset);
  const day = useMemo(() => vm.dayFor(dateKey), [vm, dateKey]);
  const log = useAsync(() => getDayLog(dateKey), [dateKey]);
  const isToday = offset === 0;
  const c = clockParts(vm.remainingMs);
  const method = METHODS.find((m) => m.id === methodId);
  const bearing = qiblaBearing(vm.location.latitude, vm.location.longitude);

  const cycleMode = (p: PrayerName) => {
    const cur = notif.perPrayer[p].mode;
    const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
    setSettings({ notifications: { ...notif, perPrayer: { ...notif.perPrayer, [p]: { ...notif.perPrayer[p], mode: next } } } });
  };

  const label = (n: TimingName) => (n === 'dhuhr' && day.isFriday ? t('prayers.jumuah') : t(`prayers.${n}`));

  return (
    <Screen
      tab
      title={t('prayer.title')}
      subtitle={`${vm.location.city} · ${t(`methods.${methodId}`)}`}
      actions={
        <>
          <IconButton icon="tune-variant" label={t('settings.prayerCalc')} onPress={() => router.push('/settings/prayer')} />
          <IconButton icon="bell-cog-outline" label={t('settings.notifications')} onPress={() => router.push('/settings/notifications')} />
        </>
      }
    >
      <HeroCard compact>
        <Row justify="space-between">
          <View style={{ flex: 1 }}>
            <Text variant="caption" color="onHeroMuted">
              {vm.next.current ? t('prayer.currentIs', { prayer: label(vm.next.current) }) : t('prayer.betweenTimes')}
            </Text>
            <Text variant="headline" color="onHero">
              {t('prayer.nextIn', { prayer: label(vm.next.name) })}
            </Text>
          </View>
          <Text variant="headline" weight="heavy" color={colors.goldSoft} script="latin" tabular>
            {localizeDigits(`${c.h}:${c.m}:${c.s}`, lang)}
          </Text>
        </Row>
      </HeroCard>

      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'day', label: t('prayer.daily'), icon: 'calendar-today' },
          { value: 'week', label: t('prayer.weekly'), icon: 'calendar-week' },
        ]}
      />

      {view === 'day' ? (
        <>
          <Row justify="space-between">
            <IconButton icon="chevron-left" label={t('common.previousDay')} onPress={() => setOffset((o) => o - 1)} />
            <Pressable onPress={() => setOffset(0)} accessibilityRole="button" style={{ alignItems: 'center', flex: 1 }}>
              <Text variant="subtitle" align="center">
                {isToday ? t('common.today') : formatGregorian(keyToUtcNoon(dateKey), { locale: intlLocale(lang), style: 'long', timeZone: 'UTC' })}
              </Text>
              <Text variant="caption" color="secondary" align="center">
                {formatHijri(gregorianKeyToHijri(dateKey, hijriAdj), lang)}
              </Text>
            </Pressable>
            <IconButton icon="chevron-right" label={t('common.nextDay')} onPress={() => setOffset((o) => o + 1)} />
          </Row>

          <Card padding={0}>
            {TIMINGS.map((n, i) => {
              const isPrayer = n !== 'sunrise';
              const active = isToday && vm.next.name === n && vm.next.dayOfNext === vm.todayKey;
              const current = isToday && vm.next.current === n;
              const status = isPrayer ? log.data?.[n as PrayerName] : undefined;
              const mode = isPrayer ? notif.perPrayer[n as PrayerName].mode : null;
              return (
                <View key={n}>
                  {i > 0 ? <Divider inset={spacing.lg} /> : null}
                  <Pressable
                    disabled={!isPrayer || day[n].getTime() > vm.now.getTime()}
                    onPress={() => isPrayer && setSheet(n as PrayerName)}
                    accessibilityRole={isPrayer ? 'button' : 'text'}
                    accessibilityLabel={`${label(n)} ${vm.formatTime(day[n])}${status ? ', ' + t(`tracker.status.${status}`) : ''}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: spacing.lg,
                      paddingVertical: 14,
                      gap: 14,
                      backgroundColor: active ? colors.secondaryContainer : current ? colors.primaryContainer + '66' : 'transparent',
                      borderRadius: active ? radius.lg : 0,
                    }}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: active ? colors.gold : colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={PRAYER_ICONS[n]} size={21} color={active ? '#FFFFFF' : 'primary'} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="subtitle" weight={active ? 'bold' : 'semibold'}>
                        {label(n)}
                      </Text>
                      {status ? (
                        <Row gap={4}>
                          <Icon name={STATUS_META[status].icon} size={13} color="success" />
                          <Text variant="caption" color="onSurfaceVariant">
                            {t(`tracker.status.${status}`)}
                          </Text>
                        </Row>
                      ) : active ? (
                        <Text variant="caption" color="onSecondaryContainer">
                          {t('prayer.upNext')}
                        </Text>
                      ) : null}
                    </View>
                    <Text variant="title" weight="bold">
                      {vm.formatTime(day[n])}
                    </Text>
                    {mode ? (
                      <IconButton icon={MODE_ICON[mode]} size={38} label={t('prayer.alertMode', { mode: t(`notifModes.${mode}`) })} onPress={() => cycleMode(n as PrayerName)} color={mode === 'off' ? colors.outline : colors.primary} />
                    ) : (
                      <View style={{ width: 38 }} />
                    )}
                  </Pressable>
                </View>
              );
            })}
          </Card>

          <Row gap={spacing.sm} wrap>
            <Chip icon="clock-start" label={`${t('prayer.imsak')} ${vm.formatTime(day.imsak)}`} />
            <Chip icon="white-balance-sunny" label={`${t('planner.nafl.ishraq')} ${vm.formatTime(ishraqTime(day))}`} />
            <Chip icon="weather-sunny" label={`${t('planner.nafl.duha')} ${vm.formatTime(duhaTime(day))}`} />
            <Chip icon="weather-night" label={`${t('prayer.midnight')} ${vm.formatTime(day.midnight)}`} />
            <Chip icon="star-shooting-outline" label={`${t('prayer.lastThird')} ${vm.formatTime(day.lastThird)}`} />
          </Row>
        </>
      ) : (
        <Card padding={0}>
          <Row style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }} gap={0}>
            <Text variant="caption" weight="bold" color="onSurfaceVariant" style={{ width: 64 }}>
              {t('prayer.date')}
            </Text>
            {PRAYERS.map((p) => (
              <Text key={p} variant="caption" weight="bold" color="onSurfaceVariant" align="center" style={{ flex: 1 }} numberOfLines={1}>
                {t(`prayers.${p}`)}
              </Text>
            ))}
          </Row>
          {Array.from({ length: 7 }).map((_, i) => {
            const key = addDays(vm.todayKey, i);
            const d = vm.dayFor(key);
            return (
              <View key={key} style={{ backgroundColor: i === 0 ? colors.secondaryContainer : i % 2 ? colors.surfaceContainerLow : 'transparent' }}>
                <Row style={{ paddingHorizontal: spacing.md, paddingVertical: 10 }} gap={0}>
                  <View style={{ width: 64 }}>
                    <Text variant="caption" weight="bold">
                      {formatGregorian(keyToUtcNoon(key), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' })}
                    </Text>
                    <Text variant="caption" color="onSurfaceVariant">
                      {formatGregorian(keyToUtcNoon(key), { locale: intlLocale(lang), style: 'short', timeZone: 'UTC' })}
                    </Text>
                  </View>
                  {PRAYERS.map((p) => (
                    <Text key={p} variant="caption" align="center" style={{ flex: 1 }} numberOfLines={1} adjustsFontSizeToFit>
                      {vm.formatTime(d[p]).replace(/\s?[AP]M/i, '')}
                    </Text>
                  ))}
                </Row>
              </View>
            );
          })}
        </Card>
      )}

      <SectionHeader title={t('prayer.calculation')} />
      <Card variant="filled" onPress={() => router.push('/settings/prayer')}>
        <Row gap={12}>
          <Icon name="calculator-variant-outline" color="primary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t(`methods.${methodId}`)}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {`${method?.detail ?? ''} · ${t(`madhab.${madhab}`)}`}
            </Text>
          </View>
          <Icon name="chevron-right" />
        </Row>
      </Card>
      <Card variant="filled" onPress={() => router.push('/qibla')}>
        <Row gap={12}>
          <Icon name="compass-rose" color="secondary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t('features.qibla')}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {t('qibla.bearingFromNorth', { deg: Math.round(bearing) })}
            </Text>
          </View>
          <Badge label={`${Math.round(bearing)}°`} />
        </Row>
      </Card>

      <PrayerStatusSheet visible={!!sheet} onClose={() => setSheet(null)} prayer={sheet} date={dateKey} today={vm.todayKey} current={sheet ? log.data?.[sheet] : undefined} />
    </Screen>
  );
}
