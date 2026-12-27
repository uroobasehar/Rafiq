/** Rafeeq's privacy policy, shown in the app (Privacy page) and kept in step with docs/PRIVACY.md. */
export interface PrivacySection {
  icon: string;
  title: { en: string; ur: string; ar: string };
  body: { en: string; ur: string; ar: string };
}

export const PRIVACY_UPDATED = '2026-12-27';

export const PRIVACY: PrivacySection[] = [
  {
    icon: 'shield-check-outline',
    title: { en: 'In short', ur: 'مختصراً', ar: 'باختصار' },
    body: {
      en: 'Rafeeq works without an account. What you enter stays on your phone, unless you choose to back it up. There are no ads, analytics or tracking.',
      ur: 'رفیق کسی اکاؤنٹ کے بغیر چلتی ہے۔ جو کچھ آپ درج کرتے ہیں وہ آپ کے فون پر ہی رہتا ہے، جب تک آپ خود بیک اپ نہ لیں۔ نہ اشتہار، نہ تجزیاتی ٹریکنگ۔',
      ar: 'يعمل رفيق دون حساب. ما تُدخله يبقى على هاتفك ما لم تختر نسخه احتياطيًا. لا إعلانات ولا تحليلات ولا تتبّع.',
    },
  },
  {
    icon: 'cellphone-lock',
    title: { en: 'On your phone', ur: 'آپ کے فون پر', ar: 'على هاتفك' },
    body: {
      en: 'Prayer log, goals and habits, hifz progress, bookmarks, reading history, settings and, if you use it, your cycle dates are stored only in the app on this phone. Uninstalling the app deletes them.',
      ur: 'نماز کا ریکارڈ، اہداف اور عادات، حفظ کی پیش رفت، بک مارکس، تلاوت کی تاریخ، ترتیبات اور اگر آپ استعمال کریں تو ماہواری کی تاریخیں صرف اسی فون پر ایپ میں محفوظ ہوتی ہیں۔ ایپ ہٹانے سے یہ سب مٹ جاتا ہے۔',
      ar: 'سجل الصلاة والأهداف والعادات وتقدم الحفظ والعلامات وسجل القراءة والإعدادات، وتواريخ الدورة إن استخدمتِها، تُحفظ في التطبيق على هذا الهاتف فقط. حذف التطبيق يحذفها.',
    },
  },
  {
    icon: 'map-marker-outline',
    title: { en: 'Location', ur: 'مقام', ar: 'الموقع' },
    body: {
      en: 'Your location is used on the phone to calculate prayer times and the Qibla, only while the app is open. It is never sent anywhere. You can choose a city by hand instead.',
      ur: 'آپ کا مقام صرف فون پر نماز کے اوقات اور قبلہ معلوم کرنے کے لیے، اور صرف ایپ کھلی ہونے پر استعمال ہوتا ہے۔ یہ کہیں نہیں بھیجا جاتا۔ چاہیں تو شہر خود منتخب کر لیں۔',
      ar: 'يُستخدم موقعك على الهاتف لحساب أوقات الصلاة والقبلة، وفقط والتطبيق مفتوح. لا يُرسل إلى أي جهة. يمكنك اختيار المدينة يدويًا بدلًا من ذلك.',
    },
  },
  {
    icon: 'microphone-outline',
    title: { en: 'Microphone', ur: 'مائیکروفون', ar: 'الميكروفون' },
    body: {
      en: "Only during a hifz test or a reading check, when you tap the microphone. Your phone's own speech recogniser turns the recitation into text; with the offline Arabic model it stays on the phone, otherwise your phone's speech service (usually Google) processes it. Rafeeq does not record or keep audio.",
      ur: 'صرف حفظ کے ٹیسٹ یا تلاوت کی جانچ کے دوران، جب آپ مائیک دبائیں۔ فون کا اپنا اسپیچ ریکگنائزر تلاوت کو متن میں بدلتا ہے؛ آف لائن عربی ماڈل ہو تو یہ فون پر ہی رہتا ہے، ورنہ فون کی اسپیچ سروس (عموماً گوگل) اسے پروسیس کرتی ہے۔ رفیق آواز ریکارڈ یا محفوظ نہیں کرتی۔',
      ar: 'فقط أثناء اختبار الحفظ أو فحص القراءة عند الضغط على الميكروفون. يحوّل مُعرّف الكلام في هاتفك التلاوة إلى نص؛ مع النموذج العربي دون إنترنت تبقى على الهاتف، وإلا تعالجها خدمة الكلام في هاتفك (غالبًا Google). لا يسجل رفيق الصوت ولا يحفظه.',
    },
  },
  {
    icon: 'download-outline',
    title: { en: 'Internet', ur: 'انٹرنیٹ', ar: 'الإنترنت' },
    body: {
      en: 'Used only to play or download recitations (EveryAyah.com, Islamic Network), Tafheem-ul-Quran notes (Quran.com API) and PDFs from links you paste. Those services see your request like any download. Everything else works offline.',
      ur: 'صرف تلاوت سننے یا ڈاؤن لوڈ کرنے (EveryAyah.com، Islamic Network)، تفہیم القرآن کے حواشی (Quran.com API) اور آپ کے دیے گئے لنک سے PDF کے لیے۔ یہ سروسز عام ڈاؤن لوڈ کی طرح آپ کی درخواست دیکھتی ہیں۔ باقی سب آف لائن چلتا ہے۔',
      ar: 'فقط لتشغيل التلاوات أو تنزيلها (EveryAyah.com وIslamic Network) وحواشي تفهيم القرآن (Quran.com API) وملفات PDF من روابط تلصقها. ترى هذه الخدمات طلبك كأي تنزيل. كل ما عدا ذلك يعمل دون إنترنت.',
    },
  },
  {
    icon: 'google',
    title: { en: 'Google sign-in (optional)', ur: 'گوگل سائن اِن (اختیاری)', ar: 'تسجيل الدخول بـ Google (اختياري)' },
    body: {
      en: "If you sign in, your name, email address and a backup of your app data are kept in Rafeeq's Firebase project (Google Cloud), used only to restore your data on this or another phone. Delete your account and backup at any time in More → Profile & backup.",
      ur: 'اگر آپ سائن اِن کریں تو آپ کا نام، ای میل اور ایپ ڈیٹا کا بیک اپ رفیق کے Firebase پروجیکٹ (Google Cloud) میں رکھا جاتا ہے، صرف اسی یا دوسرے فون پر ڈیٹا واپس لانے کے لیے۔ اکاؤنٹ اور بیک اپ کبھی بھی «مزید ← پروفائل اور بیک اپ» میں حذف کریں۔',
      ar: 'إن سجّلت الدخول، يُحفظ اسمك وبريدك ونسخة احتياطية من بيانات التطبيق في مشروع Firebase الخاص برفيق (Google Cloud)، لاستعادتها على هذا الهاتف أو غيره فقط. احذف حسابك ونسختك في أي وقت من «المزيد ← الملف والنسخ الاحتياطي».',
    },
  },
  {
    icon: 'account-heart-outline',
    title: { en: 'Friend reminders', ur: 'دوستوں کو یاد دہانی', ar: 'تذكير الأصدقاء' },
    body: {
      en: 'Reminders go through WhatsApp, SMS or another app you pick, sent by you. Rafeeq does not read your contacts; the names and numbers you save stay on this phone.',
      ur: 'یاد دہانیاں آپ خود واٹس ایپ، ایس ایم ایس یا کسی اور ایپ سے بھیجتے ہیں۔ رفیق آپ کے رابطے نہیں پڑھتی؛ آپ کے محفوظ کردہ نام اور نمبر اسی فون پر رہتے ہیں۔',
      ar: 'تُرسل التذكيرات عبر واتساب أو الرسائل أو تطبيق تختاره، وأنت من يرسلها. لا يقرأ رفيق جهات اتصالك؛ الأسماء والأرقام التي تحفظها تبقى على هذا الهاتف.',
    },
  },
  {
    icon: 'account-child-outline',
    title: { en: 'Children', ur: 'بچے', ar: 'الأطفال' },
    body: {
      en: 'Rafeeq collects no personal data from anyone, children included. Google sign-in is meant for users aged 13 and over.',
      ur: 'رفیق کسی سے بھی، بچوں سمیت، ذاتی معلومات جمع نہیں کرتی۔ گوگل سائن اِن ۱۳ سال یا اس سے زیادہ عمر کے صارفین کے لیے ہے۔',
      ar: 'لا يجمع رفيق بيانات شخصية من أحد، ومنهم الأطفال. تسجيل الدخول بـ Google مخصص لمن بلغ ١٣ عامًا فأكثر.',
    },
  },
  {
    icon: 'email-outline',
    title: { en: 'Questions', ur: 'سوالات', ar: 'أسئلة' },
    body: {
      en: 'Write to us through the project page: github.com/uroobasehar/Rafiq/issues',
      ur: 'پروجیکٹ کے صفحے پر لکھیں: github.com/uroobasehar/Rafiq/issues',
      ar: 'راسلنا عبر صفحة المشروع: github.com/uroobasehar/Rafiq/issues',
    },
  },
];
