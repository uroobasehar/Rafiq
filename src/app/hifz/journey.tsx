import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { JuzGrid } from '@/components/hifz';
import { Screen } from '@/components/Screen';
import { BarChart, Card, EmptyState, ListItem, Row, SectionHeader, StatTile, Text } from '@/components/ui';
import { formatGregorian, toDateKey } from '@/core/time';
import { getHifzStats, getSessions, getVerseIndex, getWeakWords } from '@/data/repositories/hifzRepository';
import { getAyahById, getSurahs } from '@/data/repositories/quranRepository';
import { splitWords } from '@/core/mushafLayout';
import { intlLocale, useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { adaptQuranText } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

/** The hifz journey: how much is memorised, month by month, the sessions so far and the words to work on. */
export default function HifzJourney() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const layout = useSettings((s) => s.mushafLayout);
  const font = useSettings((s) => s.quranFont);
  const tz = useSettings((s) => s.location?.timeZone);
  const today = toDateKey(new Date(), tz);
  const stats = useAsync(() => getHifzStats(layout, today), [layout, today]);
  const sessions = useAsync(() => getSessions(30), []);
  const surahs = useAsync(getSurahs, []);
  const weak = useAsync(async () => {
    const list = await getWeakWords(10);
    const { verses } = await getVerseIndex();
    return Promise.all(
      list.map(async (w) => {
        const a = await getAyahById(w.ayahId);
        const v = verses[w.ayahId - 1];
        const word = a ? (splitWords(a.text)[w.wordId - v.wid] ?? '') : '';
        return { ...w, word, surah: v.surah, ayah: v.ayah };
      }),
    );
  }, []);
  const s = stats.data;
  const name = (n: number) => surahs.data?.[n - 1]?.nameTranslit ?? String(n);
  const complete = (s?.surahs ?? []).filter((x) => x.memorised === x.total);
  const partial = (s?.surahs ?? []).filter((x) => x.memorised > 0 && x.memorised < x.total);

  return (
    <Screen back title={t('hifz.journey')}>
      <Row gap={spacing.sm}>
        <StatTile icon="book-check-outline" value={`${((s?.share ?? 0) * 30).toFixed(1)}`} label={t('hifz.juzMemorised')} tint={colors.primary} compact />
        <StatTile icon="file-document-check-outline" value={String(s?.pagesComplete ?? 0)} label={t('hifz.pagesMemorised')} tint={colors.secondary} compact />
        <StatTile icon="fire" value={String(s?.streak ?? 0)} label={t('hifz.dayStreak')} tint={colors.gold} compact />
      </Row>
      {s?.finish && s.share < 1 ? (
        <Card variant="filled">
          <Text variant="body">{t('hifz.finishBy', { date: formatGregorian(s.finish, { locale: intlLocale(lang), style: 'medium' }) })}</Text>
        </Card>
      ) : null}

      <SectionHeader title={t('hifz.juzMap')} />
      <Card>
        <JuzGrid juz={s?.juz ?? []} />
      </Card>

      <SectionHeader title={t('hifz.perMonth')} />
      <Card>
        <BarChart data={(s?.months ?? []).map((m) => ({ label: String(Number(m.month.slice(5, 7))), value: m.ayahs }))} highlightLast />
        <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
          {t('hifz.perMonthHint')}
        </Text>
      </Card>

      <SectionHeader title={t('hifz.surahsDone', { count: complete.length })} />
      <Card>
        {complete.length || partial.length ? (
          <Row gap={6} wrap>
            {complete.map((x) => (
              <Text key={x.surah} variant="label" color="primary">
                {`✓ ${name(x.surah)}`}
              </Text>
            ))}
            {partial.map((x) => (
              <Text key={x.surah} variant="label" color="onSurfaceVariant">
                {`${name(x.surah)} ${x.memorised}/${x.total}`}
              </Text>
            ))}
          </Row>
        ) : (
          <Text variant="bodySmall" color="onSurfaceVariant">
            {t('hifz.noneYet')}
          </Text>
        )}
      </Card>

      <SectionHeader title={t('hifz.weakWords')} />
      {weak.data?.length ? (
        <Card padding={0}>
          {weak.data.map((w) => (
            <ListItem
              key={w.wordId}
              icon="alert-circle-outline"
              title={`${name(w.surah)} ${w.surah}:${w.ayah}`}
              subtitle={t('hifz.mistakesN', { count: w.count })}
              trailing={<Text style={{ fontFamily: font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri, fontSize: 22, color: colors.error }}>{adaptQuranText(w.word, font)}</Text>}
              onPress={() => router.push({ pathname: '/hifz/test', params: { kind: 'test', first: String(w.ayahId), last: String(w.ayahId) } })}
            />
          ))}
        </Card>
      ) : (
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('hifz.noWeakWords')}
        </Text>
      )}

      <SectionHeader title={t('hifz.history')} />
      {sessions.data?.length ? (
        <Card padding={0}>
          {sessions.data.map((x) => {
            const v = surahs.data && x.firstAyah ? x : null;
            return (
              <ListItem
                key={x.id}
                icon={x.passed ? 'check-circle-outline' : 'progress-alert'}
                title={`${x.kind === 'test' ? t('hifz.practice') : t(`hifz.${x.kind}`)} · ${formatGregorian(new Date(x.createdAt), { locale: intlLocale(lang), style: 'medium' })}`}
                subtitle={
                  v
                    ? t('hifz.sessionLine', {
                        pct: x.words ? Math.round((x.correct / x.words) * 100) : 0,
                        wrong: x.wrong,
                        skipped: x.skipped,
                      })
                    : ''
                }
              />
            );
          })}
        </Card>
      ) : (
        <EmptyState icon="microphone-outline" title={t('hifz.noSessions')} />
      )}
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}
