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
import { useToday } from '@/viewmodels/common';

function HadithCard({ h, tr, onLang }: { h: Hadith; tr: 'en' | 'ur'; onLang: (v: 'en' | 'ur') => void }) {
  const { t } = useT();
  const text = tr === 'ur' ? h.ur : h.en;
  return (
    <ScriptureCard
      tone="gold"
      label={h.ref}
      icon="book-check-outline"
      lang={tr}
      onLang={onLang}
      actions={[
        { icon: 'image-outline', label: t('shareImage.title'), onPress: () => router.push({ pathname: '/share-ayah', params: { hadith: h.id } }) },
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
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const [topic, setTopic] = useState<string | null>(null);
  const daily = HADITH[dailyIndex(today, HADITH.length, 3)];
  const topics = useMemo(() => [...new Set(HADITH.map((h) => h.topic))], []);
  const list = topic ? HADITH.filter((h) => h.topic === topic) : HADITH;
  const homeTr = useSettings((s) => s.homeTranslation);
  const setSettings = useSettings((s) => s.set);
  const tr: 'en' | 'ur' = homeTr === 'auto' ? (lang === 'ur' ? 'ur' : 'en') : homeTr;
  const setTr = (v: 'en' | 'ur') => setSettings({ homeTranslation: v });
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
          <IconButton icon="image-outline" variant="onHero" size={36} label={t('shareImage.title')} onPress={() => router.push({ pathname: '/share-ayah', params: { hadith: daily.id } })} />
        </Row>
      </HeroCard>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={t('common.all')} selected={!topic} onPress={() => setTopic(null)} />
        {topics.map((tp) => (
          <Chip key={tp} label={t(`hadith.topics.${tp}` as 'hadith.topics.intention')} selected={topic === tp} onPress={() => setTopic(tp)} />
        ))}
      </ScrollView>
      {list.map((h) => (
        <HadithCard key={h.id} h={h} tr={tr} onLang={setTr} />
      ))}
      <Text variant="caption" color="onSurfaceVariant">
        {t('hadith.sourceNote')}
      </Text>
      <AdBanner />
    </Screen>
  );
}
