import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { HifzLessonCard, JuzGrid, portionLabel, SurahGoalCard } from '@/components/hifz';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, Icon, ListItem, ProgressRing, Row, SectionHeader, Sheet, Stepper, Text } from '@/components/ui';
import { toDateKey } from '@/core/time';
import type { VerseSpan } from '@/core/hifzGoals';
import { getHifzStats, getHifzToday, getSurahGoalsToday, saveSession, wordsIn, type PagePortion, type Portion } from '@/data/repositories/hifzRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { downloadOfflineArabic, offlineArabicInstalled, speechSupport } from '@/services/speech';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

type Kind = 'sabaq' | 'sabqi' | 'manzil';

/** Hifz home: today's sabaq, sabqi and manzil, overall progress and the tools around them. */
export default function HifzHome() {
  const { t } = useT();
  const { colors } = useTheme();
  const plan = useSettings((s) => s.hifz);
  const layout = useSettings((s) => s.mushafLayout);
  const tz = useSettings((s) => s.location?.timeZone);
  const today = toDateKey(new Date(), tz);
  const day = useAsync(() => getHifzToday(plan, layout, today), [plan, layout, today]);
  const stats = useAsync(() => getHifzStats(layout, today), [layout, today]);
  const surahs = useAsync(getSurahs, []);
  const goals = useSettings((s) => s.hifzGoals);
  const goalDays = useAsync(() => getSurahGoalsToday(goals, today), [goals, today]);
  const [self, setSelf] = useState<{ kind: Kind; portion: Portion } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const names = surahs.data ?? [];

  const start = (kind: Kind | 'test', p: Pick<Portion, 'firstAyah' | 'lastAyah'>) => router.push({ pathname: '/hifz/test', params: { kind, first: String(p.firstAyah), last: String(p.lastAyah) } });
  const goalSelf = async (kind: 'sabaq' | 'sabqi', surah: number, sp: VerseSpan) =>
    setSelf({ kind, portion: { firstAyah: sp.firstId, lastAyah: sp.lastId, surah, fromAyah: sp.fromAyah, toAyah: sp.toAyah, words: await wordsIn(sp.firstId, sp.lastId) } });

  const offline = useAsync(async () => {
    const sup = speechSupport();
    if (Platform.OS !== 'android' || !sup.available) return null;
    return { onDevice: sup.onDevice, installed: await offlineArabicInstalled() };
  }, []);
  const offlineCard =
    offline.data && offline.data.installed !== true ? (
      <Card variant="filled" style={{ gap: spacing.sm }}>
        <Row gap={12}>
          <Icon name="wifi-off" color="primary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t('hifzOffline.title')}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {offline.data.onDevice ? t('hifzOffline.hint') : t('hifzOffline.noOnDevice')}
            </Text>
          </View>
        </Row>
        {offline.data.onDevice ? (
          <Row gap={8} wrap>
            <Button
              label={t('hifzOffline.download')}
              icon="download"
              size="sm"
              variant="tonal"
              onPress={() =>
                void downloadOfflineArabic().then((r) => {
                  toast(r === 'failed' ? t('hifzOffline.downloadFailed') : r === 'done' ? t('hifzOffline.ready') : t('hifzOffline.downloadStarted'), r === 'failed' ? 'alert-circle-outline' : 'download');
                  offline.reload();
                })
              }
            />
          </Row>
        ) : null}
      </Card>
    ) : null;

  const goalsSection = (
    <>
      <SectionHeader title={t('hifzGoal.sectionTitle')} action={t('hifzGoal.add')} onAction={() => router.push('/hifz/goal')} />
      {goals.length === 0 ? (
        <Card variant="filled" onPress={() => router.push('/hifz/goal')}>
          <Row gap={12}>
            <Icon name="bookmark-plus-outline" color="secondary" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle">{t('hifzGoal.emptyTitle')}</Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('hifzGoal.emptyHint')}
              </Text>
            </View>
            <Icon name="chevron-right" />
          </Row>
        </Card>
      ) : (
        goals
          .slice()
          .sort((a, b) => a.createdAt - b.createdAt)
          .map((g) => (
            <SurahGoalCard
              key={g.id}
              goal={g}
              day={goalDays.data?.get(g.id)}
              surahs={names}
              onRecite={(kind, sp) => start(kind, { firstAyah: sp.firstId, lastAyah: sp.lastId })}
              onSelf={(kind, sp) => void goalSelf(kind, g.surah, sp)}
            />
          ))
      )}
    </>
  );
  /** Several pages read as one portion. */
  const merged = (list: PagePortion[]): Portion | null =>
    list.length ? { ...list[0], firstAyah: Math.min(...list.map((p) => p.firstAyah)), lastAyah: Math.max(...list.map((p) => p.lastAyah)), words: list.reduce((n, p) => n + p.words, 0), toAyah: list[list.length - 1].toAyah } : null;

  const selfSheet = (
        <Sheet visible={!!self} onClose={() => setSelf(null)} title={t('hifz.selfTitle')}>
          {self ? (
            <View style={{ gap: spacing.md }}>
              <Text variant="body">{t('hifz.selfBody', { portion: portionLabel(self.portion, names) })}</Text>
              <Row justify="space-between">
                <Text variant="subtitle">{t('hifz.mistakesCount')}</Text>
                <Stepper label={t('hifz.mistakesCount')} value={mistakes} min={0} max={50} onChange={setMistakes} />
              </Row>
              <Button
                label={self.kind === 'sabaq' ? t('hifz.selfSaveSabaq') : t('hifz.selfSave')}
                icon="check"
                onPress={async () => {
                  const total = self.portion.words;
                  const passed = mistakes <= Math.max(2, Math.floor(total / 25));
                  await saveSession({
                    date: today,
                    kind: self.kind,
                    firstAyah: self.portion.firstAyah,
                    lastAyah: self.portion.lastAyah,
                    words: total,
                    correct: Math.max(0, total - mistakes),
                    wrong: mistakes,
                    skipped: 0,
                    extra: 0,
                    hints: 0,
                    duration: 0,
                    mode: 'self',
                    passed,
                    mistakes: [],
                  });
                  bumpData();
                  toast(passed ? t('hifz.saved') : t('hifz.savedRetry'));
                  setSelf(null);
                  setMistakes(0);
                }}
              />
            </View>
          ) : null}
        </Sheet>
  );

  if (!plan.enabled) {
    return (
      <Screen tab title={t('hifz.title')}>
        <Card variant="gold" style={{ gap: spacing.md }}>
          <Icon name="head-heart-outline" color="secondary" size={34} />
          <Text variant="title">{t('hifz.introTitle')}</Text>
          <Text variant="body">{t('hifz.introBody')}</Text>
          <View style={{ gap: 6 }}>
            {(['introSabaq', 'introSabqi', 'introManzil', 'introVoice'] as const).map((k) => (
              <Row key={k} gap={8} align="flex-start">
                <Icon name="check-circle-outline" color="primary" size={18} />
                <Text variant="bodySmall" style={{ flex: 1 }}>
                  {t(`hifz.${k}`)}
                </Text>
              </Row>
            ))}
          </View>
          <Button label={t('hifz.setUp')} icon="arrow-right" onPress={() => router.push('/hifz/plan')} />
        </Card>
        {goalsSection}
        {offlineCard}
        <ListItem icon="microphone-outline" title={t('hifz.practice')} subtitle={t('hifz.practiceHint')} chevron onPress={() => router.push('/hifz/practice')} />
        {selfSheet}
      </Screen>
    );
  }

  const d = day.data;
  const sabqi = merged(d?.sabqi ?? []);
  const manzil = merged(d?.manzil ?? []);
  const share = stats.data?.share ?? 0;

  return (
    <Screen tab title={t('hifz.title')} actions={<Chip compact icon="tune-variant" label={t('hifz.plan')} onPress={() => router.push('/hifz/plan')} />}>
      <Card>
        <Row gap={spacing.lg}>
          <ProgressRing progress={share} size={88} stroke={8} color={colors.gold}>
            <Text variant="subtitle" weight="heavy" script="latin">{`${(share * 100).toFixed(share < 0.1 ? 1 : 0)}%`}</Text>
          </ProgressRing>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="title">{t('hifz.memorisedJuz', { n: (share * 30).toFixed(1) })}</Text>
            <Text variant="bodySmall" color="onSurfaceVariant">
              {t('hifz.memorisedAyahs', { count: stats.data?.memorisedAyahs ?? 0 })}
            </Text>
            {stats.data?.streak ? (
              <Text variant="caption" color="secondary">
                {t('hifz.streak', { count: stats.data.streak })}
              </Text>
            ) : null}
          </View>
        </Row>
      </Card>

      <SectionHeader title={t('hifz.today')} />
      {d?.finished ? (
        <Card variant="gold">
          <Text variant="title">{t('hifz.finished')}</Text>
        </Card>
      ) : null}
      <HifzLessonCard
        kind="sabaq"
        title={t('hifz.sabaq')}
        subtitle={d?.sabaq ? portionLabel(d.sabaq, names) : t('hifz.noSabaq')}
        hint={t('hifz.sabaqHint')}
        done={!!d?.sabaq?.done}
        disabled={!d?.sabaq}
        onStart={() => d?.sabaq && start('sabaq', d.sabaq)}
        onSelf={() => d?.sabaq && setSelf({ kind: 'sabaq', portion: d.sabaq })}
      />
      <HifzLessonCard
        kind="sabqi"
        title={t('hifz.sabqi')}
        subtitle={sabqi ? t('hifz.pagesList', { pages: (d?.sabqi ?? []).map((p) => p.page).join(', ') }) : t('hifz.noSabqi')}
        hint={t('hifz.sabqiHint')}
        done={!!d?.sabqi.length && d.sabqi.every((p) => p.done)}
        progress={d?.sabqi.length ? d.sabqi.filter((p) => p.done).length / d.sabqi.length : undefined}
        disabled={!sabqi}
        onStart={() => sabqi && start('sabqi', sabqi)}
        onSelf={() => sabqi && setSelf({ kind: 'sabqi', portion: sabqi })}
      />
      <HifzLessonCard
        kind="manzil"
        title={t('hifz.manzil')}
        subtitle={manzil ? t('hifz.pagesList', { pages: (d?.manzil ?? []).map((p) => p.page).join(', ') }) : t('hifz.noManzil')}
        hint={t('hifz.manzilHint')}
        done={!!d?.manzil.length && d.manzil.every((p) => p.done)}
        progress={d?.manzil.length ? d.manzil.filter((p) => p.done).length / d.manzil.length : undefined}
        disabled={!manzil}
        onStart={() => manzil && start('manzil', manzil)}
        onSelf={() => manzil && setSelf({ kind: 'manzil', portion: manzil })}
      />

      {goalsSection}
      {offlineCard}

      <SectionHeader title={t('hifz.juzMap')} action={t('hifz.journey')} onAction={() => router.push('/hifz/journey')} />
      <Card>
        <JuzGrid juz={stats.data?.juz ?? []} onJuz={() => router.push('/hifz/memorised')} />
      </Card>

      <Card padding={0}>
        <ListItem icon="microphone-outline" title={t('hifz.practice')} subtitle={t('hifz.practiceHint')} chevron onPress={() => router.push('/hifz/practice')} />
        <ListItem icon="playlist-check" title={t('hifz.alreadyMemorised')} subtitle={t('hifz.alreadyMemorisedHint')} chevron onPress={() => router.push('/hifz/memorised')} />
        <ListItem icon="chart-timeline-variant" title={t('hifz.journey')} subtitle={t('hifz.journeyHint')} chevron onPress={() => router.push('/hifz/journey')} />
      </Card>

      {selfSheet}
    </Screen>
  );
}
