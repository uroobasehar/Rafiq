import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import type { Dhikr } from '@/data/content';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { ArabicText, BISMILLAH, QuranText, shareText, TranslationText } from './islamic';
import { toast } from './Toaster';
import { Badge, Card, haptic, Icon, IconButton, Row, Text } from './ui';

function QuranBlocks({ d }: { d: Dhikr }) {
  const { colors } = useTheme();
  const quranFont = useSettings((s) => s.quranFont);
  const segs = d.quran ?? [];
  const groups: { s: number; text: string }[] = [];
  for (const q of segs) {
    const last = groups[groups.length - 1];
    const piece = `${q.text} ${ayahEndMarker(q.a, quranFont)}`;
    if (last && last.s === q.s) last.text += ` ${piece}`;
    else groups.push({ s: q.s, text: piece });
  }
  return (
    <View style={{ gap: spacing.sm }}>
      {groups.map((g, i) => (
        <View key={i}>
          {d.bismillahEach ? (
            <QuranText center size={20} color={colors.primary}>
              {BISMILLAH}
            </QuranText>
          ) : null}
          <QuranText size={24}>{g.text}</QuranText>
        </View>
      ))}
    </View>
  );
}

/** One remembrance with Arabic, transliteration, translation, source and a repetition counter. */
export function DhikrCard({ d, remaining, onCount, index }: { d: Dhikr; remaining?: number; onCount?: () => void; index?: number }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const showTr = useSettings((s) => s.showTransliteration);
  const tr = lang === 'ur' ? d.ur : d.en;
  const done = remaining !== undefined && remaining <= 0;
  const share = `${d.ar}\n\n${tr}\n\n— ${d.ref}\n\nShared via Rafiq`;
  return (
    <Card style={{ gap: spacing.md, borderWidth: done ? 1.5 : 0, borderColor: colors.success, opacity: done ? 0.75 : 1 }}>
      <Row justify="space-between">
        <Row gap={8} style={{ flex: 1 }}>
          {index !== undefined ? (
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" weight="bold" script="latin" color="onSecondaryContainer">
                {index + 1}
              </Text>
            </View>
          ) : null}
          {d.title ? (
            <Text variant="subtitle" numberOfLines={2} style={{ flex: 1 }}>
              {lang === 'ur' ? d.title.ur : d.title.en}
            </Text>
          ) : null}
        </Row>
        <Row gap={0}>
          <IconButton icon="share-variant-outline" size={36} label={t('common.share')} onPress={() => void shareText(share)} />
          <IconButton
            icon="content-copy"
            size={36}
            label={t('common.copy')}
            onPress={() => {
              void Clipboard.setStringAsync(share);
              toast(t('common.copied'), 'content-copy');
            }}
          />
        </Row>
      </Row>
      {d.quran ? <QuranBlocks d={d} /> : <ArabicText size={23}>{d.ar}</ArabicText>}
      {showTr && d.tr ? (
        <Text variant="bodySmall" script="latin" color="secondary" style={{ fontStyle: 'italic' }} align="left">
          {d.tr}
        </Text>
      ) : null}
      <TranslationText lang={lang === 'ur' ? 'ur' : 'en'}>{tr}</TranslationText>
      {d.virtue ? (
        <View style={{ backgroundColor: colors.secondaryContainer, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', gap: 8 }}>
          <Icon name="star-four-points-outline" size={18} color="onSecondaryContainer" />
          <Text variant="bodySmall" color="onSecondaryContainer" style={{ flex: 1 }}>
            {lang === 'ur' ? d.virtue.ur : d.virtue.en}
          </Text>
        </View>
      ) : null}
      <Row justify="space-between" gap={8}>
        <View style={{ flex: 1, gap: 4 }}>
          <Badge tone="emerald" icon="book-check-outline" label={d.ref} />
          {d.grade && d.grade !== 'quran' ? (
            <Text variant="caption" color="onSurfaceVariant">
              {t(`grades.${d.grade}` as 'grades.sahih')}
            </Text>
          ) : null}
        </View>
        {d.quranOpen ? (
          <IconButton icon="book-open-page-variant" variant="tonal" label={t('common.open')} onPress={() => router.push(`/quran/${d.quranOpen!.surah}`)} />
        ) : null}
        {d.tasbeehPreset ? (
          <IconButton icon="counter" variant="tonal" label={t('features.tasbeeh')} onPress={() => router.push({ pathname: '/tasbeeh', params: { preset: d.tasbeehPreset } })} />
        ) : null}
        {remaining !== undefined && onCount ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={done ? t('adhkar.done') : t('adhkar.countA11y', { count: remaining })}
            disabled={done}
            onPress={() => {
              haptic(remaining === 1 ? 'success' : 'light');
              onCount();
            }}
            style={{ minWidth: 92, height: 46, borderRadius: 23, backgroundColor: done ? colors.successContainer : colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, flexDirection: 'row', gap: 6 }}
          >
            <Icon name={done ? 'check' : 'gesture-tap'} size={18} color={done ? colors.success : colors.onPrimary} />
            <Text variant="subtitle" weight="bold" script="latin" color={done ? colors.success : colors.onPrimary}>
              {done ? '✓' : `${remaining}×`}
            </Text>
          </Pressable>
        ) : d.count > 1 ? (
          <Badge tone="gold" label={`${d.count}×`} />
        ) : null}
      </Row>
    </Card>
  );
}
