import * as Application from 'expo-application';
import { Image } from 'expo-image';
import React from 'react';
import { Platform, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Card, HeroCard, Icon, Row, SectionHeader, Text, type IconName } from '@/components/ui';
import { useT } from '@/i18n';
import { spacing } from '@/theme/tokens';

function Point({ icon, text }: { icon: IconName; text: string }) {
  return (
    <Row gap={12} align="flex-start">
      <Icon name={icon} size={20} color="primary" />
      <Text variant="bodySmall" style={{ flex: 1 }}>
        {text}
      </Text>
    </Row>
  );
}

const CREDITS: { title: string; body: string }[] = [
  { title: 'Quran text', body: 'Uthmani Hafs text of the King Fahd Glorious Quran Printing Complex (via QuranEnc / quran-json, CC BY-SA 4.0).' },
  { title: 'Translations', body: 'English: Saheeh International. Urdu: Abul A‘la Maududi (Tafheem-ul-Quran). Distributed by Tanzil.net.' },
  { title: 'Mushaf layout', body: 'Page, juz, hizb and sajda boundaries of the 604-page Madani Mushaf from quran-meta (MIT), cross-checked against KFGQPC data.' },
  { title: 'Rafiq PDF Mushaf', body: 'Rafiq’s own 16-line PDF: the Indo-Pak (Taj Company) page and line breaks from the Quranic Universal Library (Tarteel AI), typeset from the verified KFGQPC text in the KFGQPC Hafs font. No scanned pages are used.' },
  { title: 'Tajweed colours', body: 'Rulings from the @quran.ws/tajweed engine (MIT) and rule corpus (CC BY 4.0); colour legends from @quran.ws/tajweed-schemes (CC BY 4.0), modelled on printed colour-coded mushafs. Computed on the app’s own text.' },
  { title: 'Tafheem-ul-Quran notes', body: 'Sayyid Abul A‘la Maududi’s notes and surah introductions, downloaded from the Quran.com API when you open or download them, then kept on the phone.' },
  { title: 'Logo', body: 'The name رفیق in Noto Nastaliq Urdu (SIL Open Font License) inside an eight-pointed star; artwork original to Rafiq.' },
  { title: 'Fonts', body: 'KFGQPC Uthmanic Script HAFS (free to redistribute unmodified), Amiri Quran, Noto Naskh Arabic, Noto Nastaliq Urdu and Plus Jakarta Sans (SIL Open Font License).' },
  { title: 'Hadith & adhkar', body: 'Arabic texts verified against the open hadith-collection database (hadith, MIT) incl. Hisn al-Muslim; only narrations graded sahih or hasan are included. Translations are original to Rafiq.' },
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
          <Image source={require('../../assets/images/logo-mark.png')} style={{ width: 84, height: 84 }} contentFit="contain" accessibilityLabel="Rafiq — رفیق" />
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

      <SectionHeader title={t('about.privacyTitle')} icon="shield-lock-outline" />
      <Card style={{ gap: spacing.md }}>
        <Point icon="cellphone-lock" text={t('about.privacy1')} />
        <Point icon="map-marker-off-outline" text={t('about.privacy2')} />
        <Point icon="account-off-outline" text={t('about.privacy3')} />
        <Point icon="wifi-strength-1" text={t('about.privacy4')} />
        <Point icon="advertisements-off" text={t('about.privacy5')} />
      </Card>

      <SectionHeader title={t('about.permissions')} icon="key-outline" />
      <Card style={{ gap: spacing.md }}>
        <Point icon="crosshairs-gps" text={t('about.permLocation')} />
        <Point icon="bell-outline" text={t('about.permNotifications')} />
        <Point icon="alarm" text={t('about.permAlarms')} />
        <Point icon="music-note-outline" text={t('about.permAudio')} />
      </Card>

      <SectionHeader title={t('more.widgets')} icon="widgets-outline" />
      <Card variant="filled" style={{ gap: spacing.sm }}>
        <Text variant="bodySmall">{t('about.widgetsHow')}</Text>
        <View style={{ gap: 6 }}>
          <Point icon="clock-outline" text={t('about.widgetPrayer')} />
          <Point icon="timer-sand" text={t('about.widgetNext')} />
          <Point icon="book-open-variant" text={t('about.widgetAyah')} />
          <Point icon="target" text={t('about.widgetGoals')} />
        </View>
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
