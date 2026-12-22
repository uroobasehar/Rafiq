import React from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Badge, Card, Icon, ProgressRing, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import type { BadgeCategory } from '@/core/achievements';
import { syncAchievements } from '@/data/repositories/statsRepository';
import { intlLocale, useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync, useToday } from '@/viewmodels/common';

const CATS: BadgeCategory[] = ['salah', 'quran', 'dhikr', 'fasting', 'habits'];

export default function AchievementsScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const data = useAsync(() => syncAchievements(today), [today]);
  const states = data.data?.states ?? [];
  const unlocked = states.filter((s) => s.unlocked).length;
  return (
    <Screen back title={t('features.achievements')} subtitle={t('badges.summary', { unlocked, total: states.length })}>
      {CATS.map((cat) => (
        <View key={cat}>
          <SectionHeader title={t(`badges.categories.${cat}`)} />
          <Row wrap align="stretch" gap={spacing.sm} justify="space-between">
            {states
              .filter((s) => s.category === cat)
              .map((b) => (
                <Card key={b.id} variant={b.unlocked ? 'gold' : 'filled'} padding={spacing.md} style={{ width: '48.5%', alignItems: 'center', gap: 6 }}>
                  <ProgressRing progress={b.progress} size={66} stroke={5} color={b.unlocked ? colors.gold : colors.primary}>
                    <Icon name={b.icon as IconName} size={28} color={b.unlocked ? 'onSecondaryContainer' : 'outline'} />
                  </ProgressRing>
                  <Text variant="label" align="center" color={b.unlocked ? 'onSecondaryContainer' : 'onSurface'} numberOfLines={2}>
                    {t(`badges.${b.id}.title` as 'badges.first-prayer.title')}
                  </Text>
                  <Text variant="caption" align="center" color={b.unlocked ? 'onSecondaryContainer' : 'onSurfaceVariant'} numberOfLines={3}>
                    {t(`badges.${b.id}.desc` as 'badges.first-prayer.desc')}
                  </Text>
                  {b.unlocked ? (
                    <Badge
                      tone="success"
                      icon="check"
                      label={b.unlockedAt ? new Date(b.unlockedAt).toLocaleDateString(intlLocale(lang)) : t('badges.earned')}
                    />
                  ) : (
                    <Text variant="caption" script="latin" color="primary">{`${Math.min(b.value, b.target)} / ${b.target}`}</Text>
                  )}
                </Card>
              ))}
          </Row>
        </View>
      ))}
    </Screen>
  );
}
