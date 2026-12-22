import { diffDays, type DateKey } from './time';

/** Curated verses for "Ayah of the day" (surah, ayah). Text is read from the bundled Mushaf database. */
export const DAILY_AYAHS: [number, number][] = [
  [2, 152], [2, 153], [2, 156], [2, 186], [2, 201], [2, 216], [2, 222], [2, 255], [2, 261], [2, 286],
  [3, 8], [3, 26], [3, 31], [3, 92], [3, 103], [3, 110], [3, 133], [3, 134], [3, 139], [3, 159],
  [3, 173], [3, 185], [3, 190], [3, 200], [4, 28], [4, 110], [5, 8], [6, 162], [7, 23], [7, 56],
  [7, 199], [7, 205], [8, 46], [9, 51], [10, 57], [10, 62], [11, 6], [11, 88], [11, 114], [11, 115],
  [12, 87], [13, 11], [13, 28], [14, 7], [15, 49], [16, 18], [16, 53], [16, 90], [16, 97], [16, 125],
  [16, 128], [17, 24], [17, 80], [17, 82], [18, 10], [18, 46], [19, 96], [20, 14], [20, 25], [20, 46],
  [20, 114], [20, 132], [21, 87], [21, 107], [23, 1], [23, 118], [24, 35], [25, 63], [25, 74], [28, 24],
  [28, 77], [29, 45], [29, 69], [30, 21], [31, 17], [33, 21], [33, 41], [33, 56], [35, 15], [39, 10],
  [39, 53], [40, 60], [41, 34], [47, 7], [49, 10], [49, 13], [50, 16], [51, 56], [55, 13], [55, 60],
  [57, 4], [58, 11], [59, 18], [64, 11], [65, 2], [65, 3], [67, 2], [93, 3], [93, 5], [94, 5],
  [94, 6], [96, 1], [99, 7], [112, 1], [2, 45], [2, 110], [2, 238], [3, 17], [3, 191], [4, 36],
  [6, 54], [7, 31], [8, 2], [14, 40], [17, 23], [22, 77], [24, 22], [29, 2], [33, 70], [42, 36],
];

const EPOCH: DateKey = '2024-01-01';

export function dailyIndex(today: DateKey, length: number, salt = 0) {
  const n = diffDays(today, EPOCH) + salt;
  return ((n % length) + length) % length;
}

export function ayahOfTheDay(today: DateKey) {
  return DAILY_AYAHS[dailyIndex(today, DAILY_AYAHS.length)];
}

