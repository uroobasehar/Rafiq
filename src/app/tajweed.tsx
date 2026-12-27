import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { TajweedWord } from '@/components/Tajweed';
import { Button, Card, Chip, Row, Text } from '@/components/ui';
import { tajweedColor, tajweedScheme, TAJWEED_SCHEMES, type TajweedRun, type TajweedSchemeId } from '@/core/tajweed';
import { getAyahTexts, getSurahs, getTajweedRuns, getTajweedShapes } from '@/data/repositories/quranRepository';
import { TAJWEED_RULES } from '@/data/tajweedRules';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { adaptQuranText } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

/** Juz ʿAmma: examples come from the short surahs people know best. */
const FROM = 5673;
const TO = 6236;

interface Example {
  ayahId: number;
  surahName: string;
  ayah: number;
  word: string;
  offset: number;
}

/** For each colour of a scheme, one real word from the Quran that shows it (the first in Juz ʿAmma). */
async function findExamples(scheme: number, legendSize: number): Promise<(Example | null)[]> {
  const [runs, verses, surahs] = await Promise.all([getTajweedRuns(scheme, FROM, TO), getAyahTexts(FROM, TO), getSurahs()]);
  const out: (Example | null)[] = Array.from({ length: legendSize }, () => null);
  for (const v of verses) {
    const rs: TajweedRun[] = runs.get(v.id) ?? [];
    for (const r of rs) {
      if (out[r.legend]) continue;
      const start = v.text.lastIndexOf(' ', r.start - 1) + 1;
      const endSpace = v.text.indexOf(' ', r.end);
      const end = endSpace < 0 ? v.text.length : endSpace;
      const word = v.text.slice(start, end);
      if (word.length > 14) continue;
      out[r.legend] = { ayahId: v.id, surahName: surahs[v.surah - 1]?.nameAr ?? '', ayah: v.ayah, word, offset: start };
    }
    if (out.every(Boolean)) break;
  }
  return out;
}

export default function TajweedRulesScreen() {
  const { t, lang } = useT();
  const { colors, dark } = useTheme();
  const pref = useSettings((s) => s.tajweed);
  const quranFont = useSettings((s) => s.quranFont);
  const set = useSettings((s) => s.set);
  const [id, setId] = useState<TajweedSchemeId>(pref === 'off' ? 'indopak7' : pref);
  const scheme = tajweedScheme(id)!;
  const examples = useAsync(() => findExamples(scheme.index, scheme.legend.length), [scheme.index]);
  const runs = useAsync(() => getTajweedRuns(scheme.index, FROM, TO), [scheme.index]);
  const shapes = useAsync(() => getTajweedShapes(quranFont === 'hafs' ? 0 : 1, FROM, TO), [quranFont]);
  const lookup = runs.data ? { scheme, runs: runs.data, shapes: shapes.data ?? new Map() } : null;
  const names: Record<TajweedSchemeId, string> = { indopak7: t('tajweed.indopak7'), indopak4: t('tajweed.indopak4'), arabic: t('tajweed.arabic') };
  const using = pref === id;
  return (
    <Screen back title={t('tajweedRules.title')} subtitle={t('tajweedRules.subtitle')}>
      <Row gap={8} wrap>
        {TAJWEED_SCHEMES.map((s) => (
          <Chip key={s.id} label={names[s.id]} selected={id === s.id} onPress={() => setId(s.id)} />
        ))}
      </Row>
      <Button
        variant={using ? 'tonal' : 'filled'}
        icon={using ? 'check' : 'palette-outline'}
        label={using ? t('tajweedRules.inUse') : t('tajweedRules.use')}
        onPress={() => set({ tajweed: id })}
        disabled={using}
      />
      {scheme.legend.map((e, i) => {
        const color = tajweedColor(e.color, dark);
        const ex = examples.data?.[i];
        const text = TAJWEED_RULES[id][i];
        return (
          <Card key={`${id}-${i}`} padding={0} style={{ overflow: 'hidden' }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={{ width: 6, backgroundColor: color }} />
              <View style={{ flex: 1, padding: spacing.lg, gap: spacing.sm }}>
                <Row gap={10}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: color }} />
                  <Text variant="subtitle" style={{ flex: 1 }}>
                    {lang === 'ur' ? e.label.ur : lang === 'ar' ? e.label.ar : e.label.en}
                  </Text>
                  {lang !== 'ar' ? (
                    <Text variant="label" script="arabic" color="onSurfaceVariant">
                      {e.label.ar}
                    </Text>
                  ) : null}
                </Row>
                {text ? <Text variant="bodySmall" color="onSurfaceVariant">{lang === 'ur' ? text.ur : lang === 'ar' ? text.ar : text.en}</Text> : null}
                {ex ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surfaceContainerLow, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 4 }}>
                    <Text variant="caption" color="onSurfaceVariant" style={{ flex: 1 }}>
                      {t('tajweedRules.example', { ref: `${ex.surahName} ${ex.ayah}` })}
                    </Text>
                    <TajweedWord
                      text={ex.word}
                      offset={ex.offset}
                      ayahId={ex.ayahId}
                      tajweed={lookup}
                      adapt={(s) => adaptQuranText(s, quranFont)}
                      style={{ fontFamily: quranFont === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri, fontSize: 30, lineHeight: 58, color: colors.onSurface, writingDirection: 'rtl' }}
                    />
                  </View>
                ) : null}
              </View>
            </View>
          </Card>
        );
      })}
      <Text variant="caption" color="onSurfaceVariant" align="center">
        {t('tajweedRules.note')}
      </Text>
    </Screen>
  );
}
