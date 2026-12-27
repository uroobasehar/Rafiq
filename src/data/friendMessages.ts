/** Ready-made reminders to send a friend (through WhatsApp or any app). */
export interface FriendMessage {
  key: string;
  icon: string;
  title: { en: string; ur: string; ar: string };
  text: { en: string; ur: string; ar: string };
}

export const FRIEND_MESSAGES: FriendMessage[] = [
  {
    key: 'fajr',
    icon: 'weather-sunset-up',
    title: { en: 'Fajr', ur: 'فجر', ar: 'الفجر' },
    text: {
      en: "Assalamu alaikum! It's almost Fajr — let's start the day with prayer.",
      ur: 'السلام علیکم! فجر کا وقت ہونے والا ہے — آئیں دن کا آغاز نماز سے کریں۔',
      ar: 'السلام عليكم! اقترب وقت الفجر — لنبدأ يومنا بالصلاة.',
    },
  },
  {
    key: 'jumuah',
    icon: 'mosque',
    title: { en: "Jumu'ah & al-Kahf", ur: 'جمعہ اور سورۂ کہف', ar: 'الجمعة والكهف' },
    text: {
      en: "Jumu'ah Mubarak! Don't forget Surah al-Kahf and plenty of durood today.",
      ur: 'جمعہ مبارک! آج سورۂ کہف اور کثرت سے درود پڑھنا نہ بھولیں۔',
      ar: 'جمعة مباركة! لا تنسَ سورة الكهف والإكثار من الصلاة على النبي ﷺ اليوم.',
    },
  },
  {
    key: 'quran',
    icon: 'book-open-variant',
    title: { en: 'Quran today', ur: 'آج کا قرآن', ar: 'قرآن اليوم' },
    text: {
      en: 'Have you read some Quran today? Even one page counts.',
      ur: 'کیا آج آپ نے کچھ قرآن پڑھا؟ ایک صفحہ بھی بہت ہے۔',
      ar: 'هل قرأت شيئًا من القرآن اليوم؟ ولو صفحة واحدة.',
    },
  },
  {
    key: 'adhkar',
    icon: 'weather-sunset',
    title: { en: 'Adhkar', ur: 'اذکار', ar: 'الأذكار' },
    text: {
      en: 'A gentle reminder for the morning and evening adhkar.',
      ur: 'صبح و شام کے اذکار کی ایک محبت بھری یاد دہانی۔',
      ar: 'تذكير لطيف بأذكار الصباح والمساء.',
    },
  },
  {
    key: 'fast',
    icon: 'food-off-outline',
    title: { en: 'Sunnah fast', ur: 'سنت روزہ', ar: 'صيام السنة' },
    text: {
      en: 'Shall we keep the Sunnah fast tomorrow? Let us encourage each other.',
      ur: 'کیا کل سنت روزہ رکھیں؟ آئیں ایک دوسرے کا حوصلہ بڑھائیں۔',
      ar: 'هل نصوم غدًا صيام السنة؟ لنشجّع بعضنا.',
    },
  },
  {
    key: 'tahajjud',
    icon: 'weather-night',
    title: { en: 'Tahajjud', ur: 'تہجد', ar: 'التهجد' },
    text: {
      en: 'Shall we wake up for Tahajjud tonight? The last third of the night is the best time for dua.',
      ur: 'کیا آج رات تہجد کے لیے اٹھیں؟ رات کا آخری تہائی حصہ دعا کا بہترین وقت ہے۔',
      ar: 'هل نقوم الليلة للتهجد؟ الثلث الأخير من الليل خير أوقات الدعاء.',
    },
  },
  {
    key: 'khatm',
    icon: 'book-check-outline',
    title: { en: 'Khatm together', ur: 'مل کر ختم', ar: 'ختمة معًا' },
    text: {
      en: "Let's finish the Quran together — one juz a day, done in 30 days. Are you in?",
      ur: 'آئیں مل کر قرآن ختم کریں — روزانہ ایک پارہ، تیس دن میں مکمل۔ آپ ساتھ ہیں؟',
      ar: 'لنختم القرآن معًا — جزء كل يوم، نتمّه في ثلاثين يومًا. هل أنت معي؟',
    },
  },
  {
    key: 'dua',
    icon: 'hands-pray',
    title: { en: 'Dua request', ur: 'دعا کی درخواست', ar: 'طلب دعاء' },
    text: {
      en: 'Please remember me in your duas. May Allah keep you happy and well.',
      ur: 'مجھے اپنی دعاؤں میں یاد رکھیے گا۔ اللہ آپ کو خوش اور سلامت رکھے۔',
      ar: 'لا تنسني من دعائك. أسعدك الله وحفظك.',
    },
  },
];

export function friendMessage(key: string): FriendMessage {
  return FRIEND_MESSAGES.find((m) => m.key === key) ?? FRIEND_MESSAGES[0];
}

/** WhatsApp link with the message filled in (to a number when one is saved, otherwise WhatsApp asks for the chat). */
export function whatsappUrl(text: string, phone?: string): string {
  const digits = (phone ?? '').replace(/[^\d]/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
