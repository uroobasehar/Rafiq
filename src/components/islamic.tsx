import React from 'react';
import { TajweedVerse, type TajweedLookup } from './Tajweed';
import { Share, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Marker } from '@/core/mushafMarkers';
import type { PrayerName, TimingName } from '@/core/prayer';
import { toArabicIndic } from '@/core/time';
import type { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { adaptQuranText } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';
import { Text, type IconName } from './ui';
import { inkRoomStyle } from './ui/Text';

export const PRAYER_ICONS: Record<TimingName, IconName> = {
  fajr: 'weather-sunset-up',
  sunrise: 'white-balance-sunny',
  dhuhr: 'weather-sunny',
  asr: 'weather-partly-cloudy',
  maghrib: 'weather-sunset-down',
  isha: 'weather-night',
};

export const STATUS_META: Record<string, { icon: IconName; tone: 'success' | 'emerald' | 'warning' | 'gold' | 'error' }> = {
  jamaah: { icon: 'account-group', tone: 'success' },
  ontime: { icon: 'check-circle', tone: 'emerald' },
  late: { icon: 'clock-alert-outline', tone: 'warning' },
  qada: { icon: 'restore', tone: 'gold' },
  missed: { icon: 'close-circle-outline', tone: 'error' },
  excused: { icon: 'flower-tulip-outline', tone: 'gold' },
};

export type { PrayerName };

/** Quran text in the user's chosen Mushaf font with the matching encoding. */
export function QuranText({
  children,
  size,
  style,
  center,
  onPress,
  color,
  tajweed,
  ayahId,
}: {
  children: string;
  size?: number;
  style?: StyleProp<TextStyle>;
  center?: boolean;
  onPress?: () => void;
  color?: string;
  /** Colour the tajweed rules: `children` must then start with the verse text of `ayahId`. */
  tajweed?: TajweedLookup | null;
  ayahId?: number;
}) {
  const { colors, scale } = useTheme();
  const font = useSettings((s) => s.quranFont);
  const base = useSettings((s) => s.arabicSize);
  const fs = (size ?? base) * scale;
  const look: TextStyle = {
    fontFamily: font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri,
    fontSize: fs,
    lineHeight: Math.round(fs * (font === 'hafs' ? 1.95 : 2.1)),
    color: color ?? colors.onSurface,
    textAlign: center ? 'center' : 'right',
    writingDirection: 'rtl',
  };
  if (tajweed && ayahId) {
    // Word by word, so each coloured word keeps its exact shape and width (see TajweedWord).
    const lh = Number(look.lineHeight);
    return (
      <View style={style as StyleProp<ViewStyle>}>
        <TajweedVerse text={children} ayahId={ayahId} tajweed={tajweed} adapt={(x) => adaptQuranText(x, font)} center={center} onPress={onPress} style={{ ...look, textAlign: undefined, ...inkRoomStyle(font === 'hafs' ? 'hafs' : 'amiri', fs, lh) }} />
      </View>
    );
  }
  return (
    <Text script="arabic" onPress={onPress} selectable style={[look, style]}>
      {adaptQuranText(children, font)}
    </Text>
  );
}

/** Classical Arabic (duas, hadith) in Naskh. */
export function ArabicText({ children, size = 22, style, center, color }: { children: string; size?: number; style?: StyleProp<TextStyle>; center?: boolean; color?: string }) {
  const { colors, scale } = useTheme();
  const fs = size * scale;
  return (
    <Text
      script="arabic"
      selectable
      style={[
        { fontFamily: fonts.arabic.medium, fontSize: fs, lineHeight: Math.round(fs * 1.85), color: color ?? colors.onSurface, textAlign: center ? 'center' : 'right', writingDirection: 'rtl' },
        style,
      ]}
    >
      {adaptQuranText(children, 'amiri')}
    </Text>
  );
}

/** Translation text that switches to Nastaliq for Urdu. */
export function TranslationText({ children, lang, size, color, style, numberOfLines }: { children: string; lang: 'en' | 'ur'; size?: number; color?: string; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const base = useSettings((s) => s.translationSize);
  const { colors } = useTheme();
  return (
    <Text script={lang === 'ur' ? 'urdu' : 'latin'} size={size ?? base} color={color ?? colors.onSurfaceVariant} align={lang === 'ur' ? 'right' : 'left'} style={style} numberOfLines={numberOfLines} selectable>
      {children}
    </Text>
  );
}

function starPath(cx: number, cy: number, r: number) {
  let d = '';
  for (let i = 0; i < 16; i++) {
    const rr = i % 2 === 0 ? r : r * 0.8;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`;
  }
  return d + 'Z';
}

/** Eight-pointed star badge with a number (surah list, ayah markers). */
export function StarNumber({ n, size = 40, filled, arabic }: { n: number; size?: number; filled?: boolean; arabic?: boolean }) {
  const { colors } = useTheme();
  const label = arabic ? toArabicIndic(n) : String(n);
  return (
    <View style={{ width: size, height: size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size}>
        <Path d={starPath(size / 2, size / 2, size / 2 - 1.5)} fill={filled ? colors.secondaryContainer : 'none'} stroke={colors.gold} strokeWidth={1.4} />
        <G>
          <SvgText
            x={size / 2}
            y={size / 2 + size * 0.13}
            fontSize={label.length > 2 ? size * 0.3 : size * 0.36}
            fontWeight="700"
            fill={colors.onSurface}
            textAnchor="middle"
            fontFamily={arabic ? fonts.arabic.bold : fonts.latin.bold}
          >
            {label}
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

/** Decorative surah title frame used in the reader and Mushaf. */
export function SurahBanner({
  nameAr,
  subtitle,
  style,
  height = 64,
  bismillah,
}: {
  nameAr: string;
  subtitle?: string;
  style?: StyleProp<ViewStyle>;
  /** Banner height (Mushaf lines pass their line height). */
  height?: number;
  /** Small Bismillah inside the banner, for layouts that print it within the surah header. */
  bismillah?: React.ReactNode;
}) {
  const { colors } = useTheme();
  const [w, setW] = React.useState(0);
  const h = height;
  const inset = Math.max(2, Math.round(h * 0.09));
  const star = Math.max(6, Math.round(h * 0.2));
  return (
    <View style={[{ height: h, justifyContent: 'center', alignItems: 'center' }, style]} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg width={w} height={h} style={{ position: 'absolute' }}>
          <Rect x={1} y={inset} width={w - 2} height={h - inset * 2} rx={Math.min(14, h / 4)} fill={colors.secondaryContainer} stroke={colors.gold} strokeWidth={1.2} />
          <Rect x={6} y={inset + 5} width={w - 12} height={Math.max(4, h - inset * 2 - 10)} rx={Math.min(10, h / 5)} fill="none" stroke={colors.gold} strokeOpacity={0.6} strokeWidth={0.8} />
          <Path d={starPath(star * 2.1, h / 2, star)} fill={colors.gold} opacity={0.85} />
          <Path d={starPath(w - star * 2.1, h / 2, star)} fill={colors.gold} opacity={0.85} />
        </Svg>
      ) : null}
      <Text script="arabic" weight="bold" size={Math.min(22, Math.round(h * (bismillah ? 0.3 : 0.36)))} color="onSecondaryContainer" align="center" style={{ lineHeight: Math.round(h * (bismillah ? 0.42 : 0.6)) }}>
        {`سُورَةُ ${nameAr}`}
      </Text>
      {bismillah ?? null}
      {subtitle ? (
        <Text variant="caption" color="onSecondaryContainer" align="center" style={{ marginTop: -4 }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

export const BISMILLAH = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';

export async function shareText(message: string) {
  try {
    await Share.share({ message });
  } catch {
    // user dismissed
  }
}

type TFn = ReturnType<typeof useT>['t'];

/** Words for a Mushaf division sign, for badges and screen readers. */
export function markerLabel(m: Marker, t: TFn): string {
  switch (m.kind) {
    case 'juz':
      return t('quran.marker.juz', { n: m.juz });
    case 'juzQuarter':
      return t(m.part === 1 ? 'quran.juzPart.rub' : m.part === 2 ? 'quran.juzPart.nisf' : 'quran.juzPart.thuluth', { n: m.juz });
    case 'quarter':
      return t(m.quarter === 1 ? 'quran.marker.quarter' : 'quran.marker.threeQuarters', { n: m.hizb });
    case 'manzil':
      return t('quran.marker.manzil', { n: m.manzil });
    case 'ruku':
      return t('quran.marker.ruku', { no: m.no, count: m.len });
    case 'sajda':
      return t('quran.sajda');
  }
}

export function ayahShareText(arabic: string, translation: string | null, surahName: string, surah: number, ayah: number) {
  return `${arabic}\n\n${translation ? translation + '\n\n' : ''}— ${surahName} ${surah}:${ayah}\n\nShared via Rafeeq — Muslim Daily Companion`;
}
