import React from 'react';
import { Text as RNText, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, type Palette, type Weight } from '@/theme/tokens';

export type TextVariant = 'display' | 'headline' | 'title' | 'subtitle' | 'body' | 'bodySmall' | 'label' | 'caption' | 'overline';

const SIZES: Record<TextVariant, number> = {
  display: 34,
  headline: 26,
  title: 20,
  subtitle: 17,
  body: 15,
  bodySmall: 13.5,
  label: 13,
  caption: 11.5,
  overline: 11,
};

const DEFAULT_WEIGHT: Record<TextVariant, Weight> = {
  display: 'heavy',
  headline: 'bold',
  title: 'bold',
  subtitle: 'semibold',
  body: 'regular',
  bodySmall: 'regular',
  label: 'semibold',
  caption: 'medium',
  overline: 'bold',
};

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  weight?: Weight;
  color?: keyof Palette | (string & {});
  align?: 'auto' | 'left' | 'right' | 'center' | 'start' | 'end';
  /** Force a script (e.g. Latin numbers, Arabic dua) regardless of UI language. */
  script?: 'latin' | 'arabic' | 'urdu';
  size?: number;
  tabular?: boolean;
}

export function Text({ variant = 'body', weight, color = 'onSurface', align, script, size, tabular, style, children, ...rest }: TextProps) {
  const theme = useTheme();
  const s = script ?? (theme.lang === 'ar' ? 'arabic' : theme.lang === 'ur' ? 'urdu' : 'latin');
  const w = weight ?? DEFAULT_WEIGHT[variant];
  const base = (size ?? SIZES[variant]) * theme.scale;
  // Nastaliq glyphs are visually large; trim the size slightly and give generous line height.
  const fontSize = s === 'urdu' ? base * 0.92 : s === 'arabic' ? base * 1.02 : base;
  const lineFactor = s === 'urdu' ? 1.9 : s === 'arabic' ? 1.55 : variant === 'display' || variant === 'headline' ? 1.18 : 1.38;
  const resolvedColor = (theme.colors as unknown as Record<string, string>)[color] ?? color;
  const rtl = s !== 'latin' || theme.isRTL;
  const textAlign: TextStyle['textAlign'] =
    align === 'center'
      ? 'center'
      : align === 'start'
        ? rtl ? 'right' : 'left'
        : align === 'end'
          ? rtl ? 'left' : 'right'
          : align && align !== 'auto'
            ? align
            : theme.isRTL
              ? 'right'
              : 'left';
  return (
    <RNText
      {...rest}
      maxFontSizeMultiplier={1.6}
      style={[
        {
          fontFamily: fonts[s][w],
          fontSize,
          lineHeight: Math.round(fontSize * lineFactor),
          color: resolvedColor,
          textAlign,
          writingDirection: s === 'latin' && !theme.isRTL ? 'ltr' : rtl ? 'rtl' : 'auto',
          letterSpacing: variant === 'overline' && s === 'latin' ? 1.2 : 0,
          textTransform: variant === 'overline' && s === 'latin' ? 'uppercase' : 'none',
          fontVariant: tabular ? ['tabular-nums'] : undefined,
        },
        style,
      ]}
    >
      {children}
    </RNText>
  );
}
