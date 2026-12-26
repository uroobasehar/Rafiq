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
import { Ornament } from './ScriptureCard';
import { Badge, haptic, Icon, IconButton, Row, Text } from './ui';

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

/** One remembrance: its number, title and tap counter on top; the Arabic, transliteration and translation; then its source and actions. */
export function DhikrCard({ d, remaining, onCount, index }: { d: Dhikr; remaining?: number; onCount?: () => void; index?: number }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const showTr = useSettings((s) => s.showTransliteration);
  const tr = lang === 'ur' ? d.ur : d.en;
  const done = remaining !== undefined && remaining <= 0;
  const share = `${d.ar}\n\n${tr}\n\n— ${d.ref}\n\nShared via Rafiq`;
  const counting = remaining !== undefined && !!onCount;
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.xl,
        borderWidth: done ? 1.5 : 1,
        borderColor: done ? colors.success : colors.outlineVariant,
        paddingHorizontal: spacing.lg,
        paddingTop: spacing.md,
        paddingBottom: spacing.md,
        gap: spacing.sm,
        opacity: done ? 0.8 : 1,
      }}
    >
      <Row gap={10} style={{ minHeight: 40 }}>
        {index !== undefined ? (
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="caption" weight="bold" script="latin" color="onSecondaryContainer">
              {index + 1}
            </Text>
          </View>
        ) : null}
        <Text variant="subtitle" numberOfLines={2} style={{ flex: 1 }}>
          {d.title ? (lang === 'ur' ? d.title.ur : d.title.en) : ''}
        </Text>
        {counting ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={done ? t('adhkar.done') : t('adhkar.countA11y', { count: remaining })}
            disabled={done}
            hitSlop={6}
            onPress={() => {
              haptic(remaining === 1 ? 'success' : 'light');
              onCount!();
            }}
            style={({ pressed }) => ({
              minWidth: 78,
              height: 40,
              borderRadius: 20,
              paddingHorizontal: 14,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              backgroundColor: done ? colors.successContainer : colors.primary,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <Icon name={done ? 'check' : 'gesture-tap'} size={18} color={done ? colors.success : colors.onPrimary} />
            <Text variant="subtitle" weight="bold" script="latin" color={done ? colors.success : colors.onPrimary}>
              {done ? t('adhkar.done') : `${remaining}×`}
            </Text>
          </Pressable>
        ) : d.count > 1 ? (
          <Badge tone="gold" label={`${d.count}×`} />
        ) : null}
      </Row>
      <Ornament />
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
      <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginTop: 2 }} />
      <Row gap={8} align="center">
        <View style={{ flex: 1, gap: 2 }}>
          <Row gap={6} align="flex-start">
            <Icon name="book-check-outline" size={15} color="primary" />
            <Text variant="caption" weight="semibold" color="primary" style={{ flex: 1 }}>
              {d.ref}
            </Text>
          </Row>
          {d.grade && d.grade !== 'quran' ? (
            <Text variant="caption" color="onSurfaceVariant" style={{ marginStart: 21 }}>
              {t(`grades.${d.grade}` as 'grades.sahih')}
            </Text>
          ) : null}
        </View>
        {d.quranOpen ? <IconButton icon="book-open-page-variant" size={34} label={t('common.open')} onPress={() => router.push(`/quran/${d.quranOpen!.surah}`)} /> : null}
        {d.tasbeehPreset ? <IconButton icon="counter" size={34} label={t('features.tasbeeh')} onPress={() => router.push({ pathname: '/tasbeeh', params: { preset: d.tasbeehPreset } })} /> : null}
        <IconButton icon="share-variant-outline" size={34} label={t('common.share')} onPress={() => void shareText(share)} />
        <IconButton
          icon="content-copy"
          size={34}
          label={t('common.copy')}
          onPress={() => {
            void Clipboard.setStringAsync(share);
            toast(t('common.copied'), 'content-copy');
          }}
        />
      </Row>
    </View>
  );
}
