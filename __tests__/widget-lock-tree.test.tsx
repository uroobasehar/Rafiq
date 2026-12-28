/** The lock-screen Ayah card builds a valid widget tree (what Android draws) in both translations. */
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { DAILY_AYAHS } from '@/core/dailyContent';
import type { LockAyah } from '@/core/lockCard';
import { LockAyahWidget } from '@/widgets/RafiqWidgets';
import type { WidgetModel } from '@/widgets/widgetData';
const { buildWidgetTree } = require('react-native-android-widget/lib/commonjs/api/build-widget-tree');

jest.mock('expo-sqlite/kv-store', () => ({ __esModule: true, default: { getItemSync: () => null, setItemSync: () => undefined } }));

describe('lock-screen Ayah card widget', () => {
  const db = new DatabaseSync(path.join(__dirname, '..', 'assets', 'db', 'quran.db'), { readOnly: true });
  const q = db.prepare('SELECT surah, ayah, text, en, ur FROM ayahs WHERE surah = ? AND ayah = ?');
  const pool: LockAyah[] = DAILY_AYAHS.map(([s, a]) => {
    const r = q.get(s, a) as { surah: number; ayah: number; text: string; en: string; ur: string };
    return { s: r.surah, a: r.ayah, ar: r.text, en: r.en, ur: r.ur, n: 'Al-Baqarah', na: 'البقرة' };
  });
  const model = (lockLang: 'en' | 'ur', lang: 'en' | 'ur'): WidgetModel =>
    ({ lang, lockLang, hour: 493000, labels: { setupCard: 'Open Rafeeq' }, snapshot: { date: '2026-12-28', lock: pool, labels: {} } }) as unknown as WidgetModel;

  it.each([
    ['en', 'en'],
    ['ur', 'ur'],
    ['ur', 'en'],
  ] as const)('draws the verse and its %s translation (app in %s)', (lockLang, lang) => {
    const tree = JSON.stringify(buildWidgetTree(<LockAyahWidget m={model(lockLang, lang)} width={340} height={170} />));
    expect(tree).toContain('UthmanicHafs');
    expect(tree).toContain(lockLang === 'ur' ? 'NotoNastaliqUrdu_400Regular' : 'PlusJakartaSans');
    expect(tree).toContain('rafeeq://quran/');
  });

  it('asks to open the app once when it has no verses yet', () => {
    const m = { ...model('en', 'en'), snapshot: null } as unknown as WidgetModel;
    expect(JSON.stringify(buildWidgetTree(<LockAyahWidget m={m} />))).toContain('rafeeq://widgets');
  });
});
