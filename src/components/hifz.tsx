import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Icon, ProgressBar, Row, Text, type IconName } from '@/components/ui';
import { goalDoneToday, type SurahGoal, type SurahGoalToday, type VerseSpan } from '@/core/hifzGoals';
import { formatGregorian, keyToUtcNoon } from '@/core/time';
import type { HifzToday, Portion } from '@/data/repositories/hifzRepository';
import type { Surah } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** "Al-Mulk 1–5" (or "Al-Mulk 30 – Al-Qalam 12" when a portion crosses surahs). */
export function portionLabel(p: Pick<Portion, 'surah' | 'fromAyah' | 'toAyah' | 'firstAyah' | 'lastAyah'>, surahs: Surah[], lastSurah?: number) {
  const name = (n: number) => surahs[n - 1]?.nameTranslit ?? String(n);
  if (lastSurah && lastSurah !== p.surah) return `${name(p.surah)} ${p.fromAyah} – ${name(lastSurah)} ${p.toAyah}`;
  return p.fromAyah === p.toAyah ? `${name(p.surah)} ${p.fromAyah}` : `${name(p.surah)} ${p.fromAyah}–${p.toAyah}`;
}

const KIND_ICON: Record<'sabaq' | 'sabqi' | 'manzil', IconName> = { sabaq: 'sprout-outline', sabqi: 'history', manzil: 'repeat' };

