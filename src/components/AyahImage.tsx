import { LinearGradient } from 'expo-linear-gradient';
import React, { forwardRef, useRef, useState } from 'react';
import { Text as RNText, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { IslamicPattern } from '@/components/ui';
import type { QuranFont } from '@/stores/settingsStore';
import { adaptQuranText, ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

export type ImageFormat = 'status' | 'portrait' | 'square';
export type ImageTemplate = 'scheme' | 'paper' | 'night' | 'minimal';

/** Width:height of each format — status fits WhatsApp/Instagram stories (1080×1920). */
export const FORMAT_RATIO: Record<ImageFormat, number> = { status: 16 / 9, portrait: 5 / 4, square: 1 };
export const FORMAT_PIXELS: Record<ImageFormat, { width: number; height: number }> = {
  status: { width: 1080, height: 1920 },
  portrait: { width: 1080, height: 1350 },
  square: { width: 1080, height: 1080 },
};

export interface AyahImageProps {
  width: number;
  format: ImageFormat;
  template: ImageTemplate;
  arabic: string;
  /** The verse number for a Quranic verse; null for a hadith or dua (Arabic prose, no verse marker). */
  ayah: number | null;
  translation: string | null;
  translationLang: 'en' | 'ur';
  reference: string;
  referenceAr: string;
  font: QuranFont;
  showBrand: boolean;
}

/** A starburst ornament for the corners and the title. */
function Ornament({ size, color }: { size: number; color: string }) {
  const c = size / 2;
  let d = '';
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? c * 0.95 : c * 0.45;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    d += `${i === 0 ? 'M' : 'L'}${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
  }
  return (
    <Svg width={size} height={size}>
      <G fill="none" stroke={color} strokeWidth={size / 18}>
        <Path d={d + 'Z'} />
      </G>
    </Svg>
  );
}

/**
 * The picture that gets shared: ayah, translation and reference on one of four backgrounds. Text shrinks until it
 * fits the frame; if even the smallest size doesn't fit, the translation is left out and the parent is told.
 */
export type AyahImageRef = React.ComponentRef<typeof View>;

export const AyahImage = forwardRef<AyahImageRef, AyahImageProps & { onFit?: (fit: { scale: number; translationShown: boolean }) => void }>(function AyahImage(props, ref) {
  const { width: W, format, template, arabic, ayah, translation, translationLang, reference, referenceAr, font, showBrand, onFit } = props;
  const { colors } = useTheme();
  const H = Math.round(W * FORMAT_RATIO[format]);
  const u = W / 360; // design unit: sizes below are for a 360-px-wide card
  const [fit, setFit] = useState({ key: '', scale: 1, dropTranslation: false });
  const contentKey = `${arabic}|${translation ?? ''}|${format}|${W}|${font}`;
  const scale = fit.key === contentKey ? fit.scale : 1;
  const dropTranslation = fit.key === contentKey && fit.dropTranslation;
  // The frame's free height and the text block's natural height; whichever is measured last triggers the fit.
  const avail = useRef(0);
  const natural = useRef(0);
  const theme = {
    scheme: { bg: [colors.heroStart, colors.heroMid, colors.heroEnd], arabic: '#FFFFFF', text: 'rgba(255,255,255,0.92)', accent: '#F3D27A', pattern: '#FFFFFF' },
    paper: { bg: ['#FBF6EA', '#F5EBD3', '#EFE2C4'], arabic: '#1F2A24', text: '#3B463F', accent: '#A9792B', pattern: '#A9792B' },
    night: { bg: ['#0B1220', '#111C2E', '#0A0F1A'], arabic: '#F3D27A', text: 'rgba(255,255,255,0.86)', accent: '#F3D27A', pattern: '#F3D27A' },
    minimal: { bg: ['#FFFFFF', '#FFFFFF', '#F6F7F6'], arabic: colors.primary, text: '#3A3F3C', accent: colors.primary, pattern: colors.primary },
  }[template];

  const arabicSize = Math.round(26 * u * scale);
  const trSize = Math.round((translationLang === 'ur' ? 15 : 14) * u * Math.max(scale, 0.55));
  const showTr = !!translation && !dropTranslation;

  const fitNow = () => {
    const a = avail.current;
    const h = natural.current;
    if (!a || !h) return;
    if (h <= a + 1) {
      if (fit.key !== contentKey) {
        setFit({ key: contentKey, scale, dropTranslation });
        onFit?.({ scale, translationShown: showTr });
      }
      return;
    }
    if (scale > 0.31) {
      const next = Math.max(0.3, scale * Math.max(0.6, Math.sqrt(a / h) * 0.97));
      setFit({ key: contentKey, scale: next, dropTranslation });
      onFit?.({ scale: next, translationShown: showTr });
    } else if (showTr) {
      setFit({ key: contentKey, scale: 0.6, dropTranslation: true });
      onFit?.({ scale: 0.6, translationShown: false });
    }
  };
  const onFrame = (e: LayoutChangeEvent) => {
    avail.current = e.nativeEvent.layout.height;
    fitNow();
  };
  const onContent = (e: LayoutChangeEvent) => {
    natural.current = e.nativeEvent.layout.height;
    fitNow();
  };

  return (
    <View ref={ref} collapsable={false} style={{ width: W, height: H, overflow: 'hidden', backgroundColor: theme.bg[0] }}>
      <LinearGradient colors={theme.bg as [string, string, string]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <IslamicPattern width={W} height={H} color={theme.pattern} opacity={template === 'minimal' ? 0.05 : 0.08} cell={Math.round(56 * u)} />
      <View style={{ position: 'absolute', top: 14 * u, left: 14 * u, right: 14 * u, bottom: 14 * u, borderWidth: 1.2 * u, borderColor: theme.accent + '99', borderRadius: 18 * u }} />
      <View style={{ position: 'absolute', top: 20 * u, left: 20 * u, right: 20 * u, bottom: 20 * u, borderWidth: 0.6 * u, borderColor: theme.accent + '55', borderRadius: 14 * u }} />
      {[
        { top: 8 * u, left: 8 * u },
        { top: 8 * u, right: 8 * u },
        { bottom: 8 * u, left: 8 * u },
        { bottom: 8 * u, right: 8 * u },
      ].map((pos, i) => (
        <View key={i} style={{ position: 'absolute', ...pos }}>
          <Ornament size={18 * u} color={theme.accent} />
        </View>
      ))}

      <View style={{ flex: 1, paddingHorizontal: 36 * u, paddingTop: 40 * u, paddingBottom: (showBrand ? 44 : 36) * u }}>
        <View style={{ alignItems: 'center', marginBottom: 10 * u }}>
          <RNText style={{ fontFamily: fonts.arabic.bold, fontSize: 17 * u, lineHeight: 30 * u, color: theme.accent, textAlign: 'center' }}>{referenceAr}</RNText>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', overflow: 'hidden' }} onLayout={onFrame}>
          <View onLayout={onContent}>
            <RNText
              style={{
                fontFamily: ayah == null ? fonts.arabic.medium : font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri,
                fontSize: ayah == null ? arabicSize * 0.92 : arabicSize,
                lineHeight: Math.round(arabicSize * 1.9),
                color: theme.arabic,
                textAlign: 'center',
                writingDirection: 'rtl',
              }}
            >
              {ayah == null ? adaptQuranText(arabic, 'amiri') : `${adaptQuranText(arabic, font)} ${ayahEndMarker(ayah, font)}`}
            </RNText>
            {showTr ? (
              <RNText
                style={{
                  marginTop: 14 * u * Math.max(scale, 0.6),
                  fontFamily: translationLang === 'ur' ? fonts.urdu.regular : fonts.latin.medium,
                  fontSize: trSize,
                  lineHeight: Math.round(trSize * (translationLang === 'ur' ? 2.1 : 1.45)),
                  color: theme.text,
                  textAlign: 'center',
                  writingDirection: translationLang === 'ur' ? 'rtl' : 'ltr',
                }}
              >
                {translation}
              </RNText>
            ) : null}
          </View>
        </View>
        <View style={{ alignItems: 'center', marginTop: 12 * u }}>
          <View style={{ height: 1 * u, width: 60 * u, backgroundColor: theme.accent + '88', marginBottom: 8 * u }} />
          <RNText style={{ fontFamily: fonts.latin.semibold, fontSize: 12.5 * u, color: theme.text, textAlign: 'center' }}>{reference}</RNText>
        </View>
      </View>
      {showBrand ? (
        <View style={{ position: 'absolute', bottom: 24 * u, left: 0, right: 0, alignItems: 'center' }}>
          <RNText style={{ fontFamily: fonts.latin.medium, fontSize: 9.5 * u, color: theme.text, opacity: 0.7, letterSpacing: 1.2 * u }}>RAFEEQ · رفيق</RNText>
        </View>
      ) : null}
    </View>
  );
});
