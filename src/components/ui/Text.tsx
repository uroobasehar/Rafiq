import React, { createContext, useContext } from 'react';
import { Text as RNText, StyleSheet, type TextProps as RNTextProps, type TextStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, type Palette, type Weight } from '@/theme/tokens';

export type TextVariant = 'display' | 'headline' | 'title' | 'subtitle' | 'body' | 'bodySmall' | 'label' | 'caption' | 'overline';

export const SIZES: Record<TextVariant, number> = {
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

/** True inside one of our <Text>: nested text is a span of its parent and takes no padding of its own. */
const Nested = createContext(false);

/**
 * How far glyphs reach outside the line box, in em (measured on every UI string with Chrome; 95th percentile).
 * Android's TextView clips its drawing to its own bounds vertically and to its content box horizontally, so ink
 * outside them is cut off (the dots under ترتیبات, the start of a word beginning with ک).
 * Nastaliq: ascent 1.904 / descent 0.596 em; ink reaches 2.3 em up and 0.72 em down (1.55 em under ﷺ), and up to
 * 0.45 em past the start of a line. Naskh: ascent 1.069 / descent 0.634; ink reaches 1.2 em up.
 */
const INK = {
  urdu: { ascent: 1.904, descent: 0.596, up: 2.3, down: 1.55 },
  arabic: { ascent: 1.069, descent: 0.634, up: 1.2, down: 0.62 },
  // Quran fonts, measured on every 7th verse word by word.
  hafs: { ascent: 1.172, descent: 0.586, up: 1.22, down: 0.6 },
  amiri: { ascent: 1.815, descent: 0.634, up: 1.85, down: 1.06 },
} as const;
export type InkKind = keyof typeof INK;

/**
 * Padding that keeps glyph ink inside an Android text view, with negative margins of the same size so the layout
 * does not change. `fs` font size, `lh` line height.
 */
export function inkRoom(kind: InkKind, fs: number, lh: number): { top: number; bottom: number } {
  const m = INK[kind];
  const half = (lh - fs * (m.ascent + m.descent)) / 2;
  return {
    top: Math.ceil(Math.max(0, fs * m.up - (fs * m.ascent + half))),
    bottom: Math.ceil(Math.max(0, fs * m.down - (fs * m.descent + half))),
  };
}

export function inkRoomStyle(kind: InkKind, fs: number, lh: number): TextStyle | undefined {
  const { top, bottom } = inkRoom(kind, fs, lh);
  return top || bottom ? { paddingTop: top, paddingBottom: bottom, marginTop: -top, marginBottom: -bottom } : undefined;
}

const NBSP = '\u00A0';

/**
 * Room for Nastaliq's overhang at the start (right) and end of a line: non-breaking spaces (0.15 em each in Noto
 * Nastaliq), three before ک / گ, whose top stroke reaches furthest. Padding cannot do this on Android: TextView
 * clips sideways at the inner edge of its padding.
 */
function padUrdu(children: React.ReactNode): React.ReactNode {
  const list = React.Children.toArray(children);
  const firstIdx = list.findIndex((c) => typeof c === 'string' || typeof c === 'number');
  if (firstIdx < 0) return children;
  let lastIdx = -1;
  list.forEach((c, i) => {
    if (typeof c === 'string' || typeof c === 'number') lastIdx = i;
  });
  return list.map((c, i) => {
    if (typeof c !== 'string' && typeof c !== 'number') return c;
    let t = String(c);
    if (i === firstIdx) {
      const lead = t.trimStart()[0];
      t = (lead === 'ک' || lead === 'گ' ? NBSP.repeat(3) : NBSP.repeat(2)) + t;
    }
    if (i === lastIdx) {
      // Final ر ز ڑ ژ ے and ی sweep past the end of the word in Nastaliq: give them a second space.
      const tail = t.trimEnd().slice(-1);
      t = t + ('رزڑژےیں'.includes(tail) ? NBSP + NBSP : NBSP);
    }
    return t;
  });
}

function num(v: unknown): number | null {
  return typeof v === 'number' ? v : null;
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
  const nested = useContext(Nested);
  // Vertical room for the ink outside the line box: padding (inside the view's bounds, so Android draws it) offset by
  // the same negative margin, so the text takes exactly the space it did before.
  let room: TextStyle | null = null;
  if (!nested && s !== 'latin') {
    const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
    const fs = num(flat.fontSize) ?? fontSize;
    const lh = num(flat.lineHeight) ?? Math.round(fontSize * lineFactor);
    const kind: InkKind = flat.fontFamily === fonts.quran.hafs ? 'hafs' : flat.fontFamily === fonts.quran.amiri ? 'amiri' : s;
    const { top, bottom } = inkRoom(kind, fs, lh);
    const pt = num(flat.paddingTop) ?? num(flat.paddingVertical) ?? num(flat.padding) ?? 0;
    const pb = num(flat.paddingBottom) ?? num(flat.paddingVertical) ?? num(flat.padding) ?? 0;
    const mt = num(flat.marginTop) ?? num(flat.marginVertical) ?? num(flat.margin) ?? 0;
    const mb = num(flat.marginBottom) ?? num(flat.marginVertical) ?? num(flat.margin) ?? 0;
    if (top || bottom) room = { paddingTop: pt + top, paddingBottom: pb + bottom, marginTop: mt - top, marginBottom: mb - bottom };
  }
  const content = !nested && s === 'urdu' ? padUrdu(children) : children;
  // Android's shrink-to-fit has no floor of its own (it goes down to 4 dp), and it shrinks whenever the line height is
  // taller than the box it sits in, however short the text: never below 60 %.
  const fit = rest.adjustsFontSizeToFit ? { minimumFontScale: rest.minimumFontScale ?? 0.6 } : null;
  return (
    <Nested.Provider value>
    <RNText
      {...rest}
      {...fit}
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
        room,
      ]}
    >
      {content}
    </RNText>
    </Nested.Provider>
  );
}
