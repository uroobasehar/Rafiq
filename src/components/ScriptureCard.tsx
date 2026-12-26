import React from 'react';
import { Pressable, View } from 'react-native';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { ArabicText, QuranText, TranslationText } from './islamic';
import { Icon, IconButton, Row, Text, type IconName } from './ui';

/** Compact EN | UR switch for a translation (two letters each, so it fits beside a card's other actions). */
export function LangToggle({ value, onChange, onDark }: { value: 'en' | 'ur' | null; onChange: (v: 'en' | 'ur') => void; onDark?: boolean }) {
  const { colors } = useTheme();
  const { t } = useT();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={t('home.translationSwitch')}
      style={{ flexDirection: 'row', direction: 'ltr', borderRadius: 999, padding: 2, backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.surfaceContainerHigh }}
    >
      {(['en', 'ur'] as const).map((v) => {
        const on = value === v;
        return (
          <Pressable
            key={v}
            onPress={() => onChange(v)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={v === 'en' ? 'English' : 'اردو'}
            hitSlop={4}
            style={{ minWidth: 34, height: 26, paddingHorizontal: 8, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? colors.primary : 'transparent' }}
          >
            <Text variant="caption" weight="bold" script="latin" color={on ? colors.onPrimary : onDark ? 'rgba(255,255,255,0.8)' : colors.onSurfaceVariant}>
              {v === 'en' ? 'EN' : 'UR'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export interface CardAction {
  icon: IconName;
  label: string;
  onPress: () => void;
}

/**
 * The top line of a content card: what it is on the left (surah and verse, or the hadith's source), and its actions
 * on the right — the translation switch, then icon buttons — all on one line.
 */
export function CardTopBar({
  label,
  icon,
  tone = 'emerald',
  lang,
  onLang,
  actions = [],
}: {
  label: string;
  icon?: IconName;
  tone?: 'emerald' | 'gold';
  lang?: 'en' | 'ur' | null;
  onLang?: (v: 'en' | 'ur') => void;
  actions?: CardAction[];
}) {
  const { colors } = useTheme();
  const bg = tone === 'gold' ? colors.secondaryContainer : colors.primaryContainer;
  const fg = tone === 'gold' ? colors.onSecondaryContainer : colors.onPrimaryContainer;
  return (
    <Row gap={6} style={{ minHeight: 36 }}>
      <View style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 }}>
        {icon ? <Icon name={icon} size={14} color={fg} /> : null}
        <Text variant="caption" weight="bold" color={fg} numberOfLines={1} style={{ flexShrink: 1 }}>
          {label}
        </Text>
      </View>
      <View style={{ flex: 1 }} />
      {onLang ? <LangToggle value={lang ?? null} onChange={onLang} /> : null}
      {actions.map((a) => (
        <IconButton key={a.icon} icon={a.icon} size={34} label={a.label} onPress={a.onPress} />
      ))}
    </Row>
  );
}

/** A hairline with a small star in the middle, between a card's top line and its text. */
export function Ornament() {
  const { colors } = useTheme();
  return (
    <Row gap={8} style={{ marginVertical: 2 }}>
      <View style={{ flex: 1, height: 1, backgroundColor: colors.outlineVariant }} />
      <Icon name="star-four-points-outline" size={12} color={colors.gold} />
      <View style={{ flex: 1, height: 1, backgroundColor: colors.outlineVariant }} />
    </Row>
  );
}

/**
 * A verse, hadith or dua: top line (reference + actions), the Arabic, its translation and an optional footnote
 * (narrator, grade). One design for every card of this kind in the app.
 */
export function ScriptureCard({
  label,
  icon,
  tone,
  lang,
  onLang,
  actions,
  arabic,
  quran,
  arabicSize,
  translation,
  footer,
  children,
  onPress,
}: {
  label: string;
  icon?: IconName;
  tone?: 'emerald' | 'gold';
  lang?: 'en' | 'ur' | null;
  onLang?: (v: 'en' | 'ur') => void;
  actions?: CardAction[];
  arabic: string;
  /** Quranic text (Quran font) rather than Arabic prose. */
  quran?: boolean;
  arabicSize?: number;
  translation?: string | null;
  footer?: string | null;
  children?: React.ReactNode;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <CardTopBar label={label} icon={icon} tone={tone} lang={lang} onLang={onLang} actions={actions} />
      <Ornament />
      {quran ? <QuranText size={arabicSize ?? 24}>{arabic}</QuranText> : <ArabicText size={arabicSize ?? 21}>{arabic}</ArabicText>}
      {translation ? <TranslationText lang={lang === 'ur' ? 'ur' : 'en'}>{translation}</TranslationText> : null}
      {children}
      {footer ? (
        <Row gap={6} style={{ marginTop: 2 }}>
          <Icon name="account-voice" size={14} color="onSurfaceVariant" />
          <Text variant="caption" color="onSurfaceVariant" style={{ flex: 1 }}>
            {footer}
          </Text>
        </Row>
      ) : null}
    </>
  );
  const style = {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.outlineVariant,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.sm,
  } as const;
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [style, { opacity: pressed ? 0.92 : 1 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={style}>{body}</View>
  );
}