export function HifzLessonCard({
  kind,
  title,
  subtitle,
  hint,
  done,
  progress,
  disabled,
  onStart,
  onSelf,
}: {
  kind: 'sabaq' | 'sabqi' | 'manzil';
  title: string;
  subtitle: string;
  hint: string;
  done: boolean;
  progress?: number;
  disabled?: boolean;
  onStart: () => void;
  onSelf: () => void;
}) {
  const { t } = useT();
  const { colors } = useTheme();
  const tint = kind === 'sabaq' ? colors.primary : kind === 'sabqi' ? colors.secondary : colors.tertiary;
  return (
    <Card style={{ gap: spacing.sm, opacity: disabled ? 0.6 : 1 }}>
      <Row gap={12}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: tint + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={done ? 'check-bold' : KIND_ICON[kind]} color={tint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="subtitle">{title}</Text>
          <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
            {subtitle}
          </Text>
        </View>
        {done ? (
          <Text variant="label" color="success">
            {t('hifz.done')}
          </Text>
        ) : null}
      </Row>
      {progress != null && !done ? <ProgressBar progress={progress} color={tint} height={6} /> : null}
      <Text variant="caption" color="onSurfaceVariant">
        {hint}
      </Text>
      {disabled ? null : (
        <Row gap={8}>
          <Button label={done ? t('hifz.again') : t('hifz.recite')} icon="microphone" size="sm" variant={done ? 'outlined' : 'filled'} onPress={onStart} />
          <Button label={t('hifz.selfShort')} icon="account-check-outline" size="sm" variant="text" onPress={onSelf} />
        </Row>
      )}
    </Card>
  );
}

/** 30 cells, one per juz, filled by how much of it is memorised. */
export function JuzGrid({ juz, onJuz }: { juz: { juz: number; share: number }[]; onJuz?: (n: number) => void }) {
  const { colors } = useTheme();
  const { t } = useT();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 }} accessibilityLabel={t('hifz.juzMap')}>
      {Array.from({ length: 30 }, (_, i) => {
        const share = juz.find((j) => j.juz === i + 1)?.share ?? 0;
        return (
          <View key={i} style={{ width: `${100 / 6}%`, padding: 3 }}>
            <Pressable
              onPress={onJuz ? () => onJuz(i + 1) : undefined}
              accessibilityLabel={t('hifz.juzShare', { n: i + 1, pct: Math.round(share * 100) })}
              style={{ height: 44, borderRadius: radius.sm, backgroundColor: colors.surfaceContainerHigh, overflow: 'hidden', justifyContent: 'center' }}
            >
              <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${Math.round(share * 100)}%`, backgroundColor: share >= 1 ? colors.primary : colors.primary + '88' }} />
              <Text variant="label" script="latin" align="center" color={share >= 0.6 ? colors.onPrimary : colors.onSurface}>
                {i + 1}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const spanLabel = (s: VerseSpan) => (s.fromAyah === s.toAyah ? String(s.fromAyah) : `${s.fromAyah}–${s.toAyah}`);

/** One surah plan on the hifz home: today's verses, revision, progress and pace. */
export function SurahGoalCard({
  goal,
  day,
  surahs,
  onRecite,
  onSelf,
}: {
  goal: SurahGoal;
  day: SurahGoalToday | undefined;
  surahs: Surah[];
  onRecite: (kind: 'sabaq' | 'sabqi', span: VerseSpan) => void;
  onSelf: (kind: 'sabaq' | 'sabqi', span: VerseSpan) => void;
}) {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const s = surahs[goal.surah - 1];
  const name = (lang === 'en' ? s?.nameTranslit : s?.nameAr) ?? String(goal.surah);
  const fmt = (k: string) => formatGregorian(keyToUtcNoon(k), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' });
  const pace = goal.end ? t('hifzGoal.byDateShort', { date: fmt(goal.end) }) : t('hifzGoal.versesPerDay', { count: goal.perDay });
  const done = day ? goalDoneToday(day) : false;
  let line = '';
  if (day) {
    if (day.status === 'finished') line = t('hifzGoal.finished');
    else if (day.status === 'upcoming') line = t('hifzGoal.startsIn', { count: day.startsIn, date: fmt(goal.start) });
    else if (day.status === 'rest') line = t('hifzGoal.restDay');
    else if (day.lesson) line = t('hifzGoal.today', { verses: spanLabel(day.lesson), count: day.lesson.count });
  }
  return (
    <Card style={{ gap: spacing.sm }} onPress={() => router.push({ pathname: '/hifz/goal', params: { id: goal.id } })}>
      <Row gap={12}>
        <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.secondary + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={day?.status === 'finished' ? 'check-decagram' : goal.label === 'ramadan' ? 'moon-waxing-crescent' : done ? 'check-bold' : 'bookmark-outline'} color="secondary" />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="subtitle" numberOfLines={1}>
            {`${name} · ${pace}`}
          </Text>
          <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={2}>
            {line}
          </Text>
        </View>
        {done && day?.status !== 'upcoming' && day?.status !== 'finished' ? (
          <Text variant="label" color="success">
            {t('hifz.done')}
          </Text>
        ) : null}
      </Row>
      {day ? (
        <View style={{ gap: 4 }}>
          <ProgressBar progress={day.total ? day.memorised / day.total : 0} color={colors.secondary} height={6} />
          <Text variant="caption" color="onSurfaceVariant">
            {[
              t('hifzGoal.progress', { done: day.memorised, total: day.total }),
              day.finishBy && day.status !== 'finished' ? t('hifzGoal.finishBy', { date: fmt(day.finishBy) }) : null,
              day.behind > 0 ? t('hifzGoal.behind', { count: day.behind }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
      ) : null}
      {day && day.status !== 'upcoming' && day.status !== 'finished' && (day.lesson || day.review) ? (
        <Row gap={8} wrap>
          {day.lesson ? (
            <Button label={day.lessonDone ? t('hifz.again') : t('hifz.recite')} icon="microphone" size="sm" variant={day.lessonDone ? 'outlined' : 'filled'} onPress={() => onRecite('sabaq', day.lesson!)} />
          ) : null}
          {day.lesson && !day.lessonDone ? <Button label={t('hifz.selfShort')} icon="account-check-outline" size="sm" variant="text" onPress={() => onSelf('sabaq', day.lesson!)} /> : null}
          {day.review ? (
            <Button
              label={day.reviewDone ? t('hifzGoal.revised') : t('hifzGoal.reviseN', { verses: spanLabel(day.review) })}
              icon={day.reviewDone ? 'check' : 'history'}
              size="sm"
              variant="tonal"
              onPress={() => onRecite('sabqi', day.review!)}
            />
          ) : null}
        </Row>
      ) : null}
    </Card>
  );
}

/** Today's hifz at a glance, for the Progress tab. */
export function HifzTodayCard({ day, goals }: { day: HifzToday | null; goals?: { goal: SurahGoal; day: SurahGoalToday; name: string }[] }) {
  const { t } = useT();
  const { colors } = useTheme();
  const items: { key: string; icon: IconName; done: boolean; has: boolean; label: string }[] = [
    { key: 'sabaq', icon: KIND_ICON.sabaq, done: !!day?.sabaq?.done, has: !!day?.sabaq, label: t('hifz.sabaq') },
    { key: 'sabqi', icon: KIND_ICON.sabqi, done: !!day && day.sabqi.length > 0 && day.sabqi.every((p) => p.done), has: !!day && day.sabqi.length > 0, label: t('hifz.sabqi') },
    { key: 'manzil', icon: KIND_ICON.manzil, done: !!day && day.manzil.length > 0 && day.manzil.every((p) => p.done), has: !!day && day.manzil.length > 0, label: t('hifz.manzil') },
    ...(goals ?? [])
      .filter((g) => g.day.status === 'active' || g.day.status === 'rest')
      .map((g) => ({ key: g.goal.id, icon: 'bookmark-outline' as IconName, done: goalDoneToday(g.day), has: !!(g.day.lesson || g.day.review), label: g.name })),
  ];
  const shown = items.filter((i) => i.has);
  const done = shown.filter((i) => i.done).length;
  return (
    <Card onPress={() => router.push('/hifz')} style={{ gap: spacing.sm }}>
      <Row gap={12}>
        <Icon name="head-heart-outline" color="tertiary" />
        <View style={{ flex: 1 }}>
          <Text variant="subtitle">{t('hifz.todayCard', { done, total: shown.length })}</Text>
        </View>
        <Icon name="chevron-right" />
      </Row>
      <Row gap={8} wrap>
        {shown.map((i) => (
          <View key={i.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: i.done ? colors.successContainer : colors.surfaceContainerHigh }}>
            <Icon name={i.done ? 'check' : i.icon} size={16} color={i.done ? 'success' : 'onSurfaceVariant'} />
            <Text variant="label" color={i.done ? 'success' : 'onSurfaceVariant'}>
              {i.label}
            </Text>
          </View>
        ))}
      </Row>
    </Card>
  );
}
