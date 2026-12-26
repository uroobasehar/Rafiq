import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { BISMILLAH, QuranText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Card, Chip, Divider, ListItem, Row, SectionHeader, Stepper, SwitchRow, Text } from '@/components/ui';
import { RECITERS } from '@/config/reciters';
import { useT } from '@/i18n';
import { clearAllAudio, downloadedSizeMb, playSurah, stopAudio } from '@/services/quranAudio';
import { clearTafsir, tafsirStorage } from '@/services/tafsir';
import { TajweedPicker } from '@/components/Tajweed';
import { useAsync } from '@/viewmodels/common';
import { useSettings, type TranslationPref } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export default function QuranSettings() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const s = useSettings();
  const [size, setSize] = useState(() => downloadedSizeMb());
  const tafsirStore = useAsync(tafsirStorage, []);
  const translations: { v: TranslationPref; label: string }[] = [
    { v: 'auto', label: t('quran.trAuto') },
    { v: 'en', label: 'English — Saheeh International' },
    { v: 'ur', label: 'اردو — ابو الاعلیٰ مودودی' },
    { v: 'none', label: t('quran.trNone') },
  ];
  return (
    <Screen back title={t('settings.quran')}>
      <Card variant="filled">
        <QuranText center>{BISMILLAH}</QuranText>
      </Card>
      <Card style={{ gap: spacing.md }}>
        <Row justify="space-between">
          <Text variant="subtitle">{t('quran.arabicSize')}</Text>
          <Stepper label={t('quran.arabicSize')} value={s.arabicSize} min={18} max={48} step={2} onChange={(v) => s.set({ arabicSize: v })} />
        </Row>
        <Row justify="space-between">
          <Text variant="subtitle">{t('quran.translationSize')}</Text>
          <Stepper label={t('quran.translationSize')} value={s.translationSize} min={12} max={26} onChange={(v) => s.set({ translationSize: v })} />
        </Row>
        <Text variant="label" color="onSurfaceVariant">{t('quran.font')}</Text>
        <Row gap={8} wrap>
          <Chip label="KFGQPC Uthmanic Hafs" selected={s.quranFont === 'hafs'} onPress={() => s.set({ quranFont: 'hafs' })} />
          <Chip label="Amiri Quran" selected={s.quranFont === 'amiri'} onPress={() => s.set({ quranFont: 'amiri' })} />
        </Row>
      </Card>

      <SectionHeader title={t('settings.mushafLayout')} />
      <Card padding={0}>
        {([15, 16] as const).map((l) => (
          <ListItem
            key={l}
            icon={s.mushafLayout === l ? 'radiobox-marked' : 'radiobox-blank'}
            iconBg="transparent"
            title={t(`settings.layout${l}` as 'settings.layout15')}
            subtitle={t(`settings.layout${l}Hint` as 'settings.layout15Hint')}
            onPress={() => s.set({ mushafLayout: l })}
          />
        ))}
      </Card>
      <Card padding={0}>
        <SwitchRow icon="format-list-numbered-rtl" title={t('settings.mushafMarkers')} subtitle={t('settings.mushafMarkersHint')} value={s.mushafMarkers} onValueChange={(v) => s.set({ mushafMarkers: v })} />
        <ListItem
          icon="file-pdf-box"
          title={t('pdf.title')}
          subtitle={s.mushafSource === 'text' ? t('pdf.settingsHint') : t('pdf.reading', { name: s.pdfMushafs.find((p) => p.id === s.mushafSource)?.name ?? '' })}
          chevron
          onPress={() => router.push('/settings/pdf-mushaf')}
        />
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('settings.layoutNote')}
      </Text>

      <SectionHeader title={t('tajweed.title')} />
      <Card style={{ gap: spacing.sm }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('tajweed.hint')}
        </Text>
        <TajweedPicker />
      </Card>

      <SectionHeader title={t('tafsir.settingsTitle')} />
      <Card padding={0}>
        {(['auto', 'ur', 'en'] as const).map((v) => (
          <ListItem
            key={v}
            icon={s.tafsirLang === v ? 'radiobox-marked' : 'radiobox-blank'}
            iconBg="transparent"
            title={v === 'auto' ? t('tafsir.langAuto') : v === 'ur' ? t('tafsir.urdu') : t('tafsir.english')}
            onPress={() => s.set({ tafsirLang: v })}
          />
        ))}
        <ListItem
          icon="database-outline"
          title={t('tafsir.storage', { count: tafsirStore.data?.surahs ?? 0 })}
          subtitle={t('tafsir.storageHint')}
          trailing={
            <Chip
              icon="trash-can-outline"
              label={t('common.clear')}
              onPress={() =>
                void clearTafsir().then(() => {
                  tafsirStore.reload();
                  toast(t('tafsir.cleared'));
                })
              }
            />
          }
        />
      </Card>

      <SectionHeader title={t('quran.translation')} />
      <Card padding={0}>
        {translations.map((o) => (
          <ListItem key={o.v} icon={s.translation === o.v ? 'radiobox-marked' : 'radiobox-blank'} iconBg="transparent" title={o.label} onPress={() => s.set({ translation: o.v })} />
        ))}
      </Card>

      <SectionHeader title={t('settings.reciter')} />
      <Card padding={0}>
        {RECITERS.map((r, i) => (
          <View key={r.id}>
            {i > 0 ? <Divider inset={spacing.lg} /> : null}
            <ListItem
              icon={s.reciter === r.id ? 'radiobox-marked' : 'radiobox-blank'}
              iconBg="transparent"
              title={lang === 'en' ? r.name : r.nameAr}
              subtitle={t(`audio.style.${r.style}`)}
              trailing={
                <Chip
                  compact
                  icon="play"
                  label={t('notifSettings.preview')}
                  onPress={() => {
                    s.set({ reciter: r.id });
                    stopAudio();
                    void playSurah(1, 1, { rangeEnd: 2 });
                  }}
                />
              }
              onPress={() => s.set({ reciter: r.id })}
            />
          </View>
        ))}
      </Card>

      <SectionHeader title={t('settings.playback')} />
      <Card padding={0}>
        <ListItem title={t('audio.repeatEach')} trailing={<Stepper label={t('audio.repeatEach')} value={s.audioRepeatAyah} min={1} max={10} onChange={(v) => s.set({ audioRepeatAyah: v })} format={(v) => `×${v}`} />} />
        <SwitchRow icon="arrow-down-circle-outline" title={t('quran.autoScroll')} value={s.audioAutoScroll} onValueChange={(v) => s.set({ audioAutoScroll: v })} />
        <SwitchRow icon="cellphone-screenshot" title={t('quran.keepScreenOn')} value={s.keepScreenOn} onValueChange={(v) => s.set({ keepScreenOn: v })} />
        <SwitchRow icon="alphabetical" title={t('adhkar.transliteration')} value={s.showTransliteration} onValueChange={(v) => s.set({ showTransliteration: v })} />
      </Card>

      <SectionHeader title={t('settings.offline')} />
      <Card padding={0}>
        <ListItem icon="download-circle-outline" title={t('offlineAudio.hubTitle')} subtitle={t('offlineAudio.hubSubtitle')} chevron onPress={() => router.push('/settings/audio-downloads')} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="body">{t('settings.offlineText')}</Text>
        <View style={{ backgroundColor: colors.surfaceContainer, borderRadius: radius.md, padding: spacing.md }}>
          <Text variant="subtitle">{t('settings.audioStorage', { mb: size })}</Text>
        </View>
        <Chip
          icon="trash-can-outline"
          label={t('settings.clearAudio')}
          onPress={() =>
            Alert.alert(t('settings.clearAudio'), t('settings.clearAudioConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                  clearAllAudio();
                  setSize(downloadedSizeMb());
                  toast(t('settings.audioCleared'));
                },
              },
            ])
          }
        />
      </Card>
    </Screen>
  );
}
