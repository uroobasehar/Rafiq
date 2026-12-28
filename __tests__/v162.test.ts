/** Rafeeq 1.6.2: the surah title band's sizes and the lock-screen Ayah card. */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { DAILY_AYAHS } from '@/core/dailyContent';
import { lockLayout, pickLockAyah, resolveLockLang, type LockAyah } from '@/core/lockCard';
import { titleCardLayout } from '@/core/titleCard';

describe('surah title band', () => {
  it('keeps the Bismillah readable on narrow phones, and fits everything in the band', () => {
    for (const w of [296, 328, 361, 380, 400]) {
      const inner = 50; // reader: band 58
      const l = titleCardLayout(w, inner, true, 26);
      // name box + count box + cartouche (Bismillah at 7.1 em + padding) within the row
      expect(l.nameBoxW(l.t1, l.t2) + l.countBoxW(l.t2) + 7.1 * l.bismSize + 14).toBeLessThanOrEqual(l.rowW + 1);
      expect(l.t1).toBeGreaterThanOrEqual(11);
      expect(l.t2).toBeGreaterThanOrEqual(9);
      if (w >= 328) expect(l.bismSize).toBeGreaterThanOrEqual(22);
    }
  });

  it('never makes the Bismillah larger than asked', () => {
    expect(titleCardLayout(600, 50, true, 20).bismSize).toBe(20);
  });

  it('fits the name in the centre for al-Fatihah, al-Baqarah and at-Tawbah', () => {
    for (const w of [296, 328, 380]) {
      const l = titleCardLayout(w, 50, false);
      expect(2 * l.countBoxW(l.t2Max + 1) + 7.6 * l.nameSize + 14).toBeLessThanOrEqual(l.rowW + 1);
      expect(l.nameSize).toBeGreaterThanOrEqual(11);
    }
  });
});

describe('lock-screen Ayah card', () => {
  const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
  const q = db.prepare('SELECT surah, ayah, text, en, ur FROM ayahs WHERE surah = ? AND ayah = ?');
  const pool: LockAyah[] = DAILY_AYAHS.map(([s, a]) => {
    const r = q.get(s, a) as { surah: number; ayah: number; text: string; en: string; ur: string };
    return { s: r.surah, a: r.ayah, ar: r.text, en: r.en, ur: r.ur, n: '', na: '' };
  });

  it('always shows a verse that fits the card whole, in either translation', () => {
    for (const lang of ['en', 'ur'] as const) {
      for (const [w, h] of [
        [340, 170],
        [320, 150],
        [380, 200],
      ]) {
        const seen = new Set<string>();
        for (let hour = 0; hour < 48; hour++) {
          const p = pickLockAyah(pool, lang, w, h, 493000 + hour);
          expect(p).not.toBeNull();
          const tr = lang === 'ur' ? p!.item.ur : p!.item.en;
          expect(lockLayout({ ar: p!.item.ar, tr }, lang, w, h)).not.toBeNull();
          expect(p!.layout.arSize).toBeGreaterThanOrEqual(17);
          seen.add(`${p!.item.s}:${p!.item.a}`);
        }
        // a different verse through the day (fewer on a small card with the longer Urdu translations)
        expect(seen.size).toBeGreaterThanOrEqual(w >= 340 ? 20 : 6);
      }
    }
  });

  it('leaves Ayat al-Kursi to bigger cards', () => {
    const kursi = pool.find((x) => x.s === 2 && x.a === 255)!;
    expect(lockLayout({ ar: kursi.ar, tr: kursi.en }, 'en', 340, 170)).toBeNull();
  });

  it('uses its own translation, else the cards default, else the app language', () => {
    expect(resolveLockLang('ur', 'en', 'en')).toBe('ur');
    expect(resolveLockLang('auto', 'en', 'ur')).toBe('en');
    expect(resolveLockLang('auto', 'auto', 'ur')).toBe('ur');
    expect(resolveLockLang(undefined, undefined, 'ar')).toBe('en');
  });
});

