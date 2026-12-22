/**
 * The hifz checker against the real Quran text: perfect recitations of whole surahs come out all-correct, and each
 * kind of mistake (skipped, wrong, extra words) is found while repeats, a basmala, spelled-out letters and the
 * recogniser's splitting of words are not counted against the reciter.
 */
import path from 'node:path';
import {
  alignRecitation,
  alignSpellings,
  expectedWords,
  normalizeArabic,
  RecitationTracker,
  scoreSession,
  similarity,
  simpleWords,
  tokenize,
  type ExpectedWord,
  type RecitationVerse,
} from '@/core/recitation';
import { splitWords } from '@/core/mushafLayout';

const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
const all = db.prepare('SELECT id, surah, ayah, text, simple, wid FROM ayahs ORDER BY id').all() as unknown as RecitationVerse[];
afterAll(() => db.close());

const verses = (surah: number, from = 1, to = 999) => all.filter((v) => v.surah === surah && v.ayah >= from && v.ayah <= to);
/** What a speech recogniser would write for a perfect recitation: the standard spelling without vowel marks. */
const asr = (vs: RecitationVerse[]) => vs.map((v) => simpleWords(v.simple, v.surah, v.ayah).join(' ')).join(' ').replace(/[\u064B-\u0652\u0670\u06D6-\u06ED]/g, '');

describe('normalisation', () => {
  it('maps Uthmani spellings to the standard ones', () => {
    expect(normalizeArabic('ٱلصَّلَوٰةَ')).toBe(normalizeArabic('الصلاة'));
    expect(normalizeArabic('إِبۡرَٰهِـۧمَ')).toBe(normalizeArabic('إبراهيم'));
    expect(normalizeArabic('ٱلۡأٓخِرَةِ')).toBe(normalizeArabic('الآخرة'));
    expect(normalizeArabic('هُدٗى')).toBe(normalizeArabic('هدى'));
    expect(similarity(normalizeArabic('يَسۡـَٔلُونَكَ'), normalizeArabic('يسألونك'))).toBeGreaterThan(0.9);
    expect(tokenize('قُلْ هُوَ اللَّهُ، أَحَدٌ')).toEqual(['قل', 'هو', 'الله', 'احد']);
  });
});

describe('Uthmani ↔ standard spelling, word by word', () => {
  it('pairs every word of all 6,236 verses', () => {
    const odd: string[] = [];
    for (const v of all) {
      const u = splitWords(v.text);
      const s = simpleWords(v.simple, v.surah, v.ayah).map(normalizeArabic);
      const pairs = alignSpellings(u, s);
      // Every Simple word is used once, in order.
      if (pairs.length !== u.length || pairs.flat().join(' ') !== s.join(' ')) odd.push(`${v.surah}:${v.ayah}`);
    }
    // Three verses write بَعۡدَ مَا as two words where the Simple text has بَعْدَمَا; each keeps its own spelling.
    expect(odd).toEqual(['2:181', '8:6', '13:37']);
  });
});

function streamAll(expected: ExpectedWord[], text: string, step = 6) {
  const t = new RecitationTracker(expected);
  const tokens = tokenize(text);
  let state = t.update([]);
  for (let k = step; k < tokens.length + step; k += step) state = t.update(tokens.slice(0, k));
  return state;
}

