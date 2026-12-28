import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { PRAYER_ICONS, STATUS_META } from '@/components/islamic';
import { PrayerStatusSheet } from '@/components/prayer';
import { Screen } from '@/components/Screen';
import { Badge, Card, Chip, Divider, haptic, HeroCard, Icon, IconButton, Row, SectionHeader, Segmented, Text } from '@/components/ui';
import { METHODS, PRAYERS, type PrayerName, type TimingName } from '@/core/prayer';
import { qiblaBearing } from '@/core/qibla';
import { addDays, clockParts, formatGregorian, keyToUtcNoon, localizeDigits } from '@/core/time';
import { formatHijri, gregorianKeyToHijri } from '@/core/hijri';
import { getDayLog, getMissedCounts, type PrayerStatus } from '@/data/repositories/prayerRepository';
import { qazaOwed, totalOwed } from '@/core/qaza';
import { setPrayerMark, useMarkedLog } from '@/stores/prayerMarks';
import { naflTimes } from '@/core/planner';
import { toast } from '@/components/Toaster';
import { intlLocale, useT } from '@/i18n';
import { useSettings, type AzanMode } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

const MODE_ICON: Record<AzanMode, React.ComponentProps<typeof Icon>['name']> = {
  azan: 'volume-high',
  notify: 'bell-ring-outline',
  silent: 'vibrate',
  off: 'bell-off-outline',
};
const MODE_ORDER: AzanMode[] = ['azan', 'notify', 'silent', 'off'];
const NAFL = ['tahajjud', 'ishraq', 'chasht', 'awwabin'] as const;
const NAFL_SETTING = { tahajjud: 'lastThird', ishraq: 'ishraq', chasht: 'chasht', awwabin: 'awwabin' } as const;
const NAFL_ICON: Record<(typeof NAFL)[number], React.ComponentProps<typeof Icon>['name']> = {
  tahajjud: 'weather-night',
  ishraq: 'white-balance-sunny',
  chasht: 'weather-sunny',
  awwabin: 'weather-sunset-down',
};

/** A tick box for "prayed on time": one tap marks it, another clears it. Other statuses show their own icon. */
function PrayedCheck({ status, disabled, label, onToggle }: { status?: PrayerStatus; disabled: boolean; label: string; onToggle: () => void }) {
  const { colors } = useTheme();
  const tone = status ? STATUS_META[status].tone : null;
  const fill = status === 'excused' ? colors.tertiary : tone === 'error' ? colors.error : tone === 'warning' ? colors.warning : tone === 'gold' ? colors.gold : colors.success;
  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: !!status, disabled }}
      accessibilityLabel={label}
      style={{
        width: 30,
        height: 30,
        borderRadius: 9,
        borderWidth: status ? 0 : 2,
        borderColor: disabled ? colors.outlineVariant : colors.outline,
        backgroundColor: status ? fill : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.45 : 1,
      }}
    >
      {status ? <Icon name={status === 'ontime' ? 'check-bold' : STATUS_META[status].icon} size={18} color="#FFFFFF" /> : null}
    </Pressable>
  );
}

/** The day's rows: the five prayers, sunrise, and sunset just before Maghrib (both shown for reference). */
const ROWS: (TimingName | 'sunset')[] = ['fajr', 'sunrise', 'dhuhr', 'asr', 'sunset', 'maghrib', 'isha'];

