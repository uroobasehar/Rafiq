import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { AmiriQuran_400Regular } from '@expo-google-fonts/amiri-quran';
import {
  NotoNaskhArabic_400Regular,
  NotoNaskhArabic_500Medium,
  NotoNaskhArabic_600SemiBold,
  NotoNaskhArabic_700Bold,
} from '@expo-google-fonts/noto-naskh-arabic';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_600SemiBold, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

/** Every font family the app uses, keyed by the names referenced in theme/tokens.ts. */
export const FONT_MAP = {
  'Jakarta-Regular': PlusJakartaSans_400Regular,
  'Jakarta-Medium': PlusJakartaSans_500Medium,
  'Jakarta-SemiBold': PlusJakartaSans_600SemiBold,
  'Jakarta-Bold': PlusJakartaSans_700Bold,
  'Jakarta-ExtraBold': PlusJakartaSans_800ExtraBold,
  'Naskh-Regular': NotoNaskhArabic_400Regular,
  'Naskh-Medium': NotoNaskhArabic_500Medium,
  'Naskh-SemiBold': NotoNaskhArabic_600SemiBold,
  'Naskh-Bold': NotoNaskhArabic_700Bold,
  'Nastaliq-Regular': NotoNastaliqUrdu_400Regular,
  'Nastaliq-Medium': NotoNastaliqUrdu_400Regular,
  'Nastaliq-SemiBold': NotoNastaliqUrdu_600SemiBold,
  'Nastaliq-Bold': NotoNastaliqUrdu_700Bold,
  AmiriQuran: AmiriQuran_400Regular,
  // KFGQPC Uthmanic Script HAFS — free to use and redistribute unmodified (see docs/CREDITS.md).
  Hafs: require('../../assets/fonts/UthmanicHafs.otf'),
  // Preloaded so icons never flash in after first paint.
  ...MaterialCommunityIcons.font,
};

/**
 * The KFGQPC Hafs text encodes "open" tanween with U+0656/U+0657/U+065E, which only the KFGQPC font
 * draws correctly. When the user picks Amiri Quran we map them to the standard Unicode open-tanween
 * marks (U+08F0–U+08F2) so the same verified text renders correctly in that font.
 */
export function adaptQuranText(text: string, font: 'hafs' | 'amiri') {
  if (font === 'hafs') return text;
  return text.replace(/\u0657/g, '\u08F0').replace(/\u065E/g, '\u08F1').replace(/\u0656/g, '\u08F2');
}

/**
 * End-of-verse marker. The KFGQPC Hafs font draws a run of Arabic-Indic digits as the verse ornament
 * by itself (prefixing U+06DD would add a second, empty ornament); other fonts need U+06DD + digits.
 */
export function ayahEndMarker(ayah: number, font: 'hafs' | 'amiri') {
  const digits = String(ayah).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
  return font === 'hafs' ? digits : `\u06DD${digits}`;
}