describe('perfect recitations are all correct', () => {
  it.each([1, 18, 36, 56, 67, 78, 112, 113, 114])('surah %i', (surah) => {
    const vs = verses(surah);
    const exp = expectedWords(vs);
    const st = streamAll(exp, asr(vs));
    const wrong = exp.filter((_, k) => st.status[k] !== 'correct').map((w, k) => `${w.surah}:${w.ayah} ${w.text} (${st.status[k]})`);
    expect(wrong).toEqual([]);
    expect(st.counts.extra).toBe(0);
    expect(st.position).toBe(exp.length);
  });

  it('the first 100 verses of al-Baqarah, streamed a few words at a time', () => {
    const vs = verses(2, 1, 100);
    const exp = expectedWords(vs);
    const st = streamAll(exp, asr(vs), 4);
    expect(st.counts).toMatchObject({ wrong: 0, skipped: 0, extra: 0, reached: exp.length });
  });

  it('every verse of the Quran, one at a time', () => {
    const bad: string[] = [];
    for (const v of all) {
      const exp = expectedWords([v]);
      const r = alignRecitation(exp, tokenize(asr([v])));
      if (r.position !== exp.length || r.status.some((s) => s !== 'correct') || r.extras.some((x) => x.kind === 'extra')) bad.push(`${v.surah}:${v.ayah}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('mistakes', () => {
  const mulk = verses(67, 1, 3);
  const exp = expectedWords(mulk);
  const words = tokenize(asr(mulk));

  it('finds a skipped word', () => {
    const said = [...words.slice(0, 5), ...words.slice(6)];
    const r = alignRecitation(exp, said);
    expect(r.status.filter((s) => s === 'skipped')).toHaveLength(1);
    expect(r.status[5]).toBe('skipped');
    expect(r.status.filter((s) => s === 'correct')).toHaveLength(exp.length - 1);
  });

  it('finds a wrong word and reports what was heard', () => {
    const said = words.slice();
    said[7] = 'كتاب';
    const r = alignRecitation(exp, said);
    expect(r.status[7]).toBe('wrong');
    expect(r.heard[7]).toBe('كتاب');
    expect(r.status.filter((s) => s !== 'correct')).toHaveLength(1);
  });

  it('tells قُلْ from قال', () => {
    const r = alignRecitation(expectedWords(verses(112, 1, 1)), tokenize('قال هو الله احد'));
    expect(r.status).toEqual(['wrong', 'correct', 'correct', 'correct']);
  });

  it('finds an extra word, but not words the reciter goes back over', () => {
    const extra = alignRecitation(exp, [...words.slice(0, 4), 'نور', ...words.slice(4)]);
    expect(extra.extras.filter((x) => x.kind === 'extra')).toHaveLength(1);
    expect(extra.status.every((s) => s === 'correct')).toBe(true);
    const repeat = alignRecitation(exp, [...words.slice(0, 6), ...words.slice(3, 6), ...words.slice(6)]);
    expect(repeat.status.every((s) => s === 'correct')).toBe(true);
    expect(repeat.extras.filter((x) => x.kind === 'extra')).toHaveLength(0);
  });

  it('leaves words not reached yet as pending, not skipped', () => {
    const r = alignRecitation(exp, words.slice(0, 10));
    expect(r.position).toBe(10);
    expect(r.status.slice(10).every((s) => s === 'pending')).toBe(true);
    expect(r.status.slice(0, 10).every((s) => s === 'correct')).toBe(true);
  });

  it('ignores a ta’awwudh and basmala before, and words said after the end', () => {
    const r = alignRecitation(exp, tokenize(`أعوذ بالله من الشيطان الرجيم بسم الله الرحمن الرحيم ${asr(mulk)} صدق الله العظيم`));
    expect(r.status.every((s) => s === 'correct')).toBe(true);
    expect(r.extras.filter((x) => x.kind === 'extra')).toHaveLength(0);
  });

  it('accepts a basmala between two surahs', () => {
    const vs = [...verses(113), ...verses(114)];
    const st = streamAll(expectedWords(vs), `${asr(verses(113))} بسم الله الرحمن الرحيم ${asr(verses(114))}`);
    expect(st.counts).toMatchObject({ wrong: 0, skipped: 0, extra: 0 });
  });
});

describe('how recognisers write things', () => {
  it('accepts the opening letters spelled out', () => {
    const r = alignRecitation(expectedWords(verses(2, 1, 2)), tokenize('ألف لام ميم ذلك الكتاب لا ريب فيه هدى للمتقين'));
    expect(r.status.every((s) => s === 'correct')).toBe(true);
    const y = alignRecitation(expectedWords(verses(36, 1, 2)), tokenize('يا سين والقرآن الحكيم'));
    expect(y.status.every((s) => s === 'correct')).toBe(true);
  });

  it('accepts a word split in two or two words joined', () => {
    const vs = verses(2, 21, 21);
    expect(alignRecitation(expectedWords(vs), tokenize(asr(vs))).status.every((s) => s === 'correct')).toBe(true);
    const joined = alignRecitation(expectedWords(vs), tokenize(asr(vs).replace('يا أيها', 'ياأيها')));
    expect(joined.status.every((s) => s === 'correct')).toBe(true);
  });

  it('accepts spelling variants: hamza seats, ta marbuta, alef maqsura', () => {
    const vs = verses(2, 3, 5);
    const loose = asr(vs).replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    expect(alignRecitation(expectedWords(vs), tokenize(loose)).status.every((s) => s === 'correct')).toBe(true);
  });
});

describe('live tracking', () => {
  it('copes with the recogniser revising its last words', () => {
    const vs = verses(67);
    const exp = expectedWords(vs);
    const tokens = tokenize(asr(vs));
    const t = new RecitationTracker(exp);
    for (let k = 5; k < tokens.length; k += 5) {
      t.update([...tokens.slice(0, k - 1), 'خطا']); // interim result with a wrong last word…
    }
    const final = t.update(tokens); // …then the final text
    expect(final.counts).toMatchObject({ wrong: 0, skipped: 0, reached: exp.length });
  });

  it('marks mistakes in the middle of a long recitation', () => {
    const vs = verses(36);
    const exp = expectedWords(vs);
    const tokens = tokenize(asr(vs));
    tokens.splice(200, 2); // skip two words
    tokens[300] = 'مدينة';
    const t = new RecitationTracker(exp);
    let st = t.update([]);
    for (let k = 8; k < tokens.length + 8; k += 8) st = t.update(tokens.slice(0, k));
    expect(st.counts.skipped).toBe(2);
    expect(st.counts.wrong).toBe(1);
    expect(st.counts.correct).toBe(exp.length - 3);
  });
});

describe('scoring', () => {
  it('passes a clean recitation and fails one with too many mistakes', () => {
    expect(scoreSession({ correct: 100, wrong: 0, skipped: 0, extra: 1, hints: 0 }, 100).passed).toBe(true);
    expect(scoreSession({ correct: 96, wrong: 2, skipped: 2, extra: 0, hints: 0 }, 100).passed).toBe(true);
    expect(scoreSession({ correct: 94, wrong: 4, skipped: 2, extra: 0, hints: 0 }, 100).passed).toBe(false);
    expect(scoreSession({ correct: 50, wrong: 0, skipped: 0, extra: 0, hints: 0 }, 100).passed).toBe(false); // not finished
  });
});
