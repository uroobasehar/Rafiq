import * as Sharing from 'expo-sharing';
import { useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AyahImage, FORMAT_PIXELS, FORMAT_RATIO, type AyahImageRef, type ImageFormat, type ImageTemplate } from '@/components/AyahImage';
import { ayahShareText, shareText } from '@/components/islamic';
import { Header } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Chip, Row, Switch, Text } from '@/components/ui';
import { toArabicIndic } from '@/core/time';
import { HADITH } from '@/data/content';
import { getAyah, getSurah } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

/** Make a picture of a verse or a hadith (for a WhatsApp status, a story or a post) and share it. */
export default function ShareAyahScreen() {
  const params = useLocalSearchParams<{ surah: string; ayah: string; hadith?: string; tr?: string }>();
  const hadith = params.hadith ? HADITH.find((h) => h.id === params.hadith) : undefined;
  const surahNo = Math.min(114, Math.max(1, Number(params.surah) || 1));
  const ayahNo = Math.max(1, Number(params.ayah) || 1);
  const { t, lang } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const font = useSettings((s) => s.quranFont);
  const trPref = effectiveTranslation(useSettings((s) => s.translation), lang);
  const [format, setFormat] = useState<ImageFormat>('status');
  const [template, setTemplate] = useState<ImageTemplate>('scheme');
  // Opened from a card: start with that card's language.
  const [trLang, setTrLang] = useState<'en' | 'ur' | 'none'>(params.tr === 'en' || params.tr === 'ur' ? params.tr : trPref === 'none' ? 'none' : trPref);
  const [brand, setBrand] = useState(true);
  const [busy, setBusy] = useState(false);
  const [trShown, setTrShown] = useState(true);
  const ref = useRef<AyahImageRef>(null);

  const data = useAsync(async () => {
    if (hadith) return null;
    const [a, s] = await Promise.all([getAyah(surahNo, ayahNo), getSurah(surahNo)]);
    return a && s ? { a, s } : null;
  }, [surahNo, ayahNo, hadith]);
  // A hadith is shaped like a verse here: Arabic, English, Urdu and a reference line.
  const a = hadith ? { text: hadith.ar, en: hadith.en, ur: hadith.ur, ayah: null } : data.data?.a ? { ...data.data.a, ayah: data.data.a.ayah as number | null } : undefined;
  const s = hadith ? { nameTranslit: hadith.ref, nameAr: '' } : data.data?.s;

  // Fit the preview on screen: full width, but never taller than about 60% of the screen.
  const maxH = height * 0.6;
  const previewW = Math.min(width - spacing.lg * 2, Math.round(maxH / FORMAT_RATIO[format]), 420);
  const translation = a && trLang !== 'none' ? (trLang === 'ur' ? a.ur : a.en) : null;
  const reference = hadith ? `${hadith.ref} · ${lang === 'ur' ? hadith.narrator.ur : hadith.narrator.en}` : s ? `${s.nameTranslit} ${surahNo}:${ayahNo}` : '';
  const referenceAr = hadith ? 'حديث شريف' : s ? `سورة ${s.nameAr} · ${toArabicIndic(ayahNo)}` : '';

  const share = async () => {
    if (!a || !s) return;
    if (Platform.OS === 'web' || !(await Sharing.isAvailableAsync())) {
      toast(t('shareImage.webOnly'));
      void shareText(hadith ? `${hadith.ar}\n\n${translation ?? ''}\n\n— ${hadith.ref}\n\nShared via Rafeeq` : ayahShareText(a.text, translation, s.nameTranslit, surahNo, ayahNo));
      return;
    }
    setBusy(true);
    try {
      const px = FORMAT_PIXELS[format];
      const uri = await captureRef(ref, { format: 'png', quality: 1, width: px.width, height: px.height, result: 'tmpfile', fileName: hadith ? `rafeeq-hadith-${hadith.id}` : `rafeeq-${surahNo}-${ayahNo}` });
      await Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: t('shareImage.title') });
    } catch {
      toast(t('shareImage.failed'), 'alert-circle-outline');
    } finally {
      setBusy(false);
    }
  };

  const formats: { v: ImageFormat; label: string }[] = [
    { v: 'status', label: t('shareImage.format.status') },
    { v: 'portrait', label: t('shareImage.format.portrait') },
    { v: 'square', label: t('shareImage.format.square') },
  ];
  const templates: { v: ImageTemplate; label: string }[] = [
    { v: 'scheme', label: t('shareImage.template.scheme') },
    { v: 'paper', label: t('shareImage.template.paper') },
    { v: 'night', label: t('shareImage.template.night') },
    { v: 'minimal', label: t('shareImage.template.minimal') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <Header back title={t('shareImage.title')} subtitle={reference} />
      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + 170, gap: spacing.lg }}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ borderRadius: 14, overflow: 'hidden', elevation: 4, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
            {a && s ? (
              <AyahImage
                ref={ref}
                width={previewW}
                format={format}
                template={template}
                arabic={a.text}
                ayah={a.ayah}
                translation={translation}
                translationLang={trLang === 'ur' ? 'ur' : 'en'}
                reference={reference}
                referenceAr={referenceAr}
                font={font}
                showBrand={brand}
                onFit={(f) => setTrShown(f.translationShown)}
              />
            ) : (
              <View style={{ width: previewW, height: previewW * FORMAT_RATIO[format], backgroundColor: colors.surfaceContainer }} />
            )}
          </View>
          {translation && !trShown ? (
            <Text variant="caption" color="onSurfaceVariant" align="center" style={{ marginTop: spacing.sm }}>
              {t('shareImage.tooLong')}
            </Text>
          ) : null}
        </View>

        <View style={{ gap: spacing.sm }}>
          <Text variant="label" color="onSurfaceVariant">
            {t('shareImage.formatLabel')}
          </Text>
          <Row gap={8} wrap>
            {formats.map((f) => (
              <Chip key={f.v} label={f.label} selected={format === f.v} onPress={() => setFormat(f.v)} />
            ))}
          </Row>
          <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
            {t('shareImage.style')}
          </Text>
          <Row gap={8} wrap>
            {templates.map((x) => (
              <Chip key={x.v} label={x.label} selected={template === x.v} onPress={() => setTemplate(x.v)} />
            ))}
          </Row>
          <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
            {t('quran.translation')}
          </Text>
          <Row gap={8} wrap>
            <Chip label="English" selected={trLang === 'en'} onPress={() => setTrLang('en')} />
            <Chip label="اردو" selected={trLang === 'ur'} onPress={() => setTrLang('ur')} />
            <Chip label={t('quran.trNone')} selected={trLang === 'none'} onPress={() => setTrLang('none')} />
          </Row>
          <Row justify="space-between" style={{ marginTop: spacing.sm }}>
            <Text variant="body">{t('shareImage.showBrand')}</Text>
            <Switch value={brand} onValueChange={setBrand} label={t('shareImage.showBrand')} />
          </Row>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, gap: spacing.sm, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
        <Button label={t('shareImage.share')} icon="whatsapp" loading={busy} disabled={!a} onPress={() => void share()} />
        <Text variant="caption" color="onSurfaceVariant" align="center">
          {t('shareImage.hint')}
        </Text>
      </View>
    </View>
  );
}
