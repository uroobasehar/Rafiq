import React, { memo } from 'react';
import { Pressable, Text as RNText, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import type { WordStatus } from '@/core/recitation';
import type { QuranFont } from '@/stores/settingsStore';
import { adaptQuranText, ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';

export interface VerseWord {
  /** Index in the whole passage. */
  k: number;
  text: string;
}

/** How the words of a passage are drawn while it is recited. */
export interface WordsLook {
  /** Hide words not yet recited behind solid blocks (hifz); otherwise show them (reading check). */
  hidden: boolean;
  /** Colour recited words green (reading check) rather than the normal text colour (hifz). */
  markCorrect: boolean;
}

/**
 * One verse as separate word boxes. A hidden word is covered by an opaque block (white in light mode, black in dark
 * mode) and its text is not drawn at all, so nothing shows through; it fades in once recited or hinted.
 */
export const VerseWords = memo(function VerseWords({
  ayah,
  words,
  statuses,
  slipped,
  hinted,
  current,
  extras,
  look,
  font,
  fontFamily,
  size,
  onWord,
}: {
  ayah: number;
  words: VerseWord[];
  /** One status per word of this verse, joined with ',' so the row only re-renders when something changed. */
  statuses: string;
  /** Indices (k) of words with a letter said from the wrong place, joined with ','. */
  slipped?: string;
  /** Indices (k) of words shown as a hint, joined with ','. */
  hinted: string;
  /** Index (k) of the next word to recite, or -1 when it isn't in this verse. */
  current: number;
  /** Extra words heard, as "k|heard" joined with '\n' (k = the word they follow, -1 = before the first). */
  extras: string;
  look: WordsLook;
  font: QuranFont;
  fontFamily: string;
  size: number;
  onWord: (k: number) => void;
}) {
  const { colors, dark } = useTheme();
  const status = statuses.split(',') as WordStatus[];
  const hints = new Set(hinted ? hinted.split(',').map(Number) : []);
  const slips = new Set(slipped ? slipped.split(',').map(Number) : []);
  const extraAfter = new Map<number, string[]>();
  for (const line of extras ? extras.split('\n') : []) {
    const [k, heard] = [Number(line.slice(0, line.indexOf('|'))), line.slice(line.indexOf('|') + 1)];
    extraAfter.set(k, [...(extraAfter.get(k) ?? []), heard]);
  }
  const lineH = Math.round(size * 1.85);
  const mask = dark ? '#000000' : '#FFFFFF';
  const extra = (k: number) =>
    extraAfter.get(k)?.map((h, i) => (
      <RNText key={`x${k}-${i}`} style={{ fontSize: Math.round(size * 0.55), lineHeight: lineH, color: colors.error, marginHorizontal: 2 }}>{`+${h}`}</RNText>
    ));

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', direction: 'rtl', marginBottom: 6 }}>
      {words[0]?.k === 0 ? extra(-1) : null}
      {words.map((w, i) => {
        const s = status[i] ?? 'pending';
        const hint = hints.has(w.k);
        const isNext = w.k === current;
        const covered = look.hidden && s === 'pending' && !hint;
        let color: string = colors.onSurface;
        let bg = 'transparent';
        let decoration: 'none' | 'underline' | 'line-through' = 'none';
        if (s === 'correct' && slips.has(w.k)) {
          // Said, but a letter came out from the wrong place (tajweed): its own colour, dotted under.
          color = colors.tertiary;
          bg = colors.tertiary + '22';
          decoration = 'underline';
        } else if (s === 'correct') color = hint ? colors.secondary : look.markCorrect ? colors.success : colors.onSurface;
        else if (s === 'wrong') {
          color = colors.error;
          bg = colors.error + '22';
          decoration = 'underline';
        } else if (s === 'skipped') {
          color = colors.warning;
          bg = colors.warning + '26';
          decoration = 'line-through';
        } else if (hint) color = colors.secondary;
        else if (!look.hidden) color = look.markCorrect ? colors.onSurface : colors.onSurfaceVariant;
        if (covered) bg = mask;
        else if (isNext && s === 'pending') bg = colors.primary + '24';
        return (
          <React.Fragment key={w.k}>
            <Pressable
              onPress={() => onWord(w.k)}
              accessibilityLabel={covered ? undefined : w.text}
              style={{
                marginHorizontal: 2,
                marginVertical: 2,
                paddingHorizontal: 4,
                borderRadius: 7,
                backgroundColor: bg,
                borderWidth: 1.5,
                borderColor: isNext ? colors.primary : covered ? colors.outlineVariant : 'transparent',
              }}
            >
              {covered ? (
                // Kept for its size only: drawn fully transparent with no colour, so the block stays solid.
                <RNText style={{ fontFamily, fontSize: size, lineHeight: lineH, opacity: 0 }} importantForAccessibility="no">
                  {adaptQuranText(w.text, font)}
                </RNText>
              ) : (
                <Animated.Text entering={look.hidden ? FadeIn.duration(260) : undefined} style={{ fontFamily, fontSize: size, lineHeight: lineH, color, textDecorationLine: decoration }}>
                  {adaptQuranText(w.text, font)}
                </Animated.Text>
              )}
            </Pressable>
            {extra(w.k)}
          </React.Fragment>
        );
      })}
      <RNText style={{ fontFamily, fontSize: size, lineHeight: lineH, color: colors.gold, marginHorizontal: 2 }}>{ayahEndMarker(ayah, font)}</RNText>
    </View>
  );
});
