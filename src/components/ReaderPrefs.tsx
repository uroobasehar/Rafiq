import React from 'react';
import { View } from 'react-native';
import { useT } from '@/i18n';
import { useSettings, type TranslationPref } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { BISMILLAH, QuranText } from './islamic';
import { TajweedPicker } from './Tajweed';
import { Chip, Row, Sheet, Stepper, Text } from './ui';

/** Display preferences sheet shared by the verse reader and the Mushaf. */
export function ReaderPrefs({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useT();
  const s = useSettings();
  const { colors } = useTheme();
  const translations: { v: TranslationPref; label: string }[] = [
    { v: 'auto', label: t('quran.trAuto') },
    { v: 'en', label: 'English' },
    { v: 'ur', label: 'اردو' },
    { v: 'none', label: t('quran.trNone') },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} title={t('quran.displaySettings')}>
      <View style={{ backgroundColor: colors.surfaceContainer, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg }}>
        <QuranText size={s.arabicSize} center>
          {BISMILLAH}
        </QuranText>
      </View>
      <Row justify="space-between">
        <Text variant="subtitle">{t('quran.arabicSize')}</Text>
        <Stepper label={t('quran.arabicSize')} value={s.arabicSize} min={18} max={48} step={2} onChange={(v) => s.set({ arabicSize: v })} />
      </Row>
      <Row justify="space-between" style={{ marginTop: spacing.md }}>
        <Text variant="subtitle">{t('quran.translationSize')}</Text>
        <Stepper label={t('quran.translationSize')} value={s.translationSize} min={12} max={26} step={1} onChange={(v) => s.set({ translationSize: v })} />
      </Row>
      <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.lg }}>
        {t('quran.font')}
      </Text>
      <Row gap={8} style={{ marginTop: 8 }}>
        <Chip label="KFGQPC Hafs" selected={s.quranFont === 'hafs'} onPress={() => s.set({ quranFont: 'hafs' })} />
        <Chip label="Amiri Quran" selected={s.quranFont === 'amiri'} onPress={() => s.set({ quranFont: 'amiri' })} />
      </Row>
      <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.lg }}>
        {t('quran.translation')}
      </Text>
      <Row gap={8} wrap style={{ marginTop: 8 }}>
        {translations.map((o) => (
          <Chip key={o.v} label={o.label} selected={s.translation === o.v} onPress={() => s.set({ translation: o.v })} />
        ))}
      </Row>
      <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.lg, marginBottom: 8 }}>
        {t('tajweed.title')}
      </Text>
      <TajweedPicker />
      <Row gap={8} wrap style={{ marginTop: spacing.lg }}>
        <Chip icon="cellphone-screenshot" label={t('quran.keepScreenOn')} selected={s.keepScreenOn} onPress={() => s.set({ keepScreenOn: !s.keepScreenOn })} />
        <Chip icon="arrow-down-circle-outline" label={t('quran.autoScroll')} selected={s.audioAutoScroll} onPress={() => s.set({ audioAutoScroll: !s.audioAutoScroll })} />
        <Chip icon="format-list-numbered-rtl" label={t('settings.mushafMarkers')} selected={s.mushafMarkers} onPress={() => s.set({ mushafMarkers: !s.mushafMarkers })} />
      </Row>
    </Sheet>
  );
}
