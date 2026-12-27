import { dark as emeraldDark, light as emeraldLight, type Palette } from './tokens';

/**
 * Colour schemes. Each has a light and a dark palette built on the Material 3 roles in tokens.ts.
 * Every scheme keeps the gold accent family (except Desert, whose primary already is gold) so the
 * Islamic visual identity stays consistent. Text/surface pairs were chosen for WCAG AA contrast.
 */
export const SCHEME_IDS = ['royal', 'emerald', 'turquoise', 'sapphire', 'amethyst', 'rose', 'desert', 'midnight'] as const;
export type SchemeId = (typeof SCHEME_IDS)[number];

type Overrides = Partial<Palette>;

interface SchemeDef {
  light: Overrides;
  dark: Overrides;
  /** Two colours for the picker swatch: [primary, hero]. */
  swatch: [string, string];
}

const DEFS: Record<SchemeId, SchemeDef> = {
  // The default since 1.5: deep royal purple with the gold accents, on warm ivory paper.
  royal: {
    swatch: ['#5E3A91', '#24123F'],
    light: {
      primary: '#5E3A91', onPrimary: '#FFFFFF', primaryContainer: '#EEE3FA', onPrimaryContainer: '#22074A',
      secondary: '#8A6100', secondaryContainer: '#FBE8B8', onSecondaryContainer: '#2B1C00',
      tertiary: '#2B6C78', tertiaryContainer: '#CDEBF0', onTertiaryContainer: '#001F25',
      background: '#F8F5F0', surfaceDim: '#E5DFE4', surfaceContainerLow: '#FCFAF8', surfaceContainer: '#F3EEF1',
      surfaceContainerHigh: '#EDE7EC', surfaceContainerHighest: '#E7E0E7', outline: '#857D8C', outlineVariant: '#DCD3DE', onSurfaceVariant: '#544B5E',
      gold: '#C9963B', goldSoft: '#F3D27A',
      heroStart: '#6B45A6', heroMid: '#46287A', heroEnd: '#24123F', shadow: '#1A0D2E',
      scrim: 'rgba(20, 10, 34, 0.45)',
      ayahHighlight: 'rgba(201, 150, 59, 0.2)',
    },
    dark: {
      primary: '#D7BEFF', onPrimary: '#3A1B6B', primaryContainer: '#4F3082', onPrimaryContainer: '#EFE0FF',
      tertiary: '#8FD3DF', tertiaryContainer: '#0E4F5A', onTertiaryContainer: '#CDEBF0',
      background: '#120E18', surface: '#18131F', surfaceDim: '#120E18', surfaceContainerLow: '#1C1724', surfaceContainer: '#211B2A',
      surfaceContainerHigh: '#282133', surfaceContainerHighest: '#30293C', outline: '#8C8298', outlineVariant: '#3A3147', onSurfaceVariant: '#BFB4CC',
      heroStart: '#4C2E82', heroMid: '#35205F', heroEnd: '#1A0F33',
      ayahHighlight: 'rgba(240, 196, 106, 0.16)',
    },
  },

  emerald: { light: {}, dark: {}, swatch: ['#0B6E58', '#063A2F'] },

  turquoise: {
    swatch: ['#00696E', '#00373A'],
    light: {
      primary: '#00696E', primaryContainer: '#B4EEF0', onPrimaryContainer: '#002022',
      tertiary: '#4A5F8F', tertiaryContainer: '#DAE2FF', onTertiaryContainer: '#031945',
      background: '#F3F7F6', surfaceDim: '#DCE3E2', surfaceContainerLow: '#F8FBFA', surfaceContainer: '#ECF2F1',
      surfaceContainerHigh: '#E5ECEB', surfaceContainerHighest: '#DFE6E5', outlineVariant: '#C9D3D2', onSurfaceVariant: '#4D5858',
      heroStart: '#00838A', heroMid: '#00626A', heroEnd: '#00373A', shadow: '#00292B',
      ayahHighlight: 'rgba(0, 131, 138, 0.14)',
    },
    dark: {
      primary: '#80D4D9', onPrimary: '#003739', primaryContainer: '#004F53', onPrimaryContainer: '#A0F0F5',
      tertiary: '#B3C6FF', tertiaryContainer: '#324772', onTertiaryContainer: '#DAE2FF',
      background: '#0A1314', surface: '#0F1A1B', surfaceDim: '#0A1314', surfaceContainerLow: '#121D1E', surfaceContainer: '#162223',
      surfaceContainerHigh: '#1C2A2B', surfaceContainerHighest: '#233334', outlineVariant: '#2D3C3D', onSurfaceVariant: '#A8B8B8',
      heroStart: '#00636A', heroMid: '#004A50', heroEnd: '#002A2D',
    },
  },

  sapphire: {
    swatch: ['#2E5AAC', '#0F2552'],
    light: {
      primary: '#2E5AAC', primaryContainer: '#D9E2FF', onPrimaryContainer: '#001946',
      tertiary: '#00696E', tertiaryContainer: '#B4EEF0', onTertiaryContainer: '#002022',
      background: '#F4F5FA', surfaceDim: '#DCDFE8', surfaceContainerLow: '#F9FAFD', surfaceContainer: '#EDEFF6',
      surfaceContainerHigh: '#E7E9F1', surfaceContainerHighest: '#E1E3EC', outlineVariant: '#CBD0DC', onSurfaceVariant: '#4B5263',
      heroStart: '#3466C2', heroMid: '#22488F', heroEnd: '#0F2552', shadow: '#0B1A3A',
      ayahHighlight: 'rgba(201, 150, 59, 0.18)',
    },
    dark: {
      primary: '#AFC6FF', onPrimary: '#0E2D6B', primaryContainer: '#244592', onPrimaryContainer: '#D9E2FF',
      tertiary: '#80D4D9', tertiaryContainer: '#004F53', onTertiaryContainer: '#B4EEF0',
      background: '#0B0F18', surface: '#10151F', surfaceDim: '#0B0F18', surfaceContainerLow: '#131925', surfaceContainer: '#171E2B',
      surfaceContainerHigh: '#1D2534', surfaceContainerHighest: '#252E3F', outlineVariant: '#2D3647', onSurfaceVariant: '#AEB6C8',
      heroStart: '#26498F', heroMid: '#193470', heroEnd: '#0A1A3D',
    },
  },

  amethyst: {
    swatch: ['#6B4FA0', '#2C1B52'],
    light: {
      primary: '#6B4FA0', primaryContainer: '#EADDFF', onPrimaryContainer: '#24005A',
      tertiary: '#9A405E', tertiaryContainer: '#FFD9E2', onTertiaryContainer: '#3E001C',
      background: '#F8F5FB', surfaceDim: '#E2DDE7', surfaceContainerLow: '#FCFAFE', surfaceContainer: '#F1EDF5',
      surfaceContainerHigh: '#EBE7F0', surfaceContainerHighest: '#E5E1EA', outlineVariant: '#D2CBDC', onSurfaceVariant: '#554E61',
      heroStart: '#7556AF', heroMid: '#523A88', heroEnd: '#2C1B52', shadow: '#1D1236',
      ayahHighlight: 'rgba(201, 150, 59, 0.18)',
    },
    dark: {
      primary: '#D3BBFF', onPrimary: '#3B1C6F', primaryContainer: '#533687', onPrimaryContainer: '#EADDFF',
      tertiary: '#FFB0C7', tertiaryContainer: '#7C2946', onTertiaryContainer: '#FFD9E2',
      background: '#110D17', surface: '#16121D', surfaceDim: '#110D17', surfaceContainerLow: '#1A1622', surfaceContainer: '#1F1A28',
      surfaceContainerHigh: '#262030', surfaceContainerHighest: '#2E2839', outlineVariant: '#382F44', onSurfaceVariant: '#BCB2C9',
      heroStart: '#553A8C', heroMid: '#3E2870', heroEnd: '#1F1240',
    },
  },

  rose: {
    swatch: ['#A23B5A', '#4A1427'],
    light: {
      primary: '#A23B5A', primaryContainer: '#FFD9E0', onPrimaryContainer: '#3F0019',
      tertiary: '#2D6684', tertiaryContainer: '#C9E6F7', onTertiaryContainer: '#001E2D',
      background: '#FBF4F5', surfaceDim: '#E8DCDE', surfaceContainerLow: '#FEF9FA', surfaceContainer: '#F6ECEE',
      surfaceContainerHigh: '#F0E6E8', surfaceContainerHighest: '#EAE0E2', outlineVariant: '#DCCACE', onSurfaceVariant: '#5A4C50',
      heroStart: '#AE4864', heroMid: '#842E49', heroEnd: '#4A1427', shadow: '#33101C',
      ayahHighlight: 'rgba(201, 150, 59, 0.2)',
    },
    dark: {
      primary: '#FFB1C3', onPrimary: '#5F1130', primaryContainer: '#80243F', onPrimaryContainer: '#FFD9E0',
      tertiary: '#95CDEE', tertiaryContainer: '#0F4C68', onTertiaryContainer: '#C9E6F7',
      background: '#170C0F', surface: '#1D1114', surfaceDim: '#170C0F', surfaceContainerLow: '#221518', surfaceContainer: '#281A1E',
      surfaceContainerHigh: '#302024', surfaceContainerHighest: '#39282C', outlineVariant: '#45323A', onSurfaceVariant: '#CDB8BD',
      heroStart: '#7E2A44', heroMid: '#621D34', heroEnd: '#36091A',
    },
  },

  desert: {
    swatch: ['#8A5A00', '#432805'],
    light: {
      primary: '#8A5A00', primaryContainer: '#FFDDB0', onPrimaryContainer: '#2C1700',
      secondary: '#00696E', secondaryContainer: '#B4EEF0', onSecondaryContainer: '#002022',
      tertiary: '#6B4FA0', tertiaryContainer: '#EADDFF', onTertiaryContainer: '#24005A',
      background: '#F9F3EA', surfaceDim: '#E6DDD0', surfaceContainerLow: '#FCF8F2', surfaceContainer: '#F4ECE0',
      surfaceContainerHigh: '#EEE5D8', surfaceContainerHighest: '#E8DFD1', outlineVariant: '#DACDBA', onSurfaceVariant: '#5A5041',
      gold: '#B07A1C', goldSoft: '#F6D28A',
      heroStart: '#8F6120', heroMid: '#6E4710', heroEnd: '#432805', shadow: '#2E1C05',
      ayahHighlight: 'rgba(0, 105, 110, 0.14)',
    },
    dark: {
      primary: '#FFB951', onPrimary: '#482A00', primaryContainer: '#6A4300', onPrimaryContainer: '#FFDDB0',
      secondary: '#80D4D9', onSecondary: '#003739', secondaryContainer: '#004F53', onSecondaryContainer: '#B4EEF0',
      tertiary: '#D3BBFF', tertiaryContainer: '#533687', onTertiaryContainer: '#EADDFF',
      background: '#14100A', surface: '#1A150E', surfaceDim: '#14100A', surfaceContainerLow: '#1F1912', surfaceContainer: '#251E16',
      surfaceContainerHigh: '#2D251B', surfaceContainerHighest: '#362D22', outlineVariant: '#433829', onSurfaceVariant: '#CDBFAA',
      heroStart: '#7A5210', heroMid: '#5E3E0A', heroEnd: '#342104',
      ayahHighlight: 'rgba(128, 212, 217, 0.14)',
    },
  },

  midnight: {
    swatch: ['#3D5A80', '#141B2D'],
    light: {
      primary: '#3D5A80', primaryContainer: '#D3E4FF', onPrimaryContainer: '#001C38',
      tertiary: '#0B6E58', tertiaryContainer: '#CBEFE1', onTertiaryContainer: '#00201A',
      background: '#F2F3F6', surfaceDim: '#DADCE1', surfaceContainerLow: '#F8F9FB', surfaceContainer: '#ECEDF1',
      surfaceContainerHigh: '#E6E7EC', surfaceContainerHighest: '#E0E2E7', outlineVariant: '#C8CBD3', onSurfaceVariant: '#4A4F59',
      heroStart: '#34496A', heroMid: '#223250', heroEnd: '#141B2D', shadow: '#0C111D',
      ayahHighlight: 'rgba(201, 150, 59, 0.18)',
    },
    dark: {
      primary: '#A8C8F0', onPrimary: '#0B3051', primaryContainer: '#244467', onPrimaryContainer: '#D3E4FF',
      tertiary: '#72D7B6', tertiaryContainer: '#0B5444', onTertiaryContainer: '#A6F3D6',
      background: '#07090D', surface: '#0D1016', surfaceDim: '#07090D', surfaceContainerLow: '#10141B', surfaceContainer: '#141922',
      surfaceContainerHigh: '#1A202B', surfaceContainerHighest: '#222935', outlineVariant: '#2A313D', onSurfaceVariant: '#ABB3C0',
      heroStart: '#1F3049', heroMid: '#152238', heroEnd: '#0A1120',
    },
  },
};

const cache = new Map<string, Palette>();

export function getPalette(scheme: SchemeId, isDark: boolean): Palette {
  const id = (SCHEME_IDS as readonly string[]).includes(scheme) ? scheme : 'royal';
  const key = `${id}-${isDark ? 'd' : 'l'}`;
  let p = cache.get(key);
  if (!p) {
    const def = DEFS[id];
    p = isDark ? { ...emeraldDark, ...def.dark } : { ...emeraldLight, ...def.light };
    cache.set(key, p);
  }
  return p;
}

export function schemeSwatch(scheme: SchemeId): [string, string] {
  return DEFS[scheme]?.swatch ?? DEFS.royal.swatch;
}
