import chapters from 'quran-json/dist/chapters/index.json';
import quran from 'quran-json/dist/quran.json';
import { RECITERS, ayahAudioUrls, ayahFileName } from '@/config/reciters';
import { DAILY_AYAHS, REMINDERS, ayahOfTheDay, dailyIndex, reminderOfTheDay } from '@/core/dailyContent';
import { ADHKAR, ADHKAR_CATEGORIES, DUAS, DUA_CATEGORIES, HADITH, type Dhikr } from '@/data/content';
import en from '@/i18n/en';

const verseCount = (s: number) => (chapters as { id: number; total_verses: number }[])[s - 1].total_verses;
const verseText = (s: number, a: number) => (quran as { verses: { id: number; text: string }[] }[])[s - 1].verses[a - 1].text;

function checkQuranic(item: Dhikr) {
  for (const seg of item.quran ?? []) {
    expect(seg.s).toBeGreaterThanOrEqual(1);
    expect(seg.s).toBeLessThanOrEqual(114);
    expect(seg.a).toBeGreaterThanOrEqual(1);
    expect(seg.a).toBeLessThanOrEqual(verseCount(seg.s));
    // Qur'anic text must be the verified Mushaf text, verbatim (a partial segment is an exact excerpt).
    if (seg.partial) expect(verseText(seg.s, seg.a)).toContain(seg.text);
    else expect(seg.text).toBe(verseText(seg.s, seg.a));
  }
}

describe('adhkar', () => {
  it('has every category populated', () => {
    for (const c of ADHKAR_CATEGORIES) expect(ADHKAR[c].length).toBeGreaterThan(3);
  });

  it('gives each dhikr Arabic text, translations, a count and a source', () => {
    for (const c of ADHKAR_CATEGORIES) {
      for (const d of ADHKAR[c]) {
        expect(d.ar?.length || d.quran?.length).toBeTruthy();
        expect(d.en.length).toBeGreaterThan(5);
        expect(d.ur.length).toBeGreaterThan(5);
        expect(d.tr.length).toBeGreaterThan(3);
        expect(d.count).toBeGreaterThanOrEqual(1);
        expect(d.ref.length).toBeGreaterThan(3);
        expect(['sahih', 'hasan', 'quran']).toContain(d.grade);
        checkQuranic(d);
      }
    }
  });

  it('includes the core morning adhkar', () => {
    const ids = ADHKAR.morning.map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(['ayat-kursi']));
  });

  it('uses unique ids within a category', () => {
    for (const c of ADHKAR_CATEGORIES) {
      const ids = ADHKAR[c].map((d) => d.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('duas', () => {
  it('belong to known categories with names in all three languages', () => {
    const cats = new Set(DUA_CATEGORIES.map((c) => c.id));
    for (const c of DUA_CATEGORIES) expect(c.en && c.ar && c.ur).toBeTruthy();
    for (const d of DUAS) {
      expect(cats.has(d.cat)).toBe(true);
      expect(d.ref.length).toBeGreaterThan(3);
      checkQuranic(d);
    }
    expect(new Set(DUAS.map((d) => d.id)).size).toBe(DUAS.length);
    expect(DUAS.length).toBeGreaterThanOrEqual(70);
  });
});

describe('hadith', () => {
  it('is fully sourced, graded and translated', () => {
    expect(HADITH.length).toBeGreaterThanOrEqual(50);
    const topics = en.hadith.topics as Record<string, string>;
    for (const h of HADITH) {
      expect(h.ar.length).toBeGreaterThan(10);
      expect(h.en.length).toBeGreaterThan(10);
      expect(h.ur.length).toBeGreaterThan(10);
      expect(h.narrator.en && h.narrator.ur).toBeTruthy();
      expect(h.ref).toMatch(/Bukhari|Muslim|Tirmidhi|Abi Dawud|Ibn Majah|Nasa/);
      expect(['sahih', 'hasan']).toContain(h.grade);
      expect(topics[h.topic]).toBeTruthy();
    }
    expect(new Set(HADITH.map((h) => h.id)).size).toBe(HADITH.length);
  });
});

describe('daily content', () => {
  it('only references real verses, without duplicates', () => {
    for (const [s, a] of DAILY_AYAHS) {
      expect(a).toBeLessThanOrEqual(verseCount(s));
    }
    expect(new Set(DAILY_AYAHS.map(([s, a]) => `${s}:${a}`)).size).toBe(DAILY_AYAHS.length);
  });

  it('rotates deterministically by date', () => {
    expect(ayahOfTheDay('2026-12-22')).toEqual(ayahOfTheDay('2026-12-22'));
    expect(ayahOfTheDay('2026-12-22')).not.toEqual(ayahOfTheDay('2026-12-23'));
    for (const key of ['1999-01-01', '2026-12-22', '2090-07-04']) {
      const i = dailyIndex(key, HADITH.length);
      expect(i).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(HADITH.length);
    }
  });

  it('has reminders in all languages', () => {
    for (const r of REMINDERS) expect(r.en && r.ar && r.ur).toBeTruthy();
    expect(reminderOfTheDay('2026-12-25', 5)).toBeTruthy();
  });
});

describe('reciters', () => {
  it('builds per-verse URLs with fallbacks', () => {
    expect(new Set(RECITERS.map((r) => r.id)).size).toBe(RECITERS.length);
    const urls = ayahAudioUrls(RECITERS[0], 2, 255, 262);
    expect(urls[0]).toBe('https://everyayah.com/data/Alafasy_128kbps/002255.mp3');
    expect(urls.length).toBeGreaterThan(1);
    expect(urls.every((u) => u.startsWith('https://'))).toBe(true);
    expect(ayahFileName(1, 7)).toBe('001007.mp3');
  });
});
