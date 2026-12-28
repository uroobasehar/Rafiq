import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, Text as RNText, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Dhikr } from '@/data/content';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useCardLang } from '@/viewmodels/cardLang';
import { ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { ArabicText, BISMILLAH, QuranText, shareText, TranslationText } from './islamic';
import { toast } from './Toaster';
import { LangToggle, Ornament } from './ScriptureCard';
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

/** An eight-pointed star (two squares, as in ۞), centred in a `size` box. */
function starPath(size: number, inset: number) {
  const c = size / 2;
  const r = c - inset;
  let d = '';
  for (let i = 0; i < 16; i++) {
    // Points of the two squares alternate with the inner corners where their edges cross.
    const rr = i % 2 === 0 ? r : r * 0.765;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(c + rr * Math.cos(a)).toFixed(2)},${(c + rr * Math.sin(a)).toFixed(2)}`;
  }
  return `${d}Z`;
}

/** The remembrance's number on a gold eight-pointed star. */
function SerialStar({ n }: { n: number }) {
  const { colors } = useTheme();
  const size = 36;
  const label = String(n);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={label}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Defs>
          <LinearGradient id="serialGold" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.goldSoft} />
            <Stop offset="1" stopColor={colors.gold} />
          </LinearGradient>
        </Defs>
        <Path d={starPath(size, 1)} fill="url(#serialGold)" stroke={colors.gold} strokeWidth={0.8} />
        <Circle cx={size / 2} cy={size / 2} r={size * 0.29} fill={colors.surface} stroke={colors.gold} strokeWidth={0.8} />
      </Svg>
      <RNText
        allowFontScaling={false}
        style={{ fontFamily: fonts.latin.bold, fontSize: label.length > 2 ? 10 : 12.5, lineHeight: 15, color: colors.primary, textAlign: 'center', includeFontPadding: false }}
      >
        {label}
      </RNText>
    </View>
  );
}

/** Tap counter: a ring that fills as the remembrance is repeated, the count still to go in its middle. */
function CounterRing({ remaining, total, onCount }: { remaining: number; total: number; onCount: () => void }) {
  const { t } = useT();
  const { colors } = useTheme();
  const size = 46;
  const stroke = 3.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const done = remaining <= 0;
  const progress = total > 0 ? Math.min(1, Math.max(0, (total - remaining) / total)) : 0;
  const tint = done ? colors.success : colors.primary;
  const label = String(remaining);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={done ? t('adhkar.done') : t('adhkar.countA11y', { count: remaining })}
      disabled={done}
      hitSlop={8}
      onPress={() => {
        haptic(remaining === 1 ? 'success' : 'light');
        onCount();
      }}
      style={({ pressed }) => ({ width: size, height: size, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.9 : 1 }] })}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r - stroke} fill={done ? colors.successContainer : colors.primaryContainer} />
        <Circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={tint + '2E'} strokeWidth={stroke} />
        {progress > 0 ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={tint}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${circ * progress} ${circ}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </Svg>
      {done ? (
        <Icon name="check-bold" size={20} color={colors.success} />
      ) : (
        <RNText
          allowFontScaling={false}
          style={{ fontFamily: fonts.latin.bold, fontSize: label.length > 2 ? 12 : 15, lineHeight: 18, color: colors.onPrimaryContainer, textAlign: 'center', includeFontPadding: false }}
        >
          {label}
        </RNText>
      )}
    </Pressable>
  );
}

/** One remembrance: its number, then the actions with the tap counter at their end; its title; the Arabic, transliteration and translation; its source at the foot. */
export function DhikrCard({ d, remaining, onCount, index }: { d: Dhikr; remaining?: number; onCount?: () => void; index?: number }) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const showTr = useSettings((s) => s.showTransliteration);
  // This card's own EN | UR switch, starting from the default for duas (Settings).
  const [trLang, setTrLang] = useCardLang('dua');
  const tr = trLang === 'ur' ? d.ur : d.en;
  const done = remaining !== undefined && remaining <= 0;
  const share = `${d.ar}\n\n${tr}\n\n— ${d.ref}\n\nShared via Rafeeq`;
  const counting = remaining !== undefined && !!onCount;
  const title = d.title ? (lang === 'ur' ? d.title.ur : d.title.en) : '';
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
      <Row gap={4} style={{ minHeight: 46 }}>
        {index !== undefined ? <SerialStar n={index + 1} /> : null}
        <View style={{ flex: 1 }} />
        <LangToggle value={trLang} onChange={setTrLang} />
        {d.quranOpen ? <IconButton icon="book-open-page-variant" size={32} label={t('common.open')} onPress={() => router.push(`/quran/${d.quranOpen!.surah}`)} /> : null}
        {d.tasbeehPreset ? <IconButton icon="counter" size={32} label={t('features.tasbeeh')} onPress={() => router.push({ pathname: '/tasbeeh', params: { preset: d.tasbeehPreset } })} /> : null}
        <IconButton
          icon="content-copy"
          size={32}
          label={t('common.copy')}
          onPress={() => {
            void Clipboard.setStringAsync(share);
            toast(t('common.copied'), 'content-copy');
          }}
        />
        <IconButton icon="share-variant-outline" size={32} label={t('common.share')} onPress={() => void shareText(share)} />
        {counting ? <CounterRing remaining={remaining!} total={d.count} onCount={onCount!} /> : d.count > 1 ? <Badge tone="gold" label={`${d.count}×`} /> : null}
      </Row>
      {title ? (
        <Text variant="subtitle" style={{ marginTop: -2 }}>
          {title}
        </Text>
      ) : null}
      <Ornament />
      {d.quran ? <QuranBlocks d={d} /> : <ArabicText size={23}>{d.ar}</ArabicText>}
      {showTr && d.tr ? (
        <Text variant="bodySmall" script="latin" color="secondary" style={{ fontStyle: 'italic' }} align="left">
          {d.tr}
        </Text>
      ) : null}
      <TranslationText lang={trLang}>{tr}</TranslationText>
      {d.virtue ? (
        <View style={{ backgroundColor: colors.secondaryContainer, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', gap: 8 }}>
          <Icon name="star-four-points-outline" size={18} color="onSecondaryContainer" />
          <Text variant="bodySmall" color="onSecondaryContainer" style={{ flex: 1 }}>
            {trLang === 'ur' ? d.virtue.ur : d.virtue.en}
          </Text>
        </View>
      ) : null}
      <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginTop: 2 }} />
      <View style={{ gap: 2 }}>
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
    </View>
  );
}
