import React, { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ArabicText, shareText, TranslationText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { Badge, Card, Chip, HeroCard, IconButton, Row, Text } from '@/components/ui';
import { dailyIndex } from '@/core/dailyContent';
import { HADITH, type Hadith } from '@/data/content';
import { useT } from '@/i18n';
import { AdBanner } from '@/services/ads';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useToday } from '@/viewmodels/common';

function HadithCard({ h }: { h: Hadith }) {
  const { t, lang } = useT();
  const tr = lang === 'ur' ? h.ur : h.en;
  return (
    <Card style={{ gap: spacing.sm }}>
      <ArabicText size={20}>{h.ar}</ArabicText>
      <TranslationText lang={lang === 'ur' ? 'ur' : 'en'}>{tr}</TranslationText>
      <Row justify="space-between" style={{ marginTop: 4 }}>
        <View style={{ flex: 1, gap: 4 }}>
          <Row gap={6} wrap>
            <Badge tone="emerald" label={h.ref} />
            <Badge tone="neutral" label={t(`grades.${h.grade}` as 'grades.sahih')} />
          </Row>
          <Text variant="caption" color="onSurfaceVariant">
            {t('hadith.narratedBy', { name: lang === 'ur' ? h.narrator.ur : h.narrator.en })}
          </Text>
        </View>
        <IconButton icon="share-variant-outline" label={t('common.share')} onPress={() => void shareText(`${h.ar}\n\n${tr}\n\n— ${h.ref}\n\nShared via Rafiq`)} />
      </Row>
    </Card>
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
  return (
    <Screen back title={t('features.hadith')} subtitle={t('hadith.subtitle', { count: HADITH.length })}>
      <HeroCard>
        <Text variant="overline" color={colors.goldSoft}>
          {t('home.hadithOfDay')}
        </Text>
        <ArabicText size={21} color="#FFFFFF" style={{ marginTop: spacing.sm }}>
          {daily.ar}
        </ArabicText>
        <TranslationText lang={lang === 'ur' ? 'ur' : 'en'} color="rgba(255,255,255,0.86)" style={{ marginTop: spacing.sm }}>
          {lang === 'ur' ? daily.ur : daily.en}
        </TranslationText>
        <Text variant="caption" color={colors.goldSoft} style={{ marginTop: spacing.md }}>
          {`${daily.ref} · ${t('hadith.narratedBy', { name: lang === 'ur' ? daily.narrator.ur : daily.narrator.en })}`}
        </Text>
      </HeroCard>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label={t('common.all')} selected={!topic} onPress={() => setTopic(null)} />
        {topics.map((tp) => (
          <Chip key={tp} label={t(`hadith.topics.${tp}` as 'hadith.topics.intention')} selected={topic === tp} onPress={() => setTopic(tp)} />
        ))}
      </ScrollView>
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
