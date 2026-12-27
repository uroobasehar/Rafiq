import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';
import { ArabicText, shareText, TranslationText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { LangToggle, ScriptureCard } from '@/components/ScriptureCard';
import { Chip, HeroCard, IconButton, Row, Text } from '@/components/ui';
import { dailyIndex } from '@/core/dailyContent';
import { HADITH, type Hadith } from '@/data/content';
import { useT } from '@/i18n';
import { AdBanner } from '@/services/ads';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useCardLang, useDefaultCardLang } from '@/viewmodels/cardLang';
import { useToday } from '@/viewmodels/common';

/** A hadith with its own EN | UR switch (starting from the default chosen at the top of the page). */
function HadithCard({ h }: { h: Hadith }) {
  const { t } = useT();
  const [tr, onLang] = useCardLang();
  const text = tr === 'ur' ? h.ur : h.en;
  return (
    <ScriptureCard
      tone="gold"
      label={h.ref}
      icon="book-check-outline"
      lang={tr}
      onLang={onLang}
      actions={[
        { icon: 'image-outline', label: t('shareImage.title'), onPress: () => router.push({ pathname: '/share-ayah', params: { hadith: h.id, tr } }) },
        { icon: 'share-variant-outline', label: t('common.share'), onPress: () => void shareText(`${h.ar}\n\n${text}\n\n— ${h.ref}\n\nShared via Rafeeq`) },
      ]}
      arabic={h.ar}
      arabicSize={20}
      translation={text}
      footer={`${t('hadith.narratedBy', { name: tr === 'ur' ? h.narrator.ur : h.narrator.en })} · ${t(`grades.${h.grade}` as 'grades.sahih')}`}
    />
  );
}

export default function HadithScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const [topic, setTopic] = useState<string | null>(null);
  const daily = HADITH[dailyIndex(today, HADITH.length, 3)];
  const topics = useMemo(() => [...new Set(HADITH.map((h) => h.topic))], []);
  const list = topic ? HADITH.filter((h) => h.topic === topic) : HADITH;
  const setSettings = useSettings((s) => s.set);
  // The switch at the top sets every card's starting language (also in Settings); each card can still flip alone.
  const allTr = useDefaultCardLang();
  const setAll = (v: 'en' | 'ur') => setSettings({ homeTranslation: v });
  const [tr, setTr] = useCardLang();
  return (
    <Screen back title={t('features.hadith')} subtitle={t('hadith.subtitle', { count: HADITH.length })}>
      <HeroCard>
        <Text variant="overline" color={colors.goldSoft}>
          {t('home.hadithOfDay')}
        </Text>
        <ArabicText size={21} color="#FFFFFF" style={{ marginTop: spacing.sm }}>
          {daily.ar}
        </ArabicText>
        <TranslationText lang={tr} color="rgba(255,255,255,0.86)" style={{ marginTop: spacing.sm }}>
          {tr === 'ur' ? daily.ur : daily.en}
        </TranslationText>
        <Row justify="space-between" gap={8} style={{ marginTop: spacing.md }}>
          <Text variant="caption" color={colors.goldSoft} style={{ flex: 1 }}>
            {`${daily.ref} · ${t('hadith.narratedBy', { name: tr === 'ur' ? daily.narrator.ur : daily.narrator.en })}`}
          </Text>
          <LangToggle value={tr} onChange={setTr} onDark />
          <IconButton icon="image-outline" variant="onHero" size={36} label={t('shareImage.title')} onPress={() => router.push({ pathname: '/share-ayah', params: { hadith: daily.id, tr } })} />
        </Row>
      </HeroCard>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={t('common.all')} selected={!topic} onPress={() => setTopic(null)} />
        {topics.map((tp) => (
          <Chip key={tp} label={t(`hadith.topics.${tp}` as 'hadith.topics.intention')} selected={topic === tp} onPress={() => setTopic(tp)} />
        ))}
      </ScrollView>
      <Row justify="space-between" gap={8}>
        <Text variant="label" color="onSurfaceVariant" style={{ flex: 1 }}>
          {t('hadith.allTranslations')}
        </Text>
        <LangToggle value={allTr} onChange={setAll} />
      </Row>
      {list.map((h) => (
        <HadithCard key={h.id} h={h} />
      ))}
      <Text variant="caption" color="onSurfaceVariant">
        {t('hadith.sourceNote')}
      </Text>
      <AdBanner />
    </Screen>
  );
}
