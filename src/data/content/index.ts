import adhkarJson from './adhkar.json';
import duasJson from './duas.json';
import hadithJson from './hadith.json';

export interface Bilingual {
  en: string;
  ur: string;
}

export interface QuranSegment {
  s: number;
  a: number;
  text: string;
  partial?: boolean;
}

export interface Dhikr {
  id: string;
  ar: string;
  tr: string;
  en: string;
  ur: string;
  count: number;
  ref: string;
  grade?: string;
  virtue?: Bilingual;
  title?: Bilingual;
  quran?: QuranSegment[];
  bismillahEach?: boolean;
  tasbeehPreset?: string;
  quranOpen?: { surah: number };
}

export interface Dua extends Dhikr {
  cat: string;
}

export interface DuaCategory {
  id: string;
  icon: string;
  en: string;
  ar: string;
  ur: string;
}

export interface Hadith {
  id: string;
  ar: string;
  narrator: Bilingual;
  en: string;
  ur: string;
  ref: string;
  grade: string;
  topic: string;
}

export type AdhkarCategory = 'morning' | 'evening' | 'afterPrayer' | 'sleep' | 'waking';
export const ADHKAR_CATEGORIES: AdhkarCategory[] = ['morning', 'evening', 'afterPrayer', 'sleep', 'waking'];

export const ADHKAR = adhkarJson as unknown as Record<AdhkarCategory, Dhikr[]>;
export const DUA_CATEGORIES = (duasJson as unknown as { categories: DuaCategory[] }).categories;
export const DUAS = (duasJson as unknown as { duas: Dua[] }).duas;
export const HADITH = hadithJson as unknown as Hadith[];
