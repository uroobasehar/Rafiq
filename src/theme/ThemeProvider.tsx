import React, { createContext, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { useSettings, type Language } from '@/stores/settingsStore';
import { getPalette, type SchemeId } from './schemes';
import { fonts, type Palette, type Weight } from './tokens';

export interface Theme {
  colors: Palette;
  dark: boolean;
  scheme: SchemeId;
  lang: Language;
  isRTL: boolean;
  scale: number;
  /** UI font family for the current language and weight. */
  font: (weight?: Weight) => string;
  /** Line-height multiplier for the current UI script (Nastaliq needs much more room). */
  lineFactor: number;
  scriptFor: (lang: Language) => keyof typeof fonts;
}

const ThemeContext = createContext<Theme | null>(null);

export function buildTheme(isDark: boolean, lang: Language, scale: number, scheme: SchemeId = 'emerald'): Theme {
  const script = lang === 'ar' ? 'arabic' : lang === 'ur' ? 'urdu' : 'latin';
  return {
    colors: getPalette(scheme, isDark),
    dark: isDark,
    scheme,
    lang,
    isRTL: lang === 'ar' || lang === 'ur',
    scale,
    font: (weight = 'regular') => fonts[script][weight],
    lineFactor: script === 'urdu' ? 1.85 : script === 'arabic' ? 1.55 : 1.35,
    scriptFor: (l) => (l === 'ar' ? 'arabic' : l === 'ur' ? 'urdu' : 'latin'),
  };
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const pref = useSettings((s) => s.theme);
  const lang = useSettings((s) => s.language);
  const scale = useSettings((s) => s.uiScale);
  const scheme = useSettings((s) => s.colorScheme);
  const isDark = pref === 'system' ? system === 'dark' : pref === 'dark';
  const theme = useMemo(() => buildTheme(isDark, lang, scale, scheme), [isDark, lang, scale, scheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside ThemeProvider');
  return t;
}
