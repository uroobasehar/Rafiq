/**
 * Buzz a friend: pure rules shared by the app and tested without a phone or Firebase.
 *
 * Two people link with one joint code (valid for a week, two members at most). Either can then send a short routine
 * buzz (tahajjud, fajr, adhkar, quran) which the friend's phone shows as a notification. Only these fixed kinds can be
 * sent: no free text leaves the phone.
 */

export const BUZZ_KINDS = ['tahajjud', 'fajr', 'adhkar', 'quran'] as const;
export type BuzzKind = (typeof BUZZ_KINDS)[number];

export const PAIR_CODE_LENGTH = 6;
/** Without look-alike characters (0/O, 1/I/L) so the code is easy to read out. */
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PAIR_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** A friend can receive at most this many buzzes from one sender in the window (also enforced on the server). */
export const BUZZ_LIMIT = 3;
export const BUZZ_WINDOW_MS = 10 * 60 * 1000;

/** A new joint code. `rand` returns a number in [0, 1) and can be replaced in tests. */
export function newPairCode(rand: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < PAIR_CODE_LENGTH; i++) code += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return code;
}

/** What the person typed: spaces and dashes dropped, letters uppercased. */
export function normalizeCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

export function isValidCode(code: string): boolean {
  if (code.length !== PAIR_CODE_LENGTH) return false;
  for (const ch of code) if (!CODE_ALPHABET.includes(ch)) return false;
  return true;
}

/** Whether `uid` can join a pair with these members: not already in it, and there is room for one more. */
export function canJoin(members: readonly string[], uid: string): 'ok' | 'member' | 'full' {
  if (members.includes(uid)) return 'member';
  if (members.length >= 2) return 'full';
  return 'ok';
}

export function pairExpired(expiresAtMs: number, nowMs: number): boolean {
  return nowMs >= expiresAtMs;
}

/** Whether a buzz goes out, given how many this sender already sent to this friend inside the window. */
export function buzzAllowed(sentInWindow: number): boolean {
  return sentInWindow < BUZZ_LIMIT;
}

const TEXT: Record<BuzzKind, { en: string; ur: string; ar: string }> = {
  tahajjud: { en: 'Time for tahajjud. Wake up and pray two rak\u02BCah.', ur: 'تہجد کا وقت ہے۔ اٹھیں اور دو رکعت پڑھیں۔', ar: 'حان وقت قيام الليل، قم وصلِّ ركعتين.' },
  fajr: { en: 'Fajr is time. Get up for the prayer.', ur: 'فجر کا وقت ہو گیا۔ نماز کے لیے اٹھ جائیں۔', ar: 'حان وقت الفجر، قم للصلاة.' },
  adhkar: { en: 'Your friend is reminding you of your adhkar.', ur: 'آپ کے دوست آپ کو اذکار یاد دلا رہے ہیں۔', ar: 'صديقك يذكّرك بالأذكار.' },
  quran: { en: 'Time for your Quran. Read a few verses today.', ur: 'قرآن کا وقت ہے۔ آج چند آیات ضرور پڑھیں۔', ar: 'حان وقت ورد القرآن، اقرأ بعض الآيات اليوم.' },
};

/** The notification shown on the friend's phone. Lang falls back to English for anything unknown. */
export function buzzText(kind: BuzzKind, lang: string): { title: string; body: string } {
  const l = lang === 'ur' || lang === 'ar' ? lang : 'en';
  return { title: 'Rafeeq', body: TEXT[kind][l] };
}
