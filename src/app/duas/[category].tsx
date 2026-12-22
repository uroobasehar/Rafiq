import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { DhikrCard } from '@/components/DhikrCard';
import { Screen } from '@/components/Screen';
import { EmptyState } from '@/components/ui';
import { DUA_CATEGORIES, DUAS } from '@/data/content';
import { useT } from '@/i18n';

export default function DuaCategory() {
  const { category } = useLocalSearchParams<{ category: string }>();
  const { t, lang } = useT();
  const cat = DUA_CATEGORIES.find((c) => c.id === category);
  const items = DUAS.filter((d) => d.cat === category);
  return (
    <Screen back title={cat ? cat[lang] : t('features.duas')} subtitle={t('duas.count', { count: items.length })}>
      {items.length ? items.map((d) => <DhikrCard key={d.id} d={d} />) : <EmptyState icon="hands-pray" title={t('duas.noResults')} />}
    </Screen>
  );
}
