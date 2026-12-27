import { Fragment, useMemo } from 'react';
import { Text as RNText, View } from 'react-native';
import { bridgeJoins, tajweedColor, tajweedPieces, tajweedScheme, TAJWEED_SCHEMES, type TajweedRun, type TajweedScheme, type TajweedSchemeId } from '@/core/tajweed';
import { getTajweedRuns } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { Chip, Text } from './ui';

export interface TajweedLookup {
  scheme: TajweedScheme;
  runs: Map<number, TajweedRun[]>;
}

/** The colour runs of verses `fromId`…`toId` in the reader's chosen scheme, or null when colours are off. */
export function useTajweed(fromId: number | null | undefined, toId: number | null | undefined): TajweedLookup | null {
  const pref = useSettings((s) => s.tajweed);
  const scheme = tajweedScheme(pref);
  const runs = useAsync(
    () => (scheme && fromId && toId ? getTajweedRuns(scheme.index, fromId, toId) : Promise.resolve(null)),
    [scheme?.index, fromId, toId],
  );
  return scheme && runs.data ? { scheme, runs: runs.data } : null;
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
