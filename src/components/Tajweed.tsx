import { Fragment, useMemo } from 'react';
import { Text as RNText, View, type TextStyle } from 'react-native';
import { splitWords } from '@/core/mushafLayout';
import { bridgeJoins, tajweedClips, tajweedColor, tajweedPieces, tajweedScheme, TAJWEED_SCHEMES, type TajweedRun, type TajweedScheme, type TajweedSchemeId, type WordShapes } from '@/core/tajweed';
import { getTajweedRuns, getTajweedShapes } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { Chip, Text } from './ui';

export interface TajweedLookup {
  scheme: TajweedScheme;
  runs: Map<number, TajweedRun[]>;
  /** Where the coloured letters of each word are drawn in the current Quran font (empty if unknown). */
  shapes: Map<number, WordShapes>;
}

/** The colour runs of verses `fromId`…`toId` in the reader's chosen scheme, or null when colours are off. */
export function useTajweed(fromId: number | null | undefined, toId: number | null | undefined): TajweedLookup | null {
  const pref = useSettings((s) => s.tajweed);
  const font = useSettings((s) => s.quranFont);
  const scheme = tajweedScheme(pref);
  const data = useAsync(
    async () => {
      if (!scheme || !fromId || !toId) return null;
      const [runs, shapes] = await Promise.all([getTajweedRuns(scheme.index, fromId, toId), getTajweedShapes(font === 'hafs' ? 0 : 1, fromId, toId)]);
      return { runs, shapes };
    },
    [scheme?.index, font, fromId, toId],
  );
  return scheme && data.data ? { scheme, runs: data.data.runs, shapes: data.data.shapes } : null;
}

/**
 * One word with its tajweed colours, drawn exactly as without colours: the word is drawn once in `style`, and for
 * each coloured stretch the same word is drawn again in the tajweed colour on top, clipped to the letters' extent.
 * Android shapes each styled piece of a text separately, so colouring with nested text would break the word's
 * joins and ligatures and make it wider; this way the width, the joins and the line fit never change.
 * Words without known positions fall back to nested text.
 */
export function TajweedWord({
  text,
  offset,
  ayahId,
  tajweed,
  adapt,
  style,
  onPress,
  fixedSize,
}: {
  text: string;
  offset: number;
  ayahId: number;
  tajweed: TajweedLookup | null;
  adapt?: (s: string) => string;
  /** Ignore the system font size (Mushaf pages, whose lines are fitted to the page width). */
  fixedSize?: boolean;
  /** The word's text style. Vertical padding (room for marks) is kept on the coloured copies too. */
  style: TextStyle;
  onPress?: () => void;
}) {
  const { dark } = useTheme();
  const a = adapt ?? ((s: string) => s);
  const runs = tajweed?.runs.get(ayahId);
  const clips = tajweed && runs && offset >= 0 ? tajweedClips(text, offset, runs, tajweed.shapes.get(ayahId)) : [];
  if (clips == null) {
    return (
      <RNText allowFontScaling={!fixedSize} onPress={onPress} suppressHighlighting style={style}>
        <TajweedPieces text={text} offset={offset} ayahId={ayahId} tajweed={tajweed} adapt={adapt} />
      </RNText>
    );
  }
  const plain = (
    <RNText allowFontScaling={!fixedSize} onPress={onPress} suppressHighlighting style={style}>
      {a(text)}
    </RNText>
  );
  if (!clips.length || !tajweed) return plain;
  const padTop = Number(style.paddingTop ?? 0);
  const padBottom = Number(style.paddingBottom ?? 0);
  // The copies sit exactly over the drawn word: same box (padding included), no margins, no background.
  const copy: TextStyle = { ...style, margin: 0, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, backgroundColor: 'transparent', position: 'absolute', top: 0 };
  return (
    <View style={{ direction: 'ltr', marginTop: style.marginTop, marginBottom: style.marginBottom }}>
      <RNText allowFontScaling={!fixedSize} onPress={onPress} suppressHighlighting style={{ ...style, marginTop: 0, marginBottom: 0 }}>
        {a(text)}
      </RNText>
      {clips.map((c, i) => {
        const w = c.r - c.l;
        return (
          <View
            key={i}
            pointerEvents="none"
            style={{ position: 'absolute', top: 0, bottom: 0, left: `${c.l / 10}%`, width: `${w / 10}%`, overflow: 'hidden', direction: 'ltr' }}
          >
            <RNText allowFontScaling={!fixedSize}
              numberOfLines={1}
              ellipsizeMode="clip"
              style={{ ...copy, left: `${(-c.l / w) * 100}%`, width: `${(1000 / w) * 100}%`, paddingTop: padTop, paddingBottom: padBottom, color: tajweedColor(tajweed.scheme.legend[c.legend]?.color ?? '#000000', dark) }}
            >
              {a(text)}
            </RNText>
          </View>
        );
      })}
    </View>
  );
}

