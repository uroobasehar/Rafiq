/**
 * Setup screen Android opens when the Ayah card widget is added (and from the widget's own settings later): the
 * card's translation, how often its verse changes and its height, with a preview. It saves the same settings as
 * the Widgets page, then draws the card and tells Android the widget is ready.
 */
import { useFonts } from 'expo-font';
import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import type { WidgetConfigurationScreenProps } from 'react-native-android-widget';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LockCardOptions } from '@/components/LockCardSettings';
import { Button, Icon, Row, Text } from '@/components/ui';
import { resolveLockLang } from '@/core/lockCard';
import { setLanguage, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { FONT_MAP } from '@/theme/fonts';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { LockAyahWidget } from './RafiqWidgets';
import { buildWidgetModel } from './widgetData';

function Setup({ widgetInfo, renderWidget, setResult }: WidgetConfigurationScreenProps) {
  const { t } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const save = () => {
    // Draw with the choices just made (the stored copy may still be being written).
    const s = useSettings.getState();
    const m = { ...buildWidgetModel(), lockLang: resolveLockLang(s.lockCardLang, s.homeTranslation, s.language), lockEvery: s.lockCardEvery, lockHeight: s.lockCardHeight };
    try {
      renderWidget(<LockAyahWidget m={m} width={widgetInfo.width || undefined} height={widgetInfo.height || undefined} />);
    } catch {
      // the system draws it on its next update
    }
    setResult('ok');
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
        <Row gap={10}>
          <Icon name="cellphone-lock" size={26} color="primary" />
          <Text variant="title" style={{ flex: 1 }}>
            {t('widgetsPage.setupTitle')}
          </Text>
        </Row>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('widgetsPage.lockCardHint')}
        </Text>
        <LockCardOptions />
        <Text variant="caption" color="onSurfaceVariant">
          {t('widgetsPage.setupHint')}
        </Text>
      </ScrollView>
      <Row gap={spacing.sm} style={{ padding: spacing.lg, borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
        <View style={{ flex: 1 }}>
          <Button label={t('widgetsPage.setupCancel')} variant="outlined" onPress={() => setResult('cancel')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={t('widgetsPage.setupSave')} icon="check" onPress={save} />
        </View>
      </Row>
    </View>
  );
}

export function LockCardSetup(props: WidgetConfigurationScreenProps) {
  // This screen runs on its own, outside the app: load the fonts and the saved settings first.
  const [fontsLoaded, fontError] = useFonts(FONT_MAP);
  const hydrated = useSettings((s) => s.hydrated);
  const language = useSettings((s) => s.language);
  // The app's language, once the saved settings are read.
  if (hydrated) setLanguage(language);
  const ready = hydrated;
  // Only the Ayah card has a setup screen; any other widget is simply added.
  useEffect(() => {
    if (props.widgetInfo.widgetName !== 'LockAyah') props.setResult('ok');
  }, [props]);
  if (!ready || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#140C26' }}>
        <ActivityIndicator color="#F3D27A" />
      </View>
    );
  }
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Setup {...props} />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