export default function PrayerScreen() {
  const vm = usePrayerTimes(1000);
  // Narrow phones (under ~380 dp) get a tighter row so the prayer name keeps its own line next to the time and buttons.
  const compact = useWindowDimensions().width < 380;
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
  const nafl = useMemo(() => naflTimes(day, vm.dayFor(addDays(dateKey, 1)).fajr), [vm, day, dateKey]);
  // The log belongs to one day: while another day's log loads, nothing is shown as ticked.
  const logged = useAsync(async () => ({ date: dateKey, log: await getDayLog(dateKey) }), [dateKey]);
  const qaza = useSettings((s) => s.qaza);
  const missedCounts = useAsync(getMissedCounts, []);
  const qazaLeft = totalOwed(qazaOwed(missedCounts.data ?? {}, qaza), qaza);
  const ready = logged.data?.date === dateKey;
  const dayLog = useMarkedLog(dateKey, ready ? logged.data?.log : undefined);
  const isToday = offset === 0;
  const c = clockParts(vm.remainingMs);
  const method = METHODS.find((m) => m.id === methodId);
  const bearing = qiblaBearing(vm.location.latitude, vm.location.longitude);

  const cycleMode = (p: PrayerName) => {
    const cur = notif.perPrayer[p].mode;
    const next = MODE_ORDER[(MODE_ORDER.indexOf(cur) + 1) % MODE_ORDER.length];
    setSettings({ notifications: { ...notif, perPrayer: { ...notif.perPrayer, [p]: { ...notif.perPrayer[p], mode: next } } } });
  };

  const label = (n: TimingName | 'sunset') => (n === 'dhuhr' && day.isFriday ? t('prayers.jumuah') : t(`prayers.${n}`));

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

          <Card padding={0} style={{ overflow: 'hidden' }}>
            {ROWS.map((n, i) => {
              const isPrayer = n !== 'sunrise' && n !== 'sunset';
              const active = isToday && vm.next.name === n && vm.next.dayOfNext === vm.todayKey;
              const current = isToday && vm.next.current === n;
              const status = isPrayer ? dayLog[n as PrayerName] : undefined;
              const mode = isPrayer ? notif.perPrayer[n as PrayerName].mode : null;
              return (
                <View key={n}>
                  {i > 0 ? <Divider inset={spacing.lg} /> : null}
                  <Pressable
                    disabled={!isPrayer || day[n].getTime() > vm.now.getTime()}
                    onPress={() => {
                      if (!isPrayer) return;
                      if (status === 'excused') toast(t('cycle.excusedTap'), 'flower-tulip-outline');
                      else setSheet(n as PrayerName);
                    }}
                    accessibilityRole={isPrayer ? 'button' : 'text'}
                    accessibilityLabel={`${label(n)} ${vm.formatTime(day[n])}${status ? ', ' + t(`tracker.status.${status}`) : ''}`}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      paddingHorizontal: compact ? spacing.md : spacing.lg,
                      paddingVertical: 14,
                      gap: compact ? 8 : 14,
                      backgroundColor: active ? colors.secondaryContainer : current ? colors.primaryContainer : 'transparent',
                    }}
                  >
                    <View style={{ width: compact ? 34 : 40, height: compact ? 34 : 40, borderRadius: compact ? 12 : 14, backgroundColor: active ? colors.gold : colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={n === 'sunset' ? 'weather-sunset-down' : PRAYER_ICONS[n]} size={compact ? 19 : 21} color={active ? '#FFFFFF' : 'primary'} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="subtitle" weight={active ? 'bold' : 'semibold'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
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
                      ) : current ? (
                        <Row gap={4}>
                          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
                          <Text variant="caption" color="primary">
                            {t('prayer.nowTime')}
                          </Text>
                        </Row>
                      ) : null}
                    </View>
                    <Text variant={compact ? 'subtitle' : 'title'} weight="bold" numberOfLines={1}>
                      {vm.formatTime(day[n])}
                    </Text>
                    {mode ? (
                      <IconButton icon={MODE_ICON[mode]} size={compact ? 32 : 36} label={t('prayer.alertMode', { mode: t(`notifModes.${mode}`) })} onPress={() => cycleMode(n as PrayerName)} color={mode === 'off' ? colors.outline : colors.primary} />
                    ) : (
                      <View style={{ width: compact ? 32 : 36 }} />
                    )}
                    {isPrayer ? (
                      <PrayedCheck
                        status={status}
                        disabled={!ready || status === 'excused' || day[n].getTime() > vm.now.getTime()}
                        label={t('prayer.markOnTime', { prayer: label(n) })}
                        onToggle={() => {
                          haptic(status ? 'light' : 'success');
                          setPrayerMark(dateKey, n as PrayerName, status ? null : 'ontime', vm.todayKey);
                        }}
                      />
                    ) : (
                      <View style={{ width: 30 }} />
                    )}
                  </Pressable>
                </View>
              );
            })}
          </Card>

          <SectionHeader title={t('nafl.title')} icon="star-crescent" />
          <Card padding={0}>
            {NAFL.map((k, i) => {
              const w = nafl[k];
              const on = notif[NAFL_SETTING[k]];
              return (
                <View key={k}>
                  {i > 0 ? <Divider inset={spacing.lg} /> : null}
                  <Row gap={12} style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tertiary + '1F', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={NAFL_ICON[k]} size={21} color="tertiary" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text variant="subtitle">{t(`nafl.${k}`)}</Text>
                      <Text variant="caption" color="onSurfaceVariant" numberOfLines={3}>
                        {t(`nafl.${k}Hint`)}
                      </Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text variant="subtitle" weight="bold">
                        {vm.formatTime(w.start)}
                      </Text>
                      {w.end ? (
                        <Text variant="caption" color="onSurfaceVariant">
                          {t('nafl.until', { time: vm.formatTime(w.end) })}
                        </Text>
                      ) : null}
                    </View>
                    <IconButton
                      icon={on ? 'bell-ring' : 'bell-outline'}
                      size={38}
                      color={on ? colors.primary : colors.outline}
                      label={on ? t('nafl.reminderOff', { prayer: t(`nafl.${k}`) }) : t('nafl.reminderOn', { prayer: t(`nafl.${k}`) })}
                      onPress={() => {
                        setSettings({ notifications: { ...notif, [NAFL_SETTING[k]]: !on } });
                        toast(on ? t('nafl.turnedOff', { prayer: t(`nafl.${k}`) }) : t('nafl.turnedOn', { prayer: t(`nafl.${k}`), time: vm.formatTime(w.start) }), on ? 'bell-off-outline' : 'bell-ring');
                      }}
                    />
                  </Row>
                </View>
              );
            })}
          </Card>
          <Row gap={spacing.sm} wrap>
            <Chip icon="clock-start" label={`${t('prayer.imsak')} ${vm.formatTime(day.imsak)}`} />
            <Chip icon="weather-night" label={`${t('prayer.midnight')} ${vm.formatTime(day.midnight)}`} />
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

      <SectionHeader title={t('qaza.title')} icon="history" />
      <Card variant="filled" onPress={() => router.push('/qaza')}>
        <Row gap={12}>
          <Icon name="history" color="primary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{qazaLeft ? t('qaza.owed', { count: qazaLeft }) : t('qaza.linkNone')}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {t('qaza.cardHint')}
            </Text>
          </View>
          <Icon name="chevron-right" />
        </Row>
      </Card>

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

      <PrayerStatusSheet visible={!!sheet} onClose={() => setSheet(null)} prayer={sheet} date={dateKey} today={vm.todayKey} current={sheet ? dayLog[sheet] : undefined} />
    </Screen>
  );
}