/**
 * A verse (or any text that starts with the verse text of `ayahId`) as a run of separately drawn words that wrap
 * like a paragraph, each with its tajweed colours (see TajweedWord).
 */
export function TajweedVerse({
  text,
  ayahId,
  tajweed,
  adapt,
  style,
  center,
  onPress,
}: {
  text: string;
  ayahId: number;
  tajweed: TajweedLookup;
  adapt?: (s: string) => string;
  style: TextStyle;
  center?: boolean;
  onPress?: () => void;
}) {
  const words = useMemo(() => {
    const out: { w: string; at: number }[] = [];
    for (const w of splitWords(text)) {
      const prev = out[out.length - 1];
      const from = prev && prev.at >= 0 ? prev.at + prev.w.length : 0;
      out.push({ w, at: text.indexOf(w, from) });
    }
    return out;
  }, [text]);
  const fs = Number(style.fontSize ?? 24);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', direction: 'rtl', justifyContent: center ? 'center' : 'flex-start', columnGap: fs * 0.28 }}>
      {words.map(({ w, at }, i) => (
        <TajweedWord key={i} text={w} offset={at} ayahId={ayahId} tajweed={tajweed} adapt={adapt} style={style} onPress={onPress} />
      ))}
    </View>
  );
}

/**
 * Children for a Quran <Text>: the coloured and plain pieces of `text`, which starts at `offset` in verse `ayahId`.
 * Nested <Text> keeps the word shaped as one (only the colour changes), so letters stay joined.
 */
export function TajweedPieces({
  text,
  offset,
  ayahId,
  tajweed,
  adapt,
}: {
  text: string;
  offset: number;
  ayahId: number;
  tajweed: TajweedLookup | null;
  adapt?: (s: string) => string;
}) {
  const { dark } = useTheme();
  const a = adapt ?? ((s: string) => s);
  const runs = tajweed?.runs.get(ayahId);
  if (!tajweed || !runs || offset < 0) return <>{a(text)}</>;
  const pieces = bridgeJoins(tajweedPieces(text, offset, runs));
  return (
    <>
      {pieces.map((p, i) =>
        p.legend == null ? (
          <Fragment key={i}>{a(p.text)}</Fragment>
        ) : (
          <RNText key={i} style={{ color: tajweedColor(tajweed.scheme.legend[p.legend]?.color ?? '#000000', dark) }}>
            {a(p.text)}
          </RNText>
        ),
      )}
    </>
  );
}

function legendLabel(e: TajweedScheme['legend'][number], lang: string) {
  return lang === 'ur' ? e.label.ur : lang === 'ar' ? e.label.ar : e.label.en;
}

/** One line of colour dots with their names, as printed at the foot of a tajweed mushaf. */
export function TajweedLegend({ scheme, compact }: { scheme: TajweedScheme; compact?: boolean }) {
  const { lang } = useT();
  const { dark } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: compact ? 10 : 14, rowGap: 4 }}>
      {scheme.legend.map((e, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          <View style={{ width: compact ? 8 : 10, height: compact ? 8 : 10, borderRadius: 999, backgroundColor: tajweedColor(e.color, dark) }} />
          <Text size={compact ? 11 : 12} color="onSurfaceVariant">
            {legendLabel(e, lang)}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Off / scheme chips with the chosen scheme's legend below. */
export function TajweedPicker() {
  const { t } = useT();
  const pref = useSettings((s) => s.tajweed);
  const set = useSettings((s) => s.set);
  const scheme = useMemo(() => tajweedScheme(pref), [pref]);
  const names: Record<TajweedSchemeId, string> = {
    indopak7: t('tajweed.indopak7'),
    indopak4: t('tajweed.indopak4'),
    arabic: t('tajweed.arabic'),
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Chip label={t('tajweed.off')} selected={pref === 'off'} onPress={() => set({ tajweed: 'off' })} />
        {TAJWEED_SCHEMES.map((s) => (
          <Chip key={s.id} icon="palette-outline" label={names[s.id]} selected={pref === s.id} onPress={() => set({ tajweed: s.id })} />
        ))}
      </View>
      {scheme ? <TajweedLegend scheme={scheme} /> : null}
    </View>
  );
}