/** Short original reminders shown on the dashboard and as optional notifications. */
export const REMINDERS: { id: string; en: string; ar: string; ur: string; when?: 'friday' | 'monday-thursday' | 'any' }[] = [
  { id: 'kahf', when: 'friday', en: 'It is Friday — recite Surah al-Kahf and send abundant salawat upon the Prophet ﷺ.', ar: 'إنه يوم الجمعة — اقرأ سورة الكهف وأكثر من الصلاة على النبي ﷺ.', ur: 'آج جمعہ ہے — سورۂ کہف کی تلاوت کریں اور نبی ﷺ پر کثرت سے درود بھیجیں۔' },
  { id: 'jumuah-hour', when: 'friday', en: 'Seek the hour of acceptance on Friday, especially in the last hour before Maghrib.', ar: 'تحرَّ ساعة الإجابة يوم الجمعة، ولا سيما آخر ساعة قبل المغرب.', ur: 'جمعہ کے دن قبولیت کی گھڑی تلاش کریں، خصوصاً مغرب سے پہلے کی آخری گھڑی۔' },
  { id: 'mon-thu', when: 'monday-thursday', en: 'The Prophet ﷺ used to fast on Mondays and Thursdays. Consider a voluntary fast.', ar: 'كان النبي ﷺ يصوم الاثنين والخميس. فكّر في صيام تطوع.', ur: 'نبی ﷺ پیر اور جمعرات کا روزہ رکھتے تھے۔ نفلی روزے کا ارادہ کریں۔' },
  { id: 'duha', en: 'Pray Duha between sunrise and Dhuhr — it counts as charity for every joint of your body.', ar: 'صلِّ الضحى بين الشروق والظهر؛ فهي تجزئ عن صدقة كل مفصل.', ur: 'اشراق اور ظہر کے درمیان چاشت کی نماز پڑھیں، یہ جسم کے ہر جوڑ کے صدقے کے برابر ہے۔' },
  { id: 'adhan-dua', en: 'Make dua between the adhan and iqamah — it is not rejected.', ar: 'ادعُ بين الأذان والإقامة فإن الدعاء لا يُرد.', ur: 'اذان اور اقامت کے درمیان دعا کریں، یہ رد نہیں ہوتی۔' },
  { id: 'last-third', en: 'The last third of the night is a time when Allah answers those who call upon Him.', ar: 'الثلث الأخير من الليل وقتٌ يستجيب الله فيه لمن دعاه.', ur: 'رات کا آخری تہائی حصہ دعا کی قبولیت کا وقت ہے۔' },
  { id: 'smile', en: 'Smiling at your brother is charity. Spread kindness today.', ar: 'تبسمك في وجه أخيك صدقة. انشر اللطف اليوم.', ur: 'اپنے بھائی کے سامنے مسکرانا صدقہ ہے۔ آج نرمی اور مہربانی پھیلائیں۔' },
  { id: 'parents', en: 'Call or visit your parents today and make dua for them: Rabbi rhamhuma.', ar: 'صِل والديك اليوم وادعُ لهما: رب ارحمهما.', ur: 'آج اپنے والدین سے رابطہ کریں اور ان کے لیے دعا کریں: رَبِّ ارْحَمْهُمَا۔' },
  { id: 'quran-small', en: 'A little Quran every day is beloved to Allah — even one page.', ar: 'قليلٌ من القرآن كل يوم محبوبٌ إلى الله ولو صفحة.', ur: 'روزانہ تھوڑا سا قرآن بھی اللہ کو محبوب ہے، چاہے ایک صفحہ ہی ہو۔' },
  { id: 'istighfar', en: 'The Prophet ﷺ sought forgiveness over seventy times a day. Say Astaghfirullah.', ar: 'كان النبي ﷺ يستغفر في اليوم أكثر من سبعين مرة. قل: أستغفر الله.', ur: 'نبی ﷺ دن میں ستر سے زیادہ مرتبہ استغفار کرتے تھے۔ استغفر اللہ کہیں۔' },
  { id: 'sadaqah', en: 'Protect yourself from the Fire, even with half a date. Give something today.', ar: 'اتقِ النار ولو بشق تمرة. تصدّق اليوم بشيء.', ur: 'آگ سے بچو چاہے کھجور کے ٹکڑے سے ہی۔ آج کچھ صدقہ کریں۔' },
  { id: 'gratitude', en: 'Count three blessings today and say Alhamdulillah for each.', ar: 'عُدَّ ثلاث نعم اليوم وقل لكل منها: الحمد لله.', ur: 'آج تین نعمتیں گنیں اور ہر ایک پر الحمد للہ کہیں۔' },
];

export function reminderOfTheDay(today: DateKey, weekday: number) {
  const pool = REMINDERS.filter((r) => {
    if (r.when === 'friday') return weekday === 5;
    if (r.when === 'monday-thursday') return weekday === 0 || weekday === 3; // the evening before
    return true;
  });
  return pool[dailyIndex(today, pool.length, 7)];
}

/** Number of whole hours since the epoch in local wall-clock time of `timeZone`. */
export function localHourNumber(now: Date, timeZone?: string): number {
  // Shift by the zone offset so the hour changes at the local top of the hour.
  let offsetMin = -now.getTimezoneOffset();
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }).formatToParts(now);
      const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
      const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
      offsetMin = Math.round((asUtc - Math.floor(now.getTime() / 60000) * 60000) / 60000);
    } catch {
      // fall back to the device offset
    }
  }
  return Math.floor((now.getTime() + offsetMin * 60000) / 3600000);
}

/**
 * The verse for the current hour (lock-screen notification and the "Hourly Ayah" widget).
 * Steps through the curated list with a stride coprime to its length so consecutive hours feel varied,
 * and is offset from the Ayah of the day.
 */
export function hourlyAyahIndex(hourNumber: number, length = DAILY_AYAHS.length): number {
  return (((hourNumber * 37 + 11) % length) + length) % length;
}

export function ayahOfTheHour(now: Date, timeZone?: string): [number, number] {
  return DAILY_AYAHS[hourlyAyahIndex(localHourNumber(now, timeZone))];
}
