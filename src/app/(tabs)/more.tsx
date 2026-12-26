import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, Icon, ListItem, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { AdBanner } from '@/services/ads';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

function Tile({ icon, label, hint, href, tint }: { icon: IconName; label: string; hint: string; href: string; tint: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}. ${hint}`}
      onPress={() => router.push(href as never)}
      android_ripple={{ color: tint + '22' }}
      style={({ pressed }) => ({
        width: '48%',
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        gap: spacing.sm,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        opacity: pressed ? 0.9 : 1,
        overflow: 'hidden',
      })}
    >
      <View style={{ width: 46, height: 46, borderRadius: 16, backgroundColor: tint + '1F', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={24} color={tint} />
      </View>
      <Text variant="subtitle" numberOfLines={1}>
        {label}
      </Text>
      <Text variant="caption" color="onSurfaceVariant" numberOfLines={2}>
        {hint}
      </Text>
    </Pressable>
  );
}

export default function MoreScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const tiles: { icon: IconName; key: 'khatm' | 'qibla' | 'tasbeeh' | 'adhkar' | 'duas' | 'hadith' | 'calendar' | 'ramadan' | 'achievements' | 'offlineAudio'; href: string; tint: string }[] = [
    { icon: 'compass-outline', key: 'qibla', href: '/qibla', tint: colors.primary },
    { icon: 'counter', key: 'tasbeeh', href: '/tasbeeh', tint: colors.secondary },
    { icon: 'weather-sunset', key: 'adhkar', href: '/adhkar', tint: colors.tertiary },
    { icon: 'hands-pray', key: 'duas', href: '/duas', tint: colors.success },
    { icon: 'format-quote-open', key: 'hadith', href: '/hadith', tint: colors.gold },
    { icon: 'calendar-month-outline', key: 'calendar', href: '/calendar', tint: colors.primary },
    { icon: 'moon-waxing-crescent', key: 'ramadan', href: '/ramadan', tint: colors.secondary },
    { icon: 'trophy-outline', key: 'achievements', href: '/achievements', tint: colors.gold },
    { icon: 'book-check-outline', key: 'khatm', href: '/khatm', tint: colors.tertiary },
    { icon: 'download-circle-outline', key: 'offlineAudio', href: '/settings/audio-downloads', tint: colors.success },
  ];
  return (
    <Screen tab title={t('more.title')} subtitle={t('more.subtitle')}>
      <Row wrap align="stretch" justify="space-between" gap={spacing.md}>
        {tiles.map((x) => (
          <Tile key={x.key} icon={x.icon} label={t(`features.${x.key}`)} hint={t(`features.${x.key}Hint`)} href={x.href} tint={x.tint} />
        ))}
      </Row>
      <SectionHeader title={t('more.app')} />
      <Card padding={0}>
        <ListItem icon="chart-box-outline" title={t('stats.monthlyReport')} chevron onPress={() => router.push('/report')} />
        <ListItem icon="target" title={t('goals.manage')} chevron onPress={() => router.push('/goal-editor')} />
        <ListItem icon="widgets-outline" title={t('more.widgets')} subtitle={t('more.widgetsHint')} chevron onPress={() => router.push('/about#widgets')} />
        <ListItem icon="cog-outline" title={t('settings.title')} chevron onPress={() => router.push('/settings')} />
        <ListItem icon="shield-lock-outline" title={t('about.privacyTitle')} chevron onPress={() => router.push('/about')} />
        <ListItem icon="information-outline" title={t('about.title')} chevron onPress={() => router.push('/about')} />
      </Card>
      <AdBanner />
    </Screen>
  );
}
