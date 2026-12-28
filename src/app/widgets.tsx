import { Image } from 'expo-image';
import React from 'react';
import { Linking, Platform, View } from 'react-native';
import { LockCardOptions } from '@/components/LockCardSettings';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Icon, Row, SectionHeader, SwitchRow, Text, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const WIDGETS: { key: 'lock' | 'prayer' | 'next' | 'ayah' | 'hourly' | 'goals'; icon: IconName; image: number }[] = [
  { key: 'lock', icon: 'cellphone-lock', image: require('../../assets/images/widget-lock-ayah.png') },
  { key: 'prayer', icon: 'mosque', image: require('../../assets/images/widget-prayer.png') },
  { key: 'next', icon: 'timer-sand', image: require('../../assets/images/widget-next.png') },
  { key: 'ayah', icon: 'book-open-variant', image: require('../../assets/images/widget-ayah.png') },
  { key: 'hourly', icon: 'clock-outline', image: require('../../assets/images/widget-ayah.png') },
  { key: 'goals', icon: 'check-circle-outline', image: require('../../assets/images/widget-goals.png') },
];

/** The lock-screen Ayah card: preview, its translation, and how to put it on the lock screen. */
function LockCardSection() {
  const { t } = useT();
  const { colors } = useTheme();
  const steps = [t('widgetsPage.lockSamsung1'), t('widgetsPage.lockSamsung2'), t('widgetsPage.lockSamsung3'), t('widgetsPage.lockSamsung4')];
  const openGoodLock = async () => {
    for (const url of ['samsungapps://ProductDetail/com.samsung.android.goodlock', 'market://details?id=com.samsung.android.goodlock']) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // try the next store
      }
    }
    void Linking.openURL('https://play.google.com/store/apps/details?id=com.samsung.android.goodlock').catch(() => undefined);
  };
  const addHome = async () => {
    let ok = false;
    try {
      const { requestPinWidget } = await import('react-native-android-widget');
      ok = await requestPinWidget({ widgetName: 'LockAyah' });
    } catch {
      ok = false;
    }
    if (!ok) toast(t('widgetsPage.addHomeFail'), 'widgets-outline');
  };
  return (
    <>
      <SectionHeader title={t('widgetsPage.lockCard')} icon="cellphone-lock" />
      <Card style={{ gap: spacing.md }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('widgetsPage.lockCardHint')}
        </Text>
        <LockCardOptions />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subtitle">{t('widgetsPage.lockSamsungTitle')}</Text>
        {steps.map((st, i) => (
          <Row key={i} gap={10} align="flex-start">
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" weight="bold" script="latin" color={colors.onPrimary}>
                {i + 1}
              </Text>
            </View>
            <Text variant="bodySmall" style={{ flex: 1 }}>
              {st}
            </Text>
          </Row>
        ))}
        {Platform.OS === 'android' ? (
          <Row gap={spacing.sm} wrap style={{ marginTop: spacing.xs }}>
            <Button label={t('widgetsPage.getGoodLock')} icon="download" size="sm" variant="tonal" onPress={() => void openGoodLock()} />
            <Button label={t('widgetsPage.addHome')} icon="plus" size="sm" variant="outlined" onPress={() => void addHome()} />
          </Row>
        ) : null}
        <Text variant="subtitle" style={{ marginTop: spacing.sm }}>
          {t('widgetsPage.lockOtherTitle')}
        </Text>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('widgetsPage.lockOther')}
        </Text>
      </Card>
    </>
  );
}

/** How to add Rafeeq's home-screen widgets, what each shows, and the lock-screen cards that work on every phone. */
export default function WidgetsScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const n = useSettings((s) => s.notifications);
  const update = useSettings((s) => s.update);
  const set = (patch: Partial<typeof n>) => update('notifications', (v) => ({ ...v, ...patch }));
  return (
    <Screen back title={t('widgetsPage.title')} subtitle={t('widgetsPage.subtitle')}>
      {Platform.OS !== 'ios' ? <LockCardSection /> : null}
      <Card variant="tonal" style={{ gap: spacing.sm }}>
        <Text variant="subtitle" color="onPrimaryContainer">
          {t('widgetsPage.howTitle')}
        </Text>
        {[t('widgetsPage.step1'), t('widgetsPage.step2'), t('widgetsPage.step3')].map((s, i) => (
          <Row key={i} gap={10} align="flex-start">
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" weight="bold" script="latin" color={colors.onPrimary}>
                {i + 1}
              </Text>
            </View>
            <Text variant="bodySmall" color="onPrimaryContainer" style={{ flex: 1 }}>
              {s}
            </Text>
          </Row>
        ))}
        {Platform.OS !== 'android' ? (
          <Text variant="caption" color="onPrimaryContainer">
            {t('widgetsPage.androidOnly')}
          </Text>
        ) : null}
      </Card>

      <SectionHeader title={t('widgetsPage.list')} icon="widgets-outline" />
      {WIDGETS.map((w) => (
        <Card key={w.key} padding={spacing.md}>
          <Row gap={spacing.md}>
            <Image source={w.image} style={{ width: 96, height: w.key === 'next' ? 96 : 48, borderRadius: radius.md }} contentFit="cover" accessibilityIgnoresInvertColors />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={6}>
                <Icon name={w.icon} size={16} color="primary" />
                <Text variant="subtitle" style={{ flex: 1 }}>
                  {t(`widgetsPage.${w.key}`)}
                </Text>
              </Row>
              <Text variant="caption" color="onSurfaceVariant">
                {t(`widgetsPage.${w.key}Hint`)}
              </Text>
            </View>
          </Row>
        </Card>
      ))}

      <SectionHeader title={t('widgetsPage.lockTitle')} icon="cellphone-lock" />
      <Card padding={0}>
        <SwitchRow icon="mosque" title={t('lockPrayers.setting')} subtitle={t('lockPrayers.settingHint')} value={n.lockPrayers} onValueChange={(v) => set({ lockPrayers: v })} />
        <SwitchRow icon="cellphone-lock" title={t('notifSettings.hourlyAyah')} subtitle={t('notifSettings.hourlyAyahHint')} value={n.hourlyAyah} onValueChange={(v) => set({ hourlyAyah: v })} />
        {Platform.OS === 'android' ? (
          <SwitchRow icon="wallpaper" title={t('notifSettings.lockWallpaper')} subtitle={t('notifSettings.lockWallpaperHint')} value={n.lockWallpaper} onValueChange={(v) => set({ lockWallpaper: v })} />
        ) : null}
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('notifSettings.lockWidgetHint')}
      </Text>
    </Screen>
  );
}
