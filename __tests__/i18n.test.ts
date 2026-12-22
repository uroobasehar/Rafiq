import ar from '@/i18n/ar';
import en from '@/i18n/en';
import ur from '@/i18n/ur';

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = '', out: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') out[key] = v;
    else flatten(v, key, out);
  }
  return out;
}

const vars = (s: string) => new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]));
const pluralBase = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '');

const EN = flatten(en as unknown as Tree);

describe.each([
  ['ar', flatten(ar as unknown as Tree)],
  ['ur', flatten(ur as unknown as Tree)],
])('%s translations', (_lang, dict) => {
  it('cover exactly the English keys', () => {
    expect(Object.keys(dict).sort()).toEqual(Object.keys(EN).sort());
  });

  it('are never empty', () => {
    for (const [k, v] of Object.entries(dict)) expect([k, v.trim().length > 0]).toEqual([k, true]);
  });

  it('only use placeholders that the English string provides', () => {
    for (const [k, v] of Object.entries(dict)) {
      // Plural forms may legitimately drop {{count}} ("tomorrow", "one verse"), so compare against the whole family.
      const family = Object.keys(EN).filter((e) => pluralBase(e) === pluralBase(k));
      const allowed = new Set(family.flatMap((e) => [...vars(EN[e])]));
      if (family.length > 1) allowed.add('count');
      for (const name of vars(v)) expect([k, name, allowed.has(name)]).toEqual([k, name, true]);
    }
  });

  it('keep every non-plural placeholder', () => {
    for (const [k, v] of Object.entries(EN)) {
      if (pluralBase(k) !== k) continue;
      for (const name of vars(v)) expect([k, name, vars(dict[k]).has(name)]).toEqual([k, name, true]);
    }
  });
});
