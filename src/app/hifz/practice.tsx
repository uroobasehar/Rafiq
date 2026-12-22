import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, ListItem, Row, Sheet, Stepper, Text } from '@/components/ui';
import { getVerseIndex } from '@/data/repositories/hifzRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

const QUICK = [1, 36, 55, 56, 67, 18, 112, 113, 114];

/** Test any passage: pick a surah and a range of verses. */
export default function HifzPractice() {
  const { t } = useT();
  const surahs = useAsync(getSurahs, []);
  const index = useAsync(getVerseIndex, []);
  const [surah, setSurah] = useState(67);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(5);
  const [pick, setPick] = useState(false);
  const count = surahs.data?.[surah - 1]?.ayahCount ?? 1;
  const verses = index.data?.bySurah.get(surah) ?? [];

  const choose = (s: number) => {
    const n = surahs.data?.[s - 1]?.ayahCount ?? 1;
    setSurah(s);
    setFrom(1);
    setTo(Math.min(n, 10));
    setPick(false);
  };

  return (
    <Screen back title={t('hifz.practice')} subtitle={t('hifz.practiceHint')}>
      <Card style={{ gap: spacing.md }}>
        <ListItem icon="book-open-page-variant-outline" title={`${surah}. ${surahs.data?.[surah - 1]?.nameTranslit ?? ''}`} subtitle={t('hifz.ayahCount', { count })} chevron onPress={() => setPick(true)} />
        <Row gap={6} wrap>
          {QUICK.map((s) => (
            <Chip key={s} label={surahs.data?.[s - 1]?.nameTranslit ?? String(s)} selected={surah === s} onPress={() => choose(s)} />
          ))}
        </Row>
        <Row justify="space-between">
          <Text variant="subtitle">{t('hifz.fromAyah')}</Text>
          <Stepper label={t('hifz.fromAyah')} value={from} min={1} max={count} onChange={(v) => { setFrom(v); if (to < v) setTo(v); }} />
        </Row>
        <Row justify="space-between">
          <Text variant="subtitle">{t('hifz.toAyah')}</Text>
          <Stepper label={t('hifz.toAyah')} value={to} min={from} max={count} onChange={setTo} />
        </Row>
        <Row gap={6} wrap>
          <Chip label={t('hifz.wholeSurah')} onPress={() => { setFrom(1); setTo(count); }} />
        </Row>
      </Card>
      <Button
        label={t('hifz.startTest')}
        icon="microphone"
        disabled={verses.length === 0}
        onPress={() => {
          const a = verses.find((v) => v.ayah === from);
          const b = verses.find((v) => v.ayah === to);
          if (a && b) router.push({ pathname: '/hifz/test', params: { kind: 'test', first: String(a.id), last: String(b.id) } });
        }}
      />
      <Text variant="caption" color="onSurfaceVariant">
        {t('hifz.practiceNote')}
      </Text>
      <Sheet visible={pick} onClose={() => setPick(false)} title={t('hifz.chooseSurah')}>
        <View style={{ gap: 4 }}>
          {(surahs.data ?? []).map((s) => (
            <ListItem key={s.id} icon={surah === s.id ? 'radiobox-marked' : 'radiobox-blank'} iconBg="transparent" title={`${s.id}. ${s.nameTranslit}`} subtitle={s.nameAr} onPress={() => choose(s.id)} />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
