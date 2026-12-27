import type { TajweedSchemeId } from '@/core/tajweed';

/** What each colour of a tajweed legend means, in the order of the scheme's legend (src/data/tajweedSchemes.json). */
export interface TajweedRuleText {
  en: string;
  ur: string;
  ar: string;
}

const QALQALA: TajweedRuleText = {
  en: 'The letters ق ط ب ج د (qutb jad) are read with a slight bounce or echo when they carry a sukoon.',
  ur: 'حروفِ قلقلہ (ق ط ب ج د) ساکن ہوں تو انہیں ہلکی سی گونج اور جھٹکے کے ساتھ ادا کیا جاتا ہے۔',
  ar: 'حروف القلقلة «قطب جد» إذا سكنت تُنطق بنبرة واهتزاز خفيف.',
};

export const TAJWEED_RULES: Record<TajweedSchemeId, TajweedRuleText[]> = {
  indopak7: [
    QALQALA,
    {
      en: 'A silent noon or tanween (or a letter before the same letter) merges into the next letter, so the two are read as one; with ghunna before ي ن م و.',
      ur: 'نون ساکن یا تنوین (یا ایک جیسے دو حروف) اگلے حرف میں مل کر ایک ادا ہوتے ہیں؛ ی ن م و سے پہلے غنہ کے ساتھ۔',
      ar: 'تُدغم النون الساكنة أو التنوين (أو الحرف في مثله) في الحرف التالي فيُنطقان حرفًا واحدًا، مع الغنة في حروف «ينمو».',
    },
    {
      en: 'A silent meem followed by another meem merges into it, with ghunna (idghām shafawī).',
      ur: 'میم ساکن کے بعد میم آئے تو دونوں مل کر غنہ کے ساتھ ادا ہوتے ہیں (ادغامِ شفوی)۔',
      ar: 'إذا جاء بعد الميم الساكنة ميم أُدغمت فيها مع الغنة (إدغام شفوي).',
    },
    {
      en: 'A silent meem before ب is hidden, the lips lightly closed, with ghunna (ikhfāʾ shafawī).',
      ur: 'میم ساکن کے بعد ب آئے تو میم کو غنہ کے ساتھ چھپا کر پڑھتے ہیں (اخفائے شفوی)۔',
      ar: 'إذا جاء بعد الميم الساكنة باء أُخفيت مع الغنة (إخفاء شفوي).',
    },
    {
      en: 'A silent noon or tanween before one of the fifteen ikhfāʾ letters is half hidden, with ghunna.',
      ur: 'نون ساکن یا تنوین کے بعد اخفاء کے پندرہ حروف میں سے کوئی آئے تو نون کو غنہ کے ساتھ چھپا کر پڑھتے ہیں۔',
      ar: 'تُخفى النون الساكنة والتنوين عند حروف الإخفاء الخمسة عشر مع الغنة.',
    },
    {
      en: 'A nasal sound held for two counts on noon and meem with shadda.',
      ur: 'نون اور میم مشدد پر دو حرکت کے برابر ناک میں آواز (غنہ) کی جاتی ہے۔',
      ar: 'غنة بمقدار حركتين في النون والميم المشددتين.',
    },
    {
      en: 'A silent noon or tanween before ب turns into a meem sound, hidden with ghunna (iqlāb).',
      ur: 'نون ساکن یا تنوین کے بعد ب آئے تو نون کو میم سے بدل کر غنہ کے ساتھ پڑھتے ہیں (اقلاب)۔',
      ar: 'تُقلب النون الساكنة أو التنوين ميمًا عند الباء مع الغنة (إقلاب).',
    },
  ],
  indopak4: [
    {
      en: 'Letters read heavy, with a full mouth: the elevated letters خ ص ض غ ط ق ظ, the heavy rāʾ, and the lām of Allāh after a fatha or damma.',
      ur: 'یہ حروف پُر (موٹے) پڑھے جاتے ہیں: حروفِ مستعلیہ خ ص ض غ ط ق ظ، پُر راء، اور زبر یا پیش کے بعد اللہ کا لام۔',
      ar: 'حروف تُفخَّم: حروف الاستعلاء «خص ضغط قظ»، والراء المفخمة، ولام لفظ الجلالة بعد فتح أو ضم.',
    },
    QALQALA,
    {
      en: 'A nasal sound held for two counts: noon and meem with shadda, and idghām with ghunna.',
      ur: 'دو حرکت کا غنہ: نون اور میم مشدد، اور غنہ والا ادغام۔',
      ar: 'غنة بمقدار حركتين: النون والميم المشددتان، والإدغام بغنة.',
    },
    {
      en: 'A silent noon or tanween before one of the fifteen ikhfāʾ letters, or a silent meem before ب, is hidden with ghunna.',
      ur: 'نون ساکن یا تنوین کے بعد اخفاء کے پندرہ حروف، یا میم ساکن کے بعد ب آئے تو غنہ کے ساتھ چھپا کر پڑھتے ہیں۔',
      ar: 'تُخفى النون الساكنة والتنوين عند حروف الإخفاء، والميم الساكنة عند الباء، مع الغنة.',
    },
  ],
  arabic: [
    {
      en: 'Necessary madd: a madd letter followed by a fixed sukoon or shadda in the same word, or in opening letters such as الٓمٓ. Stretch for 6 counts.',
      ur: 'مدِ لازم: حرفِ مد کے بعد اسی کلمے میں اصلی سکون یا شد ہو، یا حروفِ مقطعات جیسے الٓمٓ — چھ حرکت کھینچیں۔',
      ar: 'المد اللازم: حرف مد بعده سكون أصلي أو شدة في الكلمة نفسها أو في فواتح السور مثل الٓمٓ — يُمد ست حركات.',
    },
    {
      en: 'Obligatory madd: a madd letter followed by a hamza. Stretch for 4 or 5 counts.',
      ur: 'مدِ واجب: حرفِ مد کے بعد ہمزہ ہو — چار یا پانچ حرکت کھینچیں۔',
      ar: 'المد الواجب: حرف مد بعده همزة — يُمد أربع أو خمس حركات.',
    },
    {
      en: 'Permissible madd: mostly a madd letter before a sukoon that comes from stopping at the end of a verse. 2, 4 or 6 counts.',
      ur: 'مدِ جائز: زیادہ تر آیت کے آخر میں وقف کی وجہ سے آنے والے سکون سے پہلے حرفِ مد — دو، چار یا چھ حرکت۔',
      ar: 'المد الجائز: غالبًا حرف مد قبل سكون عارض للوقف في آخر الآية — حركتان أو أربع أو ست.',
    },
    {
      en: 'Natural madd, and every madd of two counts.',
      ur: 'مدِ طبعی اور دو حرکت والے دوسرے مد۔',
      ar: 'المد الطبيعي وما يُمد بمقداره حركتين.',
    },
    {
      en: 'Letters merged into the next one, and letters written but not pronounced, such as hamzat al-waṣl in the middle of reading.',
      ur: 'وہ حروف جو اگلے حرف میں مدغم ہوتے ہیں، اور جو لکھے جاتے ہیں مگر پڑھے نہیں جاتے، جیسے درمیانِ کلام ہمزۂ وصل۔',
      ar: 'الحروف المدغمة فيما بعدها، والحروف التي تُكتب ولا تُلفظ كهمزة الوصل في درج الكلام.',
    },
    {
      en: 'Ikhfāʾ, and every place of ghunna, held for 2 counts.',
      ur: 'اخفاء اور غنہ کے تمام مقامات — دو حرکت۔',
      ar: 'الإخفاء ومواضع الغنة بمقدار حركتين.',
    },
    {
      en: 'Rāʾ read heavy, with a full mouth.',
      ur: 'راء پُر (موٹی) پڑھی جاتی ہے۔',
      ar: 'الراء المفخمة.',
    },
    QALQALA,
  ],
};
