import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DhikrCard } from '@/components/DhikrCard';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, IconButton, ProgressBar, Row, Text } from '@/components/ui';
import { ADHKAR, ADHKAR_CATEGORIES, type AdhkarCategory } from '@/data/content';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { completeAdhkar } from '@/viewmodels/actions';
import { useToday } from '@/viewmodels/common';

export default function AdhkarReaderRoute() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const cat = (ADHKAR_CATEGORIES as string[]).includes(category ?? '') ? (category as AdhkarCategory) : 'morning';
  // Keyed so counters reset cleanly if the category param changes.
  return <AdhkarReader key={cat} cat={cat} />;
}

function AdhkarReader({ cat }: { cat: AdhkarCategory }) {
  const items = ADHKAR[cat];
  const { t } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const showTr = useSettings((s) => s.showTransliteration);
  const setSettings = useSettings((s) => s.set);
  const [remaining, setRemaining] = useState<number[]>(() => items.map((d) => d.count));
  const completedRef = useRef(false);

  const total = useMemo(() => items.reduce((n, d) => n + d.count, 0), [items]);
  const left = remaining.reduce((n, r) => n + Math.max(0, r), 0);
  const progress = total ? (total - left) / total : 0;

  useEffect(() => {
    if (left === 0 && !completedRef.current) {
      completedRef.current = true;
      void completeAdhkar(today, cat);
      toast(t('adhkar.completed'), 'shield-check');
    }
  }, [left, today, cat, t]);

  return (
    <Screen
      back
      title={t(`adhkar.${cat}`)}
      subtitle={t('adhkar.progress', { done: total - left, total })}
      actions={<IconButton icon={showTr ? 'alphabetical' : 'alphabetical-off'} label={t('adhkar.transliteration')} onPress={() => setSettings({ showTransliteration: !showTr })} />}
    >
      <Card variant="filled" padding={spacing.md}>
        <Row justify="space-between" style={{ marginBottom: 8 }}>
          <Text variant="label" color="onSurfaceVariant">
            {t(`adhkar.${cat}Hint`)}
          </Text>
          <Text variant="label" script="latin" color="primary">{`${Math.round(progress * 100)}%`}</Text>
        </Row>
        <ProgressBar progress={progress} color={left === 0 ? colors.success : colors.gold} />
      </Card>
      {items.map((d, i) => (
        <DhikrCard
          key={d.id + i}
          d={d}
          index={i}
          remaining={remaining[i]}
          onCount={() => setRemaining((r) => r.map((v, j) => (j === i ? Math.max(0, v - 1) : v)))}
        />
      ))}
      {left > 0 ? (
        <Button label={t('adhkar.markAll')} variant="tonal" icon="check-all" onPress={() => setRemaining(items.map(() => 0))} />
      ) : (
        <Card variant="tonal">
          <Text variant="subtitle" color="onPrimaryContainer" align="center">
            {t('adhkar.completedLong')}
          </Text>
        </Card>
      )}
    </Screen>
  );
}
