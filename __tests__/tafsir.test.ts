/** Tafheem-ul-Quran download, parsing and offline cache (network mocked, real SQLite). */
import { clearTafsir, getCachedSurahTafsir, htmlToParagraphs, loadSurahIntro, loadSurahTafsir, parseTranslation, tafsirStorage } from '@/services/tafsir';

jest.mock('expo-sqlite', () => require('./helpers/expoSqliteNode'));

describe('parsing', () => {
  it('turns footnote markers into superscript numbers and keeps their ids', () => {
    const html = 'Alif. Lam. Mim.<sup foot_note="77310">1</sup> This is the Book of Allah, there is no doubt in it;<sup foot_note=77311>2</sup> it is a guidance for the pious &amp; God-fearing';
    const r = parseTranslation(html);
    expect(r.text).toBe('Alif. Lam. Mim.¹ This is the Book of Allah, there is no doubt in it;² it is a guidance for the pious & God-fearing');
    expect(r.notes).toEqual([
      { id: 77310, n: 1 },
      { id: 77311, n: 2 },
    ]);
  });

  it('numbers notes per verse even when the source numbers them otherwise', () => {
    expect(parseTranslation('a<sup foot_note="9">12</sup> b<sup foot_note="10">13</sup>').text).toBe('a¹ b²');
  });

  it('converts introduction HTML into paragraphs', () => {
    const html = '<h2>Name</h2><p>The Surah takes its name from&nbsp;verse 67.</p><p>Period of Revelation<br>Madinah</p>';
    expect(htmlToParagraphs(html)).toBe('Name\n\nThe Surah takes its name from verse 67.\n\nPeriod of Revelation\nMadinah');
    expect(htmlToParagraphs('&#1575;&#x644;')).toBe('ال');
  });
});

describe('download and offline cache', () => {
  const fetchMock = jest.fn();
  beforeAll(() => {
    global.fetch = fetchMock as unknown as typeof fetch;
  });
  afterEach(() => fetchMock.mockReset());

  const json = (body: unknown) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) });

  it('pages through the verses, fetches each note, then works offline', async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/verses/by_chapter/108')) {
        const page = Number(/[?&]page=(\d+)/.exec(url)![1]);
        return json(
          page === 1
            ? { verses: [{ verse_number: 1, translations: [{ text: '(O Prophet), We have granted you al-Kawthar.<sup foot_note="501">1</sup>' }] }, { verse_number: 2, translations: [{ text: 'So pray to your Lord and sacrifice.<sup foot_note="502">2</sup>' }] }], pagination: { next_page: 2 } }
            : { verses: [{ verse_number: 3, translations: [{ text: 'Surely it is your enemy who is the root-cut.' }] }], pagination: { next_page: null } },
        );
      }
      const id = /foot_notes\/(\d+)/.exec(url)?.[1];
      if (id) return json({ foot_note: { id: Number(id), text: `<p>Note ${id}</p>` } });
      return Promise.reject(new Error('unexpected ' + url));
    });
    const progress: [number, number][] = [];
    const res = await loadSurahTafsir('en', 108, 3, (d, t) => progress.push([d, t]));
    expect(res.map((a) => a.ayah)).toEqual([1, 2, 3]);
    expect(res[0]).toEqual({ ayah: 1, translation: '(O Prophet), We have granted you al-Kawthar.¹', notes: [{ n: 1, text: 'Note 501' }] });
    expect(res[2].notes).toEqual([]);
    expect(progress[progress.length - 1]).toEqual([2, 2]);
    expect(fetchMock.mock.calls[0][0]).toContain('translations=95');
    expect(fetchMock).toHaveBeenCalledTimes(4);

    fetchMock.mockReset();
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    expect(await loadSurahTafsir('en', 108, 3)).toEqual(res);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await tafsirStorage()).toEqual({ surahs: 1, ur: 0, en: 1 });
  });

  it('reports being offline when nothing is cached', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(loadSurahTafsir('ur', 1, 7)).rejects.toMatchObject({ code: 'offline' });
  }, 15000);

  it('caches the surah introduction', async () => {
    fetchMock.mockImplementation(() => json({ chapter_info: { text: '<h2>نام</h2><p>پہلی آیت</p>' } }));
    expect(await loadSurahIntro('ur', 108)).toBe('نام\n\nپہلی آیت');
    expect(fetchMock.mock.calls[0][0]).toContain('/chapters/108/info?language=ur');
    fetchMock.mockReset();
    expect(await loadSurahIntro('ur', 108)).toBe('نام\n\nپہلی آیت');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('clears the saved tafsir', async () => {
    await clearTafsir();
    expect(await getCachedSurahTafsir('en', 108)).toEqual([]);
  });
});
