/**
 * The EN | UR switch on ayah, hadith and dua cards. Every card starts with the default language (Settings →
 * Translations on cards, or the switch at the top of the Hadith page); flipping a card's own switch changes only
 * that card, and only until the default changes.
 */
import { useState } from 'react';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';

export type CardLang = 'en' | 'ur';

/** The language cards start with: 'scripture' for ayahs and hadith, 'dua' for adhkar and duas. */
export function useDefaultCardLang(kind: 'scripture' | 'dua' = 'scripture'): CardLang {
  const pref = useSettings((s) => (kind === 'dua' ? s.duaTranslation : s.homeTranslation));
  const { lang } = useT();
  return pref === 'auto' ? (lang === 'ur' ? 'ur' : 'en') : pref;
}

/** One card's own language and its switch. */
export function useCardLang(kind: 'scripture' | 'dua' = 'scripture'): [CardLang, (v: CardLang) => void] {
  const fallback = useDefaultCardLang(kind);
  const [own, setOwn] = useState<{ base: CardLang; value: CardLang } | null>(null);
  const value = own && own.base === fallback ? own.value : fallback;
  return [value, (v: CardLang) => setOwn({ base: fallback, value: v })];
}
