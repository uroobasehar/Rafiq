import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Button, Card, Icon, ProgressBar, Row, Text, type IconName } from '@/components/ui';
import type { HifzToday, Portion } from '@/data/repositories/hifzRepository';
import type { Surah } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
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

/** Today's hifz at a glance, for the Progress tab. */
export function HifzTodayCard({ day }: { day: HifzToday }) {
  const { t } = useT();
  const { colors } = useTheme();
  const items: { key: 'sabaq' | 'sabqi' | 'manzil'; done: boolean; has: boolean; label: string }[] = [
    { key: 'sabaq', done: !!day.sabaq?.done, has: !!day.sabaq, label: t('hifz.sabaq') },
    { key: 'sabqi', done: day.sabqi.length > 0 && day.sabqi.every((p) => p.done), has: day.sabqi.length > 0, label: t('hifz.sabqi') },
    { key: 'manzil', done: day.manzil.length > 0 && day.manzil.every((p) => p.done), has: day.manzil.length > 0, label: t('hifz.manzil') },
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
            <Icon name={i.done ? 'check' : KIND_ICON[i.key]} size={16} color={i.done ? 'success' : 'onSurfaceVariant'} />
            <Text variant="label" color={i.done ? 'success' : 'onSurfaceVariant'}>
              {i.label}
            </Text>
          </View>
        ))}
      </Row>
    </Card>
  );
}
