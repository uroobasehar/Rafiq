import * as Application from 'expo-application';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import React from 'react';
import { Platform, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, HeroCard, Icon, ListItem, Row, SectionHeader, Text } from '@/components/ui';
import { useT } from '@/i18n';
import { spacing } from '@/theme/tokens';

const CREDITS: { title: string; body: string }[] = [
  { title: 'Quran text', body: 'Uthmani Hafs text of the King Fahd Glorious Quran Printing Complex (via QuranEnc / quran-json, CC BY-SA 4.0).' },
  { title: 'Translations', body: 'English: Saheeh International. Urdu: Abul A‘la Maududi (Tafheem-ul-Quran). Distributed by Tanzil.net.' },
  { title: 'Mushaf layout', body: 'Page, juz, hizb and sajda boundaries of the 604-page Madani Mushaf from quran-meta (MIT), cross-checked against KFGQPC data.' },
  { title: 'Rafeeq PDF Mushaf', body: 'Rafeeq’s own 16-line PDF: the Indo-Pak (Taj Company) page and line breaks from the Quranic Universal Library (Tarteel AI), typeset from the verified KFGQPC text in the KFGQPC Hafs font. No scanned pages are used.' },
  { title: 'Tajweed colours', body: 'Rulings from the @quran.ws/tajweed engine (MIT) and rule corpus (CC BY 4.0); colour legends from @quran.ws/tajweed-schemes (CC BY 4.0), modelled on printed colour-coded mushafs. Computed on the app’s own text.' },
  { title: 'Tafheem-ul-Quran notes', body: 'Sayyid Abul A‘la Maududi’s notes and surah introductions, downloaded from the Quran.com API when you open or download them, then kept on the phone.' },
  { title: 'Logo', body: 'The name رفیق in Noto Nastaliq Urdu (SIL Open Font License) inside an eight-pointed star; artwork original to Rafeeq.' },
  { title: 'Fonts', body: 'KFGQPC Uthmanic Script HAFS (free to redistribute unmodified), Amiri Quran, Noto Naskh Arabic, Noto Nastaliq Urdu and Plus Jakarta Sans (SIL Open Font License).' },
  { title: 'Hadith & adhkar', body: 'Arabic texts verified against the open hadith-collection database (hadith, MIT) incl. Hisn al-Muslim; only narrations graded sahih or hasan are included. Translations are original to Rafeeq.' },
  { title: 'Prayer times', body: 'Adhan JS (MIT) by Batoul Apps — astronomical calculations with 15 regional methods. Hijri dates from the Umm al-Qura calendar (hijri-converter, MIT).' },
  { title: 'Recitations', body: 'Streamed verse-by-verse from EveryAyah.com with the Islamic Network CDN as fallback; reciters retain all rights to their recordings.' },
  { title: 'Cities', body: 'Natural Earth populated places (public domain) via city-timezones (MIT).' },
];

export default function AboutScreen() {
  const { t } = useT();
  return (
    <Screen back title={t('about.title')}>
      <HeroCard>
        <Row gap={spacing.md}>
          <Image source={require('../../assets/images/logo-mark.png')} style={{ width: 84, height: 84 }} contentFit="contain" accessibilityLabel="Rafeeq — رفیق" />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="title" color="onHero">{t('about.tagline')}</Text>
            <Text variant="caption" color="onHeroMuted">{`v${Application.nativeApplicationVersion ?? '1.0.0'} · ${Platform.OS}`}</Text>
          </View>
        </Row>
      </HeroCard>

      <SectionHeader title={t('about.goalTitle')} icon="bullseye-arrow" />
      <Card style={{ gap: spacing.sm }}>
        <Text variant="body">{t('about.goal')}</Text>
      </Card>

      <Card variant="gold" style={{ gap: spacing.sm, alignItems: 'center' }}>
        <Icon name="hand-heart-outline" color="onSecondaryContainer" size={28} />
        <Text variant="subtitle" color="onSecondaryContainer" align="center">
          {t('about.dedicationTitle')}
        </Text>
        <Text variant="body" color="onSecondaryContainer" align="center">
          {t('about.dedication')}
        </Text>
        <Text script="arabic" size={22} color="onSecondaryContainer" align="center">
          اللَّهُمَّ اغْفِرْ لَهُ وَارْحَمْهُ
        </Text>
        <Text variant="caption" color="onSecondaryContainer" align="center">
          {t('about.duaMeaning')}
        </Text>
      </Card>

      <Card padding={0}>
        <ListItem icon="shield-lock-outline" title={t('about.privacyTitle')} subtitle={t('about.privacy1')} chevron onPress={() => router.push('/privacy')} />
        <ListItem icon="widgets-outline" title={t('more.widgets')} subtitle={t('more.widgetsHint')} chevron onPress={() => router.push('/widgets')} />
      </Card>

      <SectionHeader title={t('about.credits')} icon="heart-outline" />
      <Card style={{ gap: spacing.md }}>
        {CREDITS.map((c) => (
          <View key={c.title} style={{ gap: 2 }}>
            <Text variant="label" script="latin" align="left">{c.title}</Text>
            <Text variant="caption" color="onSurfaceVariant" script="latin" align="left">{c.body}</Text>
          </View>
        ))}
      </Card>
      <Text variant="caption" color="onSurfaceVariant" align="center">{t('about.dua')}</Text>
    </Screen>
  );
}
