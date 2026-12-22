/**
 * Material Design 3 inspired tokens with an emerald (primary) and gold (secondary) palette.
 * Contrast pairs were chosen to meet WCAG AA for body text on their surfaces.
 */
export interface Palette {
  primary: string;
  onPrimary: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  secondary: string;
  onSecondary: string;
  secondaryContainer: string;
  onSecondaryContainer: string;
  tertiary: string;
  tertiaryContainer: string;
  onTertiaryContainer: string;
  background: string;
  onBackground: string;
  surface: string;
  surfaceDim: string;
  surfaceContainerLow: string;
  surfaceContainer: string;
  surfaceContainerHigh: string;
  surfaceContainerHighest: string;
  onSurface: string;
  onSurfaceVariant: string;
  outline: string;
  outlineVariant: string;
  error: string;
  onError: string;
  errorContainer: string;
  success: string;
  successContainer: string;
  warning: string;
  warningContainer: string;
  gold: string;
  goldSoft: string;
  heroStart: string;
  heroMid: string;
  heroEnd: string;
  onHero: string;
  onHeroMuted: string;
  scrim: string;
  shadow: string;
  ayahHighlight: string;
}

export const light: Palette = {
  primary: '#0B6E58',
  onPrimary: '#FFFFFF',
  primaryContainer: '#CBEFE1',
  onPrimaryContainer: '#00201A',
  secondary: '#8F6410',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#FCE7B8',
  onSecondaryContainer: '#2C1D00',
  tertiary: '#2D6684',
  tertiaryContainer: '#C9E6F7',
  onTertiaryContainer: '#001E2D',
  background: '#F7F4EC',
  onBackground: '#1B1C18',
  surface: '#FFFFFF',
  surfaceDim: '#E5E1D7',
  surfaceContainerLow: '#FBF9F3',
  surfaceContainer: '#F2EEE4',
  surfaceContainerHigh: '#ECE8DD',
  surfaceContainerHighest: '#E6E2D6',
  onSurface: '#1B1C18',
  onSurfaceVariant: '#55594F',
  outline: '#8A8C82',
  outlineVariant: '#D9D5C9',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  success: '#17824F',
  successContainer: '#D2F3E0',
  warning: '#A85F00',
  warningContainer: '#FFE7C2',
  gold: '#C9963B',
  goldSoft: '#F3D27A',
  heroStart: '#0E7A62',
  heroMid: '#0A5C4A',
  heroEnd: '#063A2F',
  onHero: '#FFFFFF',
  onHeroMuted: 'rgba(255,255,255,0.78)',
  scrim: 'rgba(5, 20, 16, 0.45)',
  shadow: '#0B2A22',
  ayahHighlight: 'rgba(201, 150, 59, 0.18)',
};

export const dark: Palette = {
  primary: '#72D7B6',
  onPrimary: '#00382B',
  primaryContainer: '#0B5444',
  onPrimaryContainer: '#A6F3D6',
  secondary: '#F0C46A',
  onSecondary: '#422C00',
  secondaryContainer: '#5E4300',
  onSecondaryContainer: '#FFDFA0',
  tertiary: '#95CDEE',
  tertiaryContainer: '#0F4C68',
  onTertiaryContainer: '#C9E6F7',
  background: '#0B1311',
  onBackground: '#E2E7E3',
  surface: '#111A17',
  surfaceDim: '#0B1311',
  surfaceContainerLow: '#131D1A',
  surfaceContainer: '#17221E',
  surfaceContainerHigh: '#1D2A25',
  surfaceContainerHighest: '#24332D',
  onSurface: '#E2E7E3',
  onSurfaceVariant: '#A8B5AE',
  outline: '#7A8781',
  outlineVariant: '#2E3B36',
  error: '#F2B8B5',
  onError: '#601410',
  errorContainer: '#8C1D18',
  success: '#7BDCA6',
  successContainer: '#0F4A2E',
  warning: '#FFC46B',
  warningContainer: '#5A3500',
  gold: '#E7BA5C',
  goldSoft: '#F3D27A',
  heroStart: '#0C5A48',
  heroMid: '#08463A',
  heroEnd: '#042A22',
  onHero: '#FFFFFF',
  onHeroMuted: 'rgba(255,255,255,0.74)',
  scrim: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
  ayahHighlight: 'rgba(240, 196, 106, 0.16)',
};

export const GOAL_TINTS: Record<string, { light: string; dark: string }> = {
  emerald: { light: '#0B6E58', dark: '#72D7B6' },
  gold: { light: '#B07A1C', dark: '#F0C46A' },
  teal: { light: '#127C86', dark: '#7ED8E0' },
  rose: { light: '#B4415E', dark: '#F5A3B7' },
  indigo: { light: '#4B5BB5', dark: '#AFB9F5' },
  amber: { light: '#B26A00', dark: '#FFC46B' },
  sky: { light: '#2D6684', dark: '#95CDEE' },
  violet: { light: '#7A4FB0', dark: '#CDB2F5' },
};

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 } as const;
export const radius = { xs: 8, sm: 12, md: 16, lg: 22, xl: 28, pill: 999 } as const;

export const fonts = {
  latin: {
    regular: 'Jakarta-Regular',
    medium: 'Jakarta-Medium',
    semibold: 'Jakarta-SemiBold',
    bold: 'Jakarta-Bold',
    heavy: 'Jakarta-ExtraBold',
  },
  arabic: { regular: 'Naskh-Regular', medium: 'Naskh-Medium', semibold: 'Naskh-SemiBold', bold: 'Naskh-Bold', heavy: 'Naskh-Bold' },
  urdu: { regular: 'Nastaliq-Regular', medium: 'Nastaliq-Medium', semibold: 'Nastaliq-SemiBold', bold: 'Nastaliq-Bold', heavy: 'Nastaliq-Bold' },
  quran: { hafs: 'Hafs', amiri: 'AmiriQuran' },
} as const;

export type Weight = keyof typeof fonts.latin;
