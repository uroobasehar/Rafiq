import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { DhikrCard } from '@/components/DhikrCard';
import { Screen } from '@/components/Screen';
import { Icon, IconButton, Row, Text, type IconName } from '@/components/ui';
import { DUA_CATEGORIES, DUAS } from '@/data/content';
import { useT } from '@/i18n';
import { AdBanner } from '@/services/ads';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064B-\u065F\u0670]/g, '');

export default function DuasIndex() {
  const { t, lang } = useT();
  const { colors, font } = useTheme();
  const [q, setQ] = useState('');
  const results = useMemo(() => {
    const f = fold(q.trim());
    if (f.length < 2) return null;
    return DUAS.filter((d) => fold(`${d.en} ${d.ur} ${d.tr} ${d.ar} ${d.title?.en ?? ''} ${d.ref}`).includes(f)).slice(0, 30);
  }, [q]);
  const tints = [colors.primary, colors.secondary, colors.tertiary, colors.success, colors.gold];
  return (
    <Screen back title={t('features.duas')} subtitle={t('duas.subtitle', { count: DUAS.length })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceContainer, borderRadius: radius.pill, paddingHorizontal: spacing.lg, height: 48, gap: 8 }}>
        <Icon name="magnify" />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('duas.search')}
          placeholderTextColor={colors.onSurfaceVariant}
          accessibilityLabel={t('duas.search')}
          style={{ flex: 1, color: colors.onSurface, fontFamily: font('regular'), fontSize: 15, textAlign: lang === 'en' ? 'left' : 'right' }}
        />
        {q ? <IconButton icon="close-circle" size={32} label={t('common.clear')} onPress={() => setQ('')} /> : null}
      </View>
      {results ? (
        results.length ? (
          results.map((d) => <DhikrCard key={d.id} d={d} />)
        ) : (
          <Text variant="body" color="onSurfaceVariant" align="center" style={{ padding: spacing.xl }}>
            {t('duas.noResults')}
          </Text>
        )
      ) : (
        <Row wrap align="stretch" justify="space-between" gap={spacing.md}>
          {DUA_CATEGORIES.map((c, i) => {
            const tint = tints[i % tints.length];
            const count = DUAS.filter((d) => d.cat === c.id).length;
            return (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={`${c[lang]}, ${count}`}
                onPress={() => router.push(`/duas/${c.id}`)}
                style={{ width: '48%', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, borderWidth: 1, borderColor: colors.outlineVariant }}
              >
                <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: tint + '1F', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon name={c.icon as IconName} size={23} color={tint} />
                </View>
                <Text variant="subtitle" numberOfLines={2}>
                  {c[lang]}
                </Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {t('duas.count', { count })}
                </Text>
              </Pressable>
            );
          })}
        </Row>
      )}
      <AdBanner />
    </Screen>
  );
}
