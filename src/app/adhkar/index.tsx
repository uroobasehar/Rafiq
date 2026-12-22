import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Badge, Card, Icon, Row, Text, type IconName } from '@/components/ui';
import { ADHKAR, ADHKAR_CATEGORIES, type AdhkarCategory } from '@/data/content';
import { getAdhkarCompleted } from '@/data/repositories/activityRepository';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync, useToday } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

const ICONS: Record<AdhkarCategory, IconName> = {
  morning: 'weather-sunset-up',
  evening: 'weather-sunset-down',
  afterPrayer: 'hands-pray',
  sleep: 'bed-outline',
  waking: 'alarm',
};

export default function AdhkarIndex() {
  const { t } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const pt = usePrayerTimes(60_000);
  const done = useAsync(() => getAdhkarCompleted(today), [today]);
  const suggested: AdhkarCategory = pt.now >= pt.today.asr && pt.now < pt.today.isha ? 'evening' : pt.now >= pt.today.isha ? 'sleep' : 'morning';
  const tints: Record<AdhkarCategory, string> = { morning: colors.secondary, evening: colors.tertiary, afterPrayer: colors.primary, sleep: colors.tertiary, waking: colors.gold };
  return (
    <Screen back title={t('features.adhkar')} subtitle={t('adhkar.subtitle')}>
      {ADHKAR_CATEGORIES.map((c) => {
        const completed = done.data?.has(c);
        return (
          <Card key={c} variant={c === suggested ? 'tonal' : 'elevated'} onPress={() => router.push(`/adhkar/${c}`)}>
            <Row gap={14}>
              <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: tints[c] + '22', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ICONS[c]} size={27} color={tints[c]} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="subtitle">{t(`adhkar.${c}`)}</Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {t(`adhkar.${c}Hint`)} · {t('adhkar.items', { count: ADHKAR[c].length })}
                </Text>
                <Row gap={6} style={{ marginTop: 4 }}>
                  {c === suggested ? <Badge label={t('adhkar.suggested')} /> : null}
                  {completed ? <Badge tone="success" icon="check" label={t('adhkar.doneToday')} /> : null}
                </Row>
              </View>
              <Icon name="chevron-right" />
            </Row>
          </Card>
        );
      })}
      <Card variant="filled" onPress={() => router.push('/duas')}>
        <Row gap={12}>
          <Icon name="hands-pray" color="success" />
          <Text variant="subtitle" style={{ flex: 1 }}>
            {t('adhkar.moreDuas')}
          </Text>
          <Icon name="chevron-right" />
        </Row>
      </Card>
      <Text variant="caption" color="onSurfaceVariant" style={{ paddingHorizontal: spacing.sm }}>
        {t('adhkar.sourceNote')}
      </Text>
    </Screen>
  );
}
