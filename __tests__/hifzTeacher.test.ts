/** Rafeeq 1.0.0: the hifz result's tajweed checklist groups a passage's colours by rule. */
import { decodeRuns, legendRefs } from '@/core/tajweed';

describe('tajweed checklist', () => {
  it('groups verses by colour in colour order', () => {
    const runs = new Map([
      [10, decodeRuns('0.2.3;5.1.1')],
      [11, decodeRuns('2.2.3')],
      [12, decodeRuns('')],
    ]);
    const refs = legendRefs(runs);
    expect([...refs.keys()]).toEqual([1, 3]);
    expect(refs.get(3)).toEqual([10, 11]);
    expect(refs.get(1)).toEqual([10]);
  });

  it('returns nothing for a passage without colours', () => {
    expect(legendRefs(new Map([[1, decodeRuns(null)]])).size).toBe(0);
  });
});
