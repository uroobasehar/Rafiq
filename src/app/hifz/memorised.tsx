import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, ListItem, Row, SectionHeader, Text } from '@/components/ui';
import { BEFORE_APP, getMemorisedSet, getVerseIndex, markMemorised, unmarkMemorised } from '@/data/repositories/hifzRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

/**
 * Mark what is already memorised, by juz or by surah. Those verses go straight into the manzil rotation.
 * Tapping a full surah or juz again unmarks it.
 */
export default function AlreadyMemorised() {
  const { t } = useT();
  const surahs = useAsync(getSurahs, []);
  const index = useAsync(getVerseIndex, []);
  const initial = useAsync(getMemorisedSet, []);
  const [picked, setPicked] = useState<Set<number> | null>(null);
  const sel = picked ?? initial.data ?? new Set<number>();
  const [saving, setSaving] = useState(false);

  const groups = useMemo(() => {
    const verses = index.data?.verses ?? [];
    const juz = new Map<number, number[]>();
    for (const v of verses) juz.set(v.juz, [...(juz.get(v.juz) ?? []), v.id]);
    return { juz, bySurah: index.data?.bySurah ?? new Map() };
  }, [index.data]);

  const all = (ids: number[]) => ids.length > 0 && ids.every((id) => sel.has(id));
  const some = (ids: number[]) => ids.some((id) => sel.has(id));
  const toggle = (ids: number[]) => {
    const next = new Set(sel);
    if (all(ids)) ids.forEach((id) => next.delete(id));
    else ids.forEach((id) => next.add(id));
    setPicked(next);
  };

  const save = async () => {
    setSaving(true);
    const before = initial.data ?? new Set<number>();
    const added = [...sel].filter((id) => !before.has(id));
    const removed = [...before].filter((id) => !sel.has(id));
    await markMemorised(added, BEFORE_APP);
    await unmarkMemorised(removed);
    bumpData();
    setSaving(false);
    toast(t('hifz.memorisedSaved', { count: sel.size }));
    router.back();
  };

  return (
    <Screen
      back
      title={t('hifz.alreadyMemorised')}
      subtitle={t('hifz.ayahsSelected', { count: sel.size })}
      footer={
        <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.sm }}>
          <Button label={t('common.save')} icon="check" loading={saving} onPress={() => void save()} />
        </View>
      }
    >
      <Text variant="body" color="onSurfaceVariant">
        {t('hifz.alreadyMemorisedBody')}
      </Text>
      <SectionHeader title={t('hifz.byJuz')} />
      <Card>
        <Row gap={6} wrap>
          {Array.from({ length: 30 }, (_, i) => {
            const ids = groups.juz.get(i + 1) ?? [];
            return <Chip key={i} label={t('quran.juzN', { n: i + 1 })} selected={all(ids)} icon={!all(ids) && some(ids) ? 'circle-half-full' : undefined} onPress={() => toggle(ids)} />;
          })}
        </Row>
      </Card>
      <SectionHeader title={t('hifz.bySurah')} />
      <Card padding={0}>
        {(surahs.data ?? []).map((s) => {
          const ids: number[] = (groups.bySurah.get(s.id) ?? []).map((v: { id: number }) => v.id);
          const full = all(ids);
          const part = !full && some(ids);
          return (
            <ListItem
              key={s.id}
              icon={full ? 'checkbox-marked' : part ? 'minus-box-outline' : 'checkbox-blank-outline'}
              iconBg="transparent"
              title={`${s.id}. ${s.nameTranslit}`}
              subtitle={part ? t('hifz.partOfSurah', { n: ids.filter((id) => sel.has(id)).length, total: ids.length }) : s.nameAr}
              onPress={() => toggle(ids)}
            />
          );
        })}
      </Card>
    </Screen>
  );
}
