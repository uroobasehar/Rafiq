import { useAudioPlayer } from 'expo-audio';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Application from 'expo-application';
import React, { useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';
import { router } from 'expo-router';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Badge, Button, Card, Chip, Divider, Icon, IconButton, ListItem, Row, SectionHeader, Sheet, Stepper, SwitchRow, Text } from '@/components/ui';
import { PRAYERS, type PrayerName } from '@/core/prayer';
import { getVoices, voiceSource, type Voice } from '@/config/sounds';
import { useT } from '@/i18n';
import { exactAlarmsAllowed, notificationPermission, requestExactAlarms, requestNotificationPermission, rescheduleAll, sendTestNotification } from '@/services/notifications';
import { useSettings, type AzanMode, type NotificationSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

const MODES: AzanMode[] = ['azan', 'notify', 'silent', 'off'];
const BEFORE = [0, 5, 10, 15, 20, 30];
const TIMES = ['05:00', '06:00', '07:30', '09:00', '12:00', '13:00', '17:00', '20:00', '21:30'];

export default function NotificationSettingsScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const n = useSettings((s) => s.notifications);
  const set = useSettings((s) => s.set);
  const [perm, setPerm] = useState<'granted' | 'denied' | 'undetermined'>('granted');
  const [exact, setExact] = useState(true);
  const [voiceSheet, setVoiceSheet] = useState<'voice' | 'fajrVoice' | null>(null);
  const [scheduled, setScheduled] = useState<number | null>(null);
  const player = useAudioPlayer(null);
  const voices = getVoices();

  const refresh = async () => {
    setPerm(await notificationPermission());
    setExact(await exactAlarmsAllowed());
  };
  useEffect(() => {
    let alive = true;
    const load = () =>
      void Promise.all([notificationPermission(), exactAlarmsAllowed()]).then(([p, e]) => {
        if (!alive) return;
        setPerm(p);
        setExact(e);
      });
    load();
    // Re-check when returning from the system settings screen.
    const sub = AppState.addEventListener('change', (st) => st === 'active' && load());
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  useEffect(() => () => player.pause(), [player]);

  const update = (patch: Partial<NotificationSettings>) => set({ notifications: { ...n, ...patch } });
  const setPrayer = (p: PrayerName, patch: Partial<NotificationSettings['perPrayer'][PrayerName]>) =>
    update({ perPrayer: { ...n.perPrayer, [p]: { ...n.perPrayer[p], ...patch } } });
  const voiceLabel = (v: Voice) => v.label ?? t(`voices.${v.labelKey}`);
  const current = voices.find((v) => v.id === n.voice) ?? voices[0];
  const fajr = voices.find((v) => v.id === n.fajrVoice) ?? voices[0];

  const preview = (v: Voice) => {
    const asset = voiceSource(v);
    if (asset) {
      player.replace(asset);
      player.play();
    } else {
      void sendTestNotification(v.id).then(() => toast(t('notifSettings.testSent'), 'bell-ring'));
    }
  };

  const openBattery = () => {
    if (Platform.OS !== 'android') return;
    void IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS).catch(() =>
      IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS, { data: `package:${Application.applicationId}` }).catch(() => Linking.openSettings()),
    );
  };

  return (
    <Screen back title={t('settings.notifications')}>
      {perm !== 'granted' ? (
        <Card variant="gold">
          <Row gap={12} align="flex-start">
            <Icon name="bell-alert-outline" color="onSecondaryContainer" />
            <View style={{ flex: 1, gap: spacing.sm }}>
              <Text variant="body" color="onSecondaryContainer">{t('notifSettings.permissionNeeded')}</Text>
              <Button
                label={perm === 'denied' ? t('notifSettings.openSettings') : t('notifSettings.allow')}
                size="sm"
                variant="gold"
                onPress={async () => {
                  if (perm === 'denied') await Linking.openSettings();
                  else await requestNotificationPermission();
                  await refresh();
                  void rescheduleAll('permission');
                }}
              />
            </View>
          </Row>
        </Card>
      ) : null}
      {Platform.OS === 'android' && !exact ? (
        <Card variant="gold">
          <Row gap={12} align="flex-start">
            <Icon name="alarm-check" color="onSecondaryContainer" />
            <View style={{ flex: 1, gap: spacing.sm }}>
              <Text variant="body" color="onSecondaryContainer">{t('notifSettings.exactNeeded')}</Text>
              <Button label={t('notifSettings.allowExact')} size="sm" variant="gold" onPress={async () => { await requestExactAlarms(); await refresh(); void rescheduleAll('exact'); }} />
            </View>
          </Row>
        </Card>
      ) : null}

      <Card padding={0}>
        <SwitchRow icon="bell-ring-outline" title={t('notifSettings.enabled')} subtitle={t('notifSettings.enabledHint')} value={n.enabled} onValueChange={(v) => update({ enabled: v })} />
      </Card>

      <SectionHeader title={t('notifSettings.perPrayer')} />
      <Card padding={0}>
        {PRAYERS.map((p, i) => (
          <View key={p}>
            {i > 0 ? <Divider inset={spacing.lg} /> : null}
            <View style={{ padding: spacing.lg, gap: spacing.sm }}>
              <Text variant="subtitle">{t(`prayers.${p}`)}</Text>
              <Row gap={6} wrap>
                {MODES.map((m) => (
                  <Chip key={m} compact label={t(`notifModes.${m}`)} selected={n.perPrayer[p].mode === m} onPress={() => setPrayer(p, { mode: m })} />
                ))}
              </Row>
              <Row gap={6} wrap>
                <Text variant="caption" color="onSurfaceVariant" style={{ alignSelf: 'center' }}>{t('notifSettings.before')}</Text>
                {BEFORE.map((b) => (
                  <Chip key={b} compact label={b === 0 ? t('common.off') : `${b}′`} selected={n.perPrayer[p].before === b} onPress={() => setPrayer(p, { before: b })} />
                ))}
              </Row>
            </View>
          </View>
        ))}
      </Card>

      <SectionHeader title={t('notifSettings.voice')} />
      <Card padding={0}>
        <ListItem icon="volume-high" title={t('notifSettings.azanVoice')} value={voiceLabel(current)} chevron onPress={() => setVoiceSheet('voice')} />
        <ListItem icon="weather-sunset-up" title={t('notifSettings.fajrVoice')} value={voiceLabel(fajr)} chevron onPress={() => setVoiceSheet('fajrVoice')} />
        <SwitchRow icon="alarm" title={t('notifSettings.alarmMode')} subtitle={t('notifSettings.alarmModeHint')} value={n.alarmClockMode} onValueChange={(v) => update({ alarmClockMode: v })} />
        <SwitchRow icon="white-balance-sunny" title={t('notifSettings.sunrise')} subtitle={t('notifSettings.sunriseHint')} value={n.sunrise} onValueChange={(v) => update({ sunrise: v })} />
      </Card>
      <Text variant="caption" color="onSurfaceVariant">{t('notifSettings.voicesNote')}</Text>

      <SectionHeader title={t('notifSettings.lockScreen')} />
      <Card padding={0}>
        <SwitchRow icon="mosque" title={t('lockPrayers.setting')} subtitle={t('lockPrayers.settingHint')} value={n.lockPrayers} onValueChange={(v) => update({ lockPrayers: v })} />
        <SwitchRow icon="cellphone-lock" title={t('notifSettings.hourlyAyah')} subtitle={t('notifSettings.hourlyAyahHint')} value={n.hourlyAyah} onValueChange={(v) => update({ hourlyAyah: v })} />
        {Platform.OS === 'android' ? (
          <SwitchRow icon="wallpaper" title={t('notifSettings.lockWallpaper')} subtitle={t('notifSettings.lockWallpaperHint')} value={n.lockWallpaper} onValueChange={(v) => update({ lockWallpaper: v })} />
        ) : null}
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {Platform.OS === 'android' ? t('notifSettings.lockWidgetHint') : t('notifSettings.lockIosHint')}
      </Text>

      <SectionHeader title={t('notifSettings.reminders')} />
      <Card padding={0}>
        <SwitchRow icon="weather-sunset-up" title={t('notifSettings.morningAdhkar')} subtitle={t('notifSettings.afterFajr', { minutes: n.morningAdhkar.minutesAfterFajr })} value={n.morningAdhkar.enabled} onValueChange={(v) => update({ morningAdhkar: { ...n.morningAdhkar, enabled: v } })} />
        <SwitchRow icon="weather-sunset-down" title={t('notifSettings.eveningAdhkar')} subtitle={t('notifSettings.afterAsr', { minutes: n.eveningAdhkar.minutesAfterAsr })} value={n.eveningAdhkar.enabled} onValueChange={(v) => update({ eveningAdhkar: { ...n.eveningAdhkar, enabled: v } })} />
        <SwitchRow icon="book-open-variant" title={t('notifSettings.dailyAyah')} subtitle={n.dailyAyah.time} value={n.dailyAyah.enabled} onValueChange={(v) => update({ dailyAyah: { ...n.dailyAyah, enabled: v } })} />
        {n.dailyAyah.enabled ? (
          <Row gap={6} wrap style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
            {TIMES.map((tm) => <Chip key={tm} compact label={tm} selected={n.dailyAyah.time === tm} onPress={() => update({ dailyAyah: { enabled: true, time: tm } })} />)}
          </Row>
        ) : null}
        <SwitchRow icon="format-quote-open" title={t('notifSettings.dailyHadith')} subtitle={n.dailyHadith.time} value={n.dailyHadith.enabled} onValueChange={(v) => update({ dailyHadith: { ...n.dailyHadith, enabled: v } })} />
        {n.dailyHadith.enabled ? (
          <Row gap={6} wrap style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
            {TIMES.map((tm) => <Chip key={tm} compact label={tm} selected={n.dailyHadith.time === tm} onPress={() => update({ dailyHadith: { enabled: true, time: tm } })} />)}
          </Row>
        ) : null}
        <SwitchRow icon="book-heart-outline" title={t('notifSettings.kahf')} value={n.kahfFriday} onValueChange={(v) => update({ kahfFriday: v })} />
        <SwitchRow icon="food-off-outline" title={t('notifSettings.sunnahFasts')} subtitle={t('notifSettings.sunnahFastsHint')} value={n.sunnahFasts} onValueChange={(v) => update({ sunnahFasts: v })} />
        <SwitchRow icon="target" title={t('notifSettings.goals')} subtitle={t('notifSettings.goalsHint')} value={n.goalReminders} onValueChange={(v) => update({ goalReminders: v })} />
        <ListItem icon="format-list-checks" title={t('notifSettings.routineReminders')} subtitle={t('notifSettings.routineRemindersHint')} chevron onPress={() => router.push('/routine')} />
        <SwitchRow icon="weather-night" title={t('notifSettings.tahajjud')} value={n.lastThird} onValueChange={(v) => update({ lastThird: v })} />
        <SwitchRow icon="white-balance-sunny" title={t('nafl.ishraq')} subtitle={t('nafl.ishraqHint')} value={n.ishraq} onValueChange={(v) => update({ ishraq: v })} />
        <SwitchRow icon="weather-sunny" title={t('nafl.chasht')} subtitle={t('nafl.chashtHint')} value={n.chasht} onValueChange={(v) => update({ chasht: v })} />
        <SwitchRow icon="weather-sunset-down" title={t('nafl.awwabin')} subtitle={t('nafl.awwabinHint')} value={n.awwabin} onValueChange={(v) => update({ awwabin: v })} />
      </Card>

      <SectionHeader title={t('features.ramadan')} />
      <Card padding={0}>
        <SwitchRow icon="weather-night-partly-cloudy" title={t('notifSettings.sehri')} value={n.ramadan.sehri} onValueChange={(v) => update({ ramadan: { ...n.ramadan, sehri: v } })} />
        <ListItem title={t('notifSettings.sehriBefore')} trailing={<Stepper label={t('notifSettings.sehriBefore')} value={n.ramadan.sehriMinutesBefore} min={10} max={90} step={5} format={(v) => `${v}′`} onChange={(v) => update({ ramadan: { ...n.ramadan, sehriMinutesBefore: v } })} />} />
        <SwitchRow icon="food-variant" title={t('notifSettings.iftar')} value={n.ramadan.iftar} onValueChange={(v) => update({ ramadan: { ...n.ramadan, iftar: v } })} />
        <ListItem title={t('notifSettings.iftarBefore')} trailing={<Stepper label={t('notifSettings.iftarBefore')} value={n.ramadan.iftarMinutesBefore} min={0} max={60} step={5} format={(v) => `${v}′`} onChange={(v) => update({ ramadan: { ...n.ramadan, iftarMinutesBefore: v } })} />} />
      </Card>

      <SectionHeader title={t('notifSettings.reliability')} />
      <Card variant="filled" style={{ gap: spacing.md }}>
        <Text variant="bodySmall" color="onSurfaceVariant">{t('notifSettings.reliabilityHint')}</Text>
        <Row gap={8} wrap>
          {Platform.OS === 'android' ? <Button label={t('notifSettings.battery')} icon="battery-heart-variant" size="sm" variant="outlined" onPress={openBattery} /> : null}
          <Button label={t('notifSettings.test')} icon="bell-ring" size="sm" variant="tonal" onPress={() => void sendTestNotification(n.voice).then(() => toast(t('notifSettings.testSent'), 'bell-ring'))} />
          <Button label={t('notifSettings.replan')} icon="calendar-refresh" size="sm" variant="tonal" onPress={() => void rescheduleAll('manual').then((c) => setScheduled(c))} />
        </Row>
        {scheduled !== null ? <Badge tone="success" icon="check" label={t('notifSettings.scheduledCount', { count: scheduled })} /> : null}
      </Card>

      <Sheet visible={!!voiceSheet} onClose={() => { player.pause(); setVoiceSheet(null); }} title={voiceSheet === 'fajrVoice' ? t('notifSettings.fajrVoice') : t('notifSettings.azanVoice')}>
        {voices.map((v) => {
          const selected = (voiceSheet === 'fajrVoice' ? n.fajrVoice : n.voice) === v.id;
          return (
            <ListItem
              key={v.id}
              icon={selected ? 'radiobox-marked' : 'radiobox-blank'}
              iconBg="transparent"
              title={voiceLabel(v)}
              subtitle={v.labelKey === 'custom' ? t('voices.customHint') : t(`voices.${v.labelKey}Hint`)}
              trailing={v.file ? <IconButton icon="play-circle-outline" label={t('notifSettings.preview')} onPress={() => preview(v)} color={colors.primary} /> : null}
              onPress={() => update(voiceSheet === 'fajrVoice' ? { fajrVoice: v.id } : { voice: v.id })}
            />
          );
        })}
      </Sheet>
    </Screen>
  );
}
