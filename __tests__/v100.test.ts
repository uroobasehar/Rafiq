/** Rafeeq 1.0.0: buzz-a-friend rules (pairing codes, the two-person limit, expiry, buzz text). */
import { BUZZ_LIMIT, buzzAllowed, buzzText, canJoin, isValidCode, newPairCode, normalizeCode, pairExpired, PAIR_CODE_LENGTH } from '@/core/buzz';

describe('joint codes', () => {
  it('makes codes of the right length from the readable alphabet', () => {
    const seq = [0, 0.99, 0.5, 0.25, 0.75, 0.1];
    let i = 0;
    const code = newPairCode(() => seq[i++ % seq.length]);
    expect(code).toHaveLength(PAIR_CODE_LENGTH);
    expect(isValidCode(code)).toBe(true);
    expect(/[01ILO]/.test(code)).toBe(false);
  });

  it('accepts a typed code with spaces, dashes or lower case', () => {
    expect(normalizeCode(' k7p-x4m ')).toBe('K7PX4M');
    expect(isValidCode(normalizeCode('k7p x4m'))).toBe(true);
    expect(isValidCode('K7PX4')).toBe(false);
    expect(isValidCode('K7PX4O')).toBe(false);
  });
});

describe('pairing', () => {
  it('lets a new person join only while there is room', () => {
    expect(canJoin(['a'], 'b')).toBe('ok');
    expect(canJoin(['a', 'b'], 'c')).toBe('full');
    expect(canJoin(['a'], 'a')).toBe('member');
  });

  it('stops joining after the code expires', () => {
    expect(pairExpired(1000, 999)).toBe(false);
    expect(pairExpired(1000, 1000)).toBe(true);
  });
});

describe('buzz', () => {
  it('allows up to the limit in the window and no more', () => {
    expect(buzzAllowed(0)).toBe(true);
    expect(buzzAllowed(BUZZ_LIMIT - 1)).toBe(true);
    expect(buzzAllowed(BUZZ_LIMIT)).toBe(false);
  });

  it('shows the text in the friend\'s language, English for others', () => {
    expect(buzzText('tahajjud', 'ur').body).toContain('تہجد');
    expect(buzzText('fajr', 'ar').body).toContain('الفجر');
    expect(buzzText('quran', 'fr').body).toMatch(/Quran/);
    expect(buzzText('adhkar', 'en').title).toBe('Rafeeq');
  });
});
