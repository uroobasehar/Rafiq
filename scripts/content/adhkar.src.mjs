/**
 * Source of the adhkar (morning, evening, after-prayer, sleep, waking).
 *
 * Arabic texts are checked by scripts/build-content.mjs against the hadith-collection
 * database (`verify`), and Quranic passages are taken verbatim from assets/db/quran.db (`quran`).
 * Only narrations graded sahih or hasan are included. Translations and transliterations are original
 * to this project (meaning-based).
 *
 * verify: [collectionId, 'number'] (1 Bukhari, 2 Muslim, 10 Abu Dawud, 30 Tirmidhi, 38 Ibn Majah)
 *         or { hisn: urn } for the Hisn al-Muslim text.
 */

const AYAT_KURSI = { quran: [[2, 255, 255]] };
const QULS = { quran: [[112, 1, 4], [113, 1, 5], [114, 1, 6]], bismillahEach: true };

const ayatKursi = (virtueEn, virtueUr, ref) => ({
  id: 'ayat-kursi',
  ...AYAT_KURSI,
  tr: "Allāhu lā ilāha illā huwa l-ḥayyu l-qayyūm, lā ta'khudhuhū sinatun wa lā nawm, lahū mā fi s-samāwāti wa mā fi l-arḍ, man dhā lladhī yashfa'u 'indahū illā bi-idhnih, ya'lamu mā bayna aydīhim wa mā khalfahum, wa lā yuḥīṭūna bi-shay'in min 'ilmihī illā bimā shā', wasi'a kursiyyuhu s-samāwāti wa l-arḍ, wa lā ya'ūduhū ḥifẓuhumā, wa huwa l-'aliyyu l-'aẓīm.",
  en: 'Allah — there is no god except Him, the Ever-Living, the Sustainer of all existence. Neither drowsiness nor sleep overtakes Him. To Him belongs whatever is in the heavens and whatever is on the earth. Who could intercede with Him except by His permission? He knows what is before them and what is behind them, and they encompass nothing of His knowledge except what He wills. His Kursi extends over the heavens and the earth, and guarding them does not tire Him. He is the Most High, the Most Great.',
  ur: 'اللہ، اس کے سوا کوئی معبود نہیں، وہ ہمیشہ زندہ رہنے والا، سب کو قائم رکھنے والا ہے۔ نہ اسے اونگھ آتی ہے نہ نیند۔ آسمانوں اور زمین میں جو کچھ ہے سب اسی کا ہے۔ کون ہے جو اس کی اجازت کے بغیر اس کے حضور سفارش کرے؟ وہ جانتا ہے جو کچھ لوگوں کے آگے ہے اور جو ان کے پیچھے ہے، اور وہ اس کے علم میں سے کسی چیز کا احاطہ نہیں کر سکتے سوائے اس کے جو وہ چاہے۔ اس کی کرسی آسمانوں اور زمین پر محیط ہے، اور ان کی حفاظت اسے تھکاتی نہیں، اور وہی بلند و برتر، عظمت والا ہے۔',
  count: 1,
  ref,
  grade: 'sahih',
  virtue: { en: virtueEn, ur: virtueUr },
});

const quls = (virtueEn, virtueUr, ref, count = 3) => ({
  id: 'three-quls',
  ...QULS,
  tr: "Qul huwa llāhu aḥad… · Qul a'ūdhu bi-rabbi l-falaq… · Qul a'ūdhu bi-rabbi n-nās…",
  en: 'Surah al-Ikhlas, Surah al-Falaq and Surah an-Nas (each recited in full).',
  ur: 'سورۂ اخلاص، سورۂ فلق اور سورۂ ناس (ہر ایک مکمل پڑھیں)۔',
  count,
  ref,
  grade: 'hasan',
  virtue: { en: virtueEn, ur: virtueUr },
});

const sayyidIstighfar = (isEvening) => ({
  id: 'sayyid-istighfar',
  ar: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي، فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
  tr: "Allāhumma anta rabbī lā ilāha illā ant, khalaqtanī wa ana 'abduk, wa ana 'alā 'ahdika wa wa'dika mā staṭa't, a'ūdhu bika min sharri mā ṣana't, abū'u laka bi-ni'matika 'alayya, wa abū'u bi-dhanbī, fa-ghfir lī fa-innahū lā yaghfiru dh-dhunūba illā ant.",
  en: 'O Allah, You are my Lord; there is no god but You. You created me and I am Your servant. I hold to Your covenant and promise as much as I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favour upon me and I acknowledge my sin, so forgive me, for none forgives sins but You.',
  ur: 'اے اللہ! تو ہی میرا رب ہے، تیرے سوا کوئی معبود نہیں۔ تو نے مجھے پیدا کیا اور میں تیرا بندہ ہوں، اور میں اپنی استطاعت کے مطابق تیرے عہد اور وعدے پر قائم ہوں۔ میں اپنے کیے کے شر سے تیری پناہ مانگتا ہوں۔ میں تیری نعمتوں کا جو مجھ پر ہیں اقرار کرتا ہوں اور اپنے گناہ کا اعتراف کرتا ہوں، پس مجھے بخش دے، کیونکہ تیرے سوا کوئی گناہوں کو نہیں بخشتا۔',
  count: 1,
  ref: 'Sahih al-Bukhari 6306',
  grade: 'sahih',
  verify: [1, '6306'],
  virtue: isEvening
    ? { en: 'Whoever says it in the evening with firm faith and dies that night will enter Paradise.', ur: 'جو اسے یقین کے ساتھ شام کو پڑھے اور اسی رات فوت ہو جائے، وہ جنت میں داخل ہوگا۔' }
    : { en: 'Whoever says it in the morning with firm faith and dies that day will enter Paradise.', ur: 'جو اسے یقین کے ساتھ صبح پڑھے اور اسی دن فوت ہو جائے، وہ جنت میں داخل ہوگا۔' },
  title: { en: 'The master supplication for forgiveness', ur: 'سید الاستغفار' },
});

const afiniFiBadani = {
  id: 'afini-fi-badani',
  ar: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ. اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْكُفْرِ وَالْفَقْرِ، وَأَعُوذُ بِكَ مِنْ عَذَابِ الْقَبْرِ، لَا إِلَهَ إِلَّا أَنْتَ',
  tr: "Allāhumma 'āfinī fī badanī, Allāhumma 'āfinī fī sam'ī, Allāhumma 'āfinī fī baṣarī, lā ilāha illā ant. Allāhumma innī a'ūdhu bika mina l-kufri wa l-faqr, wa a'ūdhu bika min 'adhābi l-qabr, lā ilāha illā ant.",
  en: 'O Allah, grant me well-being in my body. O Allah, grant me well-being in my hearing. O Allah, grant me well-being in my sight. There is no god but You. O Allah, I seek refuge in You from disbelief and poverty, and I seek refuge in You from the punishment of the grave. There is no god but You.',
  ur: 'اے اللہ! میرے بدن میں عافیت دے، اے اللہ! میری سماعت میں عافیت دے، اے اللہ! میری بینائی میں عافیت دے، تیرے سوا کوئی معبود نہیں۔ اے اللہ! میں کفر اور فقر سے تیری پناہ مانگتا ہوں، اور عذابِ قبر سے تیری پناہ مانگتا ہوں، تیرے سوا کوئی معبود نہیں۔',
  count: 3,
  ref: 'Sunan Abi Dawud 5090',
  grade: 'hasan',
  verify: { hisn: 1520820 },
};

const afwAfiyah = {
  id: 'afw-afiyah',
  ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي دِينِي وَدُنْيَايَ وَأَهْلِي وَمَالِي، اللَّهُمَّ اسْتُرْ عَوْرَاتِي، وَآمِنْ رَوْعَاتِي، اللَّهُمَّ احْفَظْنِي مِنْ بَيْنِ يَدَيَّ، وَمِنْ خَلْفِي، وَعَنْ يَمِينِي، وَعَنْ شِمَالِي، وَمِنْ فَوْقِي، وَأَعُوذُ بِعَظَمَتِكَ أَنْ أُغْتَالَ مِنْ تَحْتِي',
  tr: "Allāhumma innī as'aluka l-'afwa wa l-'āfiyata fi d-dunyā wa l-ākhirah. Allāhumma innī as'aluka l-'afwa wa l-'āfiyata fī dīnī wa dunyāya wa ahlī wa mālī. Allāhumma stur 'awrātī wa āmin raw'ātī. Allāhumma ḥfaẓnī min bayni yadayya wa min khalfī wa 'an yamīnī wa 'an shimālī wa min fawqī, wa a'ūdhu bi-'aẓamatika an ughtāla min taḥtī.",
  en: 'O Allah, I ask You for pardon and well-being in this world and the Hereafter. O Allah, I ask You for pardon and well-being in my religion, my worldly affairs, my family and my wealth. O Allah, conceal my faults and calm my fears. O Allah, guard me from in front of me and behind me, from my right and my left, and from above me, and I seek refuge in Your greatness from being taken unawares from beneath me.',
  ur: 'اے اللہ! میں تجھ سے دنیا اور آخرت میں معافی اور عافیت کا سوال کرتا ہوں۔ اے اللہ! میں تجھ سے اپنے دین، دنیا، اہل و عیال اور مال میں معافی اور عافیت مانگتا ہوں۔ اے اللہ! میرے عیبوں پر پردہ ڈال دے اور میرے خوف کو امن میں بدل دے۔ اے اللہ! میری حفاظت فرما آگے سے، پیچھے سے، دائیں سے، بائیں سے اور اوپر سے، اور میں تیری عظمت کی پناہ چاہتا ہوں کہ نیچے سے اچانک ہلاک کیا جاؤں۔',
  count: 1,
  ref: 'Sunan Abi Dawud 5074; Sunan Ibn Majah 3871',
  grade: 'sahih',
  verify: { hisn: 1520840 },
};

const alimAlGhayb = {
  id: 'alim-al-ghayb',
  ar: 'اللَّهُمَّ عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، رَبَّ كُلِّ شَيْءٍ وَمَلِيكَهُ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَعُوذُ بِكَ مِنْ شَرِّ نَفْسِي، وَمِنْ شَرِّ الشَّيْطَانِ وَشِرْكِهِ، وَأَنْ أَقْتَرِفَ عَلَى نَفْسِي سُوءًا، أَوْ أَجُرَّهُ إِلَى مُسْلِمٍ',
  tr: "Allāhumma 'ālima l-ghaybi wa sh-shahādah, fāṭira s-samāwāti wa l-arḍ, rabba kulli shay'in wa malīkah, ashhadu an lā ilāha illā ant, a'ūdhu bika min sharri nafsī, wa min sharri sh-shayṭāni wa shirkih, wa an aqtarifa 'alā nafsī sū'an aw ajurrahū ilā muslim.",
  en: 'O Allah, Knower of the unseen and the seen, Originator of the heavens and the earth, Lord and Sovereign of all things: I bear witness that there is no god but You. I seek refuge in You from the evil of my own self, from the evil of Satan and his call to associate partners with You, and from committing wrong against myself or bringing it upon a Muslim.',
  ur: 'اے اللہ! غیب اور حاضر کے جاننے والے، آسمانوں اور زمین کے پیدا کرنے والے، ہر چیز کے رب اور مالک! میں گواہی دیتا ہوں کہ تیرے سوا کوئی معبود نہیں۔ میں اپنے نفس کے شر سے، شیطان کے شر اور اس کے شرک سے تیری پناہ مانگتا ہوں، اور اس سے کہ اپنی جان پر کوئی برائی کروں یا اسے کسی مسلمان کی طرف کھینچ لاؤں۔',
  count: 1,
  ref: 'Sunan Abi Dawud 5067; Jami at-Tirmidhi 3392',
  grade: 'sahih',
  verify: { hisn: 1520850 },
};

const bismillahLaYadurr = (isEvening) => ({
  id: 'bismillah-la-yadurr',
  ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ، وَهُوَ السَّمِيعُ الْعَلِيمُ',
  tr: "Bismi llāhi lladhī lā yaḍurru ma'a smihī shay'un fi l-arḍi wa lā fi s-samā', wa huwa s-samī'u l-'alīm.",
  en: 'In the name of Allah, with whose name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, the All-Knowing.',
  ur: 'اللہ کے نام سے جس کے نام کے ساتھ زمین و آسمان میں کوئی چیز نقصان نہیں پہنچا سکتی، اور وہی سب کچھ سننے والا، جاننے والا ہے۔',
  count: 3,
  ref: 'Sunan Abi Dawud 5088; Jami at-Tirmidhi 3388',
  grade: 'sahih',
  verify: [10, '5088'],
  virtue: isEvening
    ? { en: 'Whoever says it three times in the evening will not be struck by sudden affliction until morning.', ur: 'جو شام کو تین بار پڑھے اسے صبح تک کوئی اچانک مصیبت نہیں پہنچے گی۔' }
    : { en: 'Whoever says it three times in the morning will not be struck by sudden affliction until evening.', ur: 'جو صبح تین بار پڑھے اسے شام تک کوئی اچانک مصیبت نہیں پہنچے گی۔' },
});

const yaHayyu = {
  id: 'ya-hayyu',
  ar: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ، وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
  tr: "Yā ḥayyu yā qayyūm, bi-raḥmatika astaghīth, aṣliḥ lī sha'nī kullah, wa lā takilnī ilā nafsī ṭarfata 'ayn.",
  en: 'O Ever-Living, O Sustainer, by Your mercy I seek help: set right all my affairs, and do not leave me to myself even for the blink of an eye.',
  ur: 'اے ہمیشہ زندہ رہنے والے! اے سب کو قائم رکھنے والے! میں تیری رحمت کے وسیلے سے فریاد کرتا ہوں، میرے تمام معاملات درست فرما دے اور مجھے پلک جھپکنے کے برابر بھی میرے نفس کے حوالے نہ کر۔',
  count: 1,
  ref: 'Al-Hakim 1/545; graded hasan by al-Albani (Sahih at-Targhib 1/273)',
  grade: 'hasan',
  verify: { hisn: 1520880 },
};

const fitrah = (isEvening) => ({
  id: 'fitrat-al-islam',
  ar: `${isEvening ? 'أَمْسَيْنَا' : 'أَصْبَحْنَا'} عَلَى فِطْرَةِ الْإِسْلَامِ، وَعَلَى كَلِمَةِ الْإِخْلَاصِ، وَعَلَى دِينِ نَبِيِّنَا مُحَمَّدٍ ﷺ، وَعَلَى مِلَّةِ أَبِينَا إِبْرَاهِيمَ، حَنِيفًا مُسْلِمًا، وَمَا كَانَ مِنَ الْمُشْرِكِينَ`,
  tr: `${isEvening ? 'Amsaynā' : 'Aṣbaḥnā'} 'alā fiṭrati l-islām, wa 'alā kalimati l-ikhlāṣ, wa 'alā dīni nabiyyinā Muḥammad ﷺ, wa 'alā millati abīnā Ibrāhīm, ḥanīfan musliman wa mā kāna mina l-mushrikīn.`,
  en: `We have ${isEvening ? 'entered the evening' : 'risen this morning'} upon the natural way of Islam, upon the word of sincere devotion, upon the religion of our Prophet Muhammad ﷺ, and upon the way of our father Ibrahim, who was upright, a Muslim, and not of those who associate partners with Allah.`,
  ur: `ہم نے ${isEvening ? 'شام کی' : 'صبح کی'} فطرتِ اسلام پر، کلمۂ اخلاص پر، اپنے نبی محمد ﷺ کے دین پر اور اپنے باپ ابراہیم کی ملت پر، جو یکسو مسلمان تھے اور مشرکوں میں سے نہ تھے۔`,
  count: 1,
  ref: 'Musnad Ahmad 3/406; graded sahih by al-Albani',
  grade: 'sahih',
  verify: { hisn: 1520900, variant: true },
});

const subhanAllahBihamdihi100 = {
  id: 'subhanallah-wa-bihamdihi-100',
  ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
  tr: 'Subḥāna llāhi wa bi-ḥamdih.',
  en: 'Glory be to Allah and praise be to Him.',
  ur: 'اللہ پاک ہے اپنی حمد کے ساتھ۔',
  count: 100,
  ref: 'Sahih Muslim 2692',
  grade: 'sahih',
  verify: { hisn: 1520910 },
  virtue: {
    en: 'No one will come on the Day of Resurrection with anything better, except someone who said the same or more.',
    ur: 'قیامت کے دن کوئی اس سے افضل عمل لے کر نہیں آئے گا سوائے اس کے جس نے اتنا ہی یا اس سے زیادہ کہا ہو۔',
  },
};

const tahlil = (count, ref, virtueEn, virtueUr) => ({
  id: `tahlil-${count}`,
  ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
  tr: "Lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamd, wa huwa 'alā kulli shay'in qadīr.",
  en: 'There is no god but Allah alone, without partner. His is the dominion and His is the praise, and He has power over all things.',
  ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی ہے اور اسی کی تعریف ہے، اور وہ ہر چیز پر قادر ہے۔',
  count,
  ref,
  grade: 'sahih',
  verify: { hisn: 1520920 },
  virtue: { en: virtueEn, ur: virtueUr },
});

const istighfar100 = {
  id: 'istighfar-100',
  ar: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
  tr: 'Astaghfiru llāha wa atūbu ilayh.',
  en: 'I seek Allah’s forgiveness and turn to Him in repentance.',
  ur: 'میں اللہ سے مغفرت مانگتا ہوں اور اسی کی طرف رجوع کرتا ہوں۔',
  count: 100,
  ref: 'Sahih al-Bukhari 6307; Sahih Muslim 2702',
  grade: 'sahih',
  verify: { hisn: 1520960 },
  virtue: { en: 'The Prophet ﷺ sought forgiveness more than seventy (and in another narration a hundred) times a day.', ur: 'نبی ﷺ دن میں ستر سے زیادہ (اور ایک روایت میں سو) مرتبہ استغفار کرتے تھے۔' },
};

const morningEveningOpening = (isEvening) => ({
  id: 'asbahna-mulk',
  ar: isEvening
    ? 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذِهِ اللَّيْلَةِ وَخَيْرَ مَا بَعْدَهَا، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذِهِ اللَّيْلَةِ وَشَرِّ مَا بَعْدَهَا، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ'
    : 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، رَبِّ أَسْأَلُكَ خَيْرَ مَا فِي هَذَا الْيَوْمِ وَخَيْرَ مَا بَعْدَهُ، وَأَعُوذُ بِكَ مِنْ شَرِّ مَا فِي هَذَا الْيَوْمِ وَشَرِّ مَا بَعْدَهُ، رَبِّ أَعُوذُ بِكَ مِنَ الْكَسَلِ وَسُوءِ الْكِبَرِ، رَبِّ أَعُوذُ بِكَ مِنْ عَذَابٍ فِي النَّارِ وَعَذَابٍ فِي الْقَبْرِ',
  tr: isEvening
    ? "Amsaynā wa amsa l-mulku lillāh, wa l-ḥamdu lillāh, lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamdu wa huwa 'alā kulli shay'in qadīr. Rabbi as'aluka khayra mā fī hādhihi l-laylati wa khayra mā ba'dahā, wa a'ūdhu bika min sharri mā fī hādhihi l-laylati wa sharri mā ba'dahā. Rabbi a'ūdhu bika mina l-kasali wa sū'i l-kibar. Rabbi a'ūdhu bika min 'adhābin fi n-nāri wa 'adhābin fi l-qabr."
    : "Aṣbaḥnā wa aṣbaḥa l-mulku lillāh, wa l-ḥamdu lillāh, lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamdu wa huwa 'alā kulli shay'in qadīr. Rabbi as'aluka khayra mā fī hādha l-yawmi wa khayra mā ba'dah, wa a'ūdhu bika min sharri mā fī hādha l-yawmi wa sharri mā ba'dah. Rabbi a'ūdhu bika mina l-kasali wa sū'i l-kibar. Rabbi a'ūdhu bika min 'adhābin fi n-nāri wa 'adhābin fi l-qabr.",
  en: isEvening
    ? 'We have entered the evening and the whole kingdom belongs to Allah. All praise is for Allah. There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this night and the good of what follows it, and I seek refuge in You from the evil of this night and the evil of what follows it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.'
    : 'We have entered the morning and the whole kingdom belongs to Allah. All praise is for Allah. There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things. My Lord, I ask You for the good of this day and the good of what follows it, and I seek refuge in You from the evil of this day and the evil of what follows it. My Lord, I seek refuge in You from laziness and the misery of old age. My Lord, I seek refuge in You from punishment in the Fire and punishment in the grave.',
  ur: isEvening
    ? 'ہم نے شام کی اور ساری بادشاہی اللہ کے لیے ہے، اور تمام تعریف اللہ کے لیے ہے۔ اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔ اے میرے رب! میں تجھ سے اس رات کی اور اس کے بعد کی بھلائی مانگتا ہوں، اور اس رات کے اور اس کے بعد کے شر سے تیری پناہ چاہتا ہوں۔ اے میرے رب! میں سستی اور بڑھاپے کی برائی سے تیری پناہ چاہتا ہوں۔ اے میرے رب! میں آگ کے عذاب اور قبر کے عذاب سے تیری پناہ چاہتا ہوں۔'
    : 'ہم نے صبح کی اور ساری بادشاہی اللہ کے لیے ہے، اور تمام تعریف اللہ کے لیے ہے۔ اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔ اے میرے رب! میں تجھ سے اس دن کی اور اس کے بعد کی بھلائی مانگتا ہوں، اور اس دن کے اور اس کے بعد کے شر سے تیری پناہ چاہتا ہوں۔ اے میرے رب! میں سستی اور بڑھاپے کی برائی سے تیری پناہ چاہتا ہوں۔ اے میرے رب! میں آگ کے عذاب اور قبر کے عذاب سے تیری پناہ چاہتا ہوں۔',
  count: 1,
  ref: 'Sahih Muslim 2723',
  grade: 'sahih',
  verify: isEvening ? { hisn: 1520770, variant: true } : { hisn: 1520770 },
});

const bikaAsbahna = (isEvening) => ({
  id: 'bika-asbahna',
  ar: isEvening
    ? 'اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ'
    : 'اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ',
  tr: isEvening
    ? 'Allāhumma bika amsaynā, wa bika aṣbaḥnā, wa bika naḥyā, wa bika namūt, wa ilayka l-maṣīr.'
    : 'Allāhumma bika aṣbaḥnā, wa bika amsaynā, wa bika naḥyā, wa bika namūt, wa ilayka n-nushūr.',
  en: isEvening
    ? 'O Allah, by You we enter the evening and by You we enter the morning; by You we live and by You we die, and to You is the final return.'
    : 'O Allah, by You we enter the morning and by You we enter the evening; by You we live and by You we die, and to You is the resurrection.',
  ur: isEvening
    ? 'اے اللہ! تیرے ہی حکم سے ہم نے شام کی اور تیرے ہی حکم سے صبح کی، تیرے ہی نام سے ہم جیتے اور مرتے ہیں، اور تیری ہی طرف لوٹ کر جانا ہے۔'
    : 'اے اللہ! تیرے ہی حکم سے ہم نے صبح کی اور تیرے ہی حکم سے شام کی، تیرے ہی نام سے ہم جیتے اور مرتے ہیں، اور تیری ہی طرف اٹھ کر جانا ہے۔',
  count: 1,
  ref: 'Sunan Abi Dawud 5068; Jami at-Tirmidhi 3391',
  grade: 'sahih',
  verify: { hisn: 1520780, variant: isEvening },
});

export const morning = [
  ayatKursi(
    'Whoever recites it in the morning is protected from the jinn until evening.',
    'جو صبح اسے پڑھے وہ شام تک جنوں سے محفوظ رہتا ہے۔',
    'Al-Hakim 1/562; graded sahih by al-Albani (Sahih at-Targhib 1/273)',
  ),
  quls(
    'Recited three times morning and evening, they suffice you against everything.',
    'صبح و شام تین تین بار پڑھنا ہر چیز سے کفایت کرتا ہے۔',
    'Sunan Abi Dawud 5082; Jami at-Tirmidhi 3575',
  ),
  morningEveningOpening(false),
  bikaAsbahna(false),
  sayyidIstighfar(false),
  afiniFiBadani,
  afwAfiyah,
  alimAlGhayb,
  bismillahLaYadurr(false),
  yaHayyu,
  fitrah(false),
  {
    id: 'subhanallah-adada-khalqihi',
    ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ',
    tr: "Subḥāna llāhi wa bi-ḥamdih, 'adada khalqih, wa riḍā nafsih, wa zinata 'arshih, wa midāda kalimātih.",
    en: 'Glory be to Allah and praise be to Him — as many times as the number of His creation, as much as pleases Him, as much as the weight of His Throne, and as much as the ink of His words.',
    ur: 'اللہ پاک ہے اپنی حمد کے ساتھ، اس کی مخلوق کی تعداد کے برابر، اس کی رضا کے مطابق، اس کے عرش کے وزن کے برابر اور اس کے کلمات کی سیاہی کے برابر۔',
    count: 3,
    ref: 'Sahih Muslim 2726',
    grade: 'sahih',
    verify: [2, '2726 a'],
  },
  {
    id: 'ilman-nafian',
    ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا',
    tr: "Allāhumma innī as'aluka 'ilman nāfi'an, wa rizqan ṭayyiban, wa 'amalan mutaqabbalan.",
    en: 'O Allah, I ask You for beneficial knowledge, wholesome provision, and deeds that are accepted.',
    ur: 'اے اللہ! میں تجھ سے نفع بخش علم، پاکیزہ رزق اور مقبول عمل کا سوال کرتا ہوں۔',
    count: 1,
    ref: 'Sunan Ibn Majah 925',
    grade: 'sahih',
    verify: [38, '925'],
  },
  subhanAllahBihamdihi100,
  tahlil(
    100,
    'Sahih al-Bukhari 3293; Sahih Muslim 2691',
    'Said a hundred times in a day: like freeing ten slaves, a hundred good deeds written, a hundred sins erased, and protection from Satan until evening.',
    'جو دن میں سو بار کہے: دس غلام آزاد کرنے کے برابر ثواب، سو نیکیاں لکھی جاتی ہیں، سو گناہ مٹائے جاتے ہیں، اور شام تک شیطان سے حفاظت رہتی ہے۔',
  ),
  istighfar100,
];

export const evening = [
  ayatKursi(
    'Whoever recites it in the evening is protected from the jinn until morning.',
    'جو شام کو اسے پڑھے وہ صبح تک جنوں سے محفوظ رہتا ہے۔',
    'Al-Hakim 1/562; graded sahih by al-Albani (Sahih at-Targhib 1/273)',
  ),
  quls(
    'Recited three times morning and evening, they suffice you against everything.',
    'صبح و شام تین تین بار پڑھنا ہر چیز سے کفایت کرتا ہے۔',
    'Sunan Abi Dawud 5082; Jami at-Tirmidhi 3575',
  ),
  morningEveningOpening(true),
  bikaAsbahna(true),
  sayyidIstighfar(true),
  afiniFiBadani,
  afwAfiyah,
  alimAlGhayb,
  bismillahLaYadurr(true),
  yaHayyu,
  fitrah(true),
  {
    id: 'kalimat-tammat',
    ar: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ',
    tr: "A'ūdhu bi-kalimāti llāhi t-tāmmāti min sharri mā khalaq.",
    en: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    ur: 'میں اللہ کے کامل کلمات کی پناہ چاہتا ہوں ہر اس چیز کے شر سے جو اس نے پیدا کی۔',
    count: 3,
    ref: 'Sahih Muslim 2709',
    grade: 'sahih',
    verify: [2, '2708 b, 2709 a'],
    virtue: { en: 'Whoever says it in the evening will not be harmed by any sting that night.', ur: 'جو شام کو یہ کہے اسے اس رات کوئی ڈنک نقصان نہیں پہنچائے گا۔' },
  },
  subhanAllahBihamdihi100,
  tahlil(
    10,
    'Sahih al-Bukhari 6404; Sahih Muslim 2693',
    'Said ten times: like freeing four souls from the children of Isma‘il.',
    'دس بار کہنا: اسماعیل علیہ السلام کی اولاد میں سے چار غلام آزاد کرنے کے برابر۔',
  ),
  istighfar100,
];

export const afterPrayer = [
  {
    id: 'astaghfirullah-3',
    ar: 'أَسْتَغْفِرُ اللَّهَ (ثَلَاثًا)، اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
    tr: 'Astaghfiru llāh (×3). Allāhumma anta s-salām, wa minka s-salām, tabārakta yā dha l-jalāli wa l-ikrām.',
    en: 'I seek Allah’s forgiveness (three times). O Allah, You are Peace and from You comes peace. Blessed are You, O Possessor of majesty and honour.',
    ur: 'میں اللہ سے مغفرت مانگتا ہوں (تین بار)۔ اے اللہ! تو سلامتی والا ہے اور تیری ہی طرف سے سلامتی ہے، تو بڑی برکت والا ہے، اے جلال اور عزت والے!',
    count: 1,
    ref: 'Sahih Muslim 591',
    grade: 'sahih',
    verify: { hisn: 1520670, loose: true },
  },
  {
    id: 'la-mania',
    ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، اللَّهُمَّ لَا مَانِعَ لِمَا أَعْطَيْتَ، وَلَا مُعْطِيَ لِمَا مَنَعْتَ، وَلَا يَنْفَعُ ذَا الْجَدِّ مِنْكَ الْجَدُّ',
    tr: "Lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamd, wa huwa 'alā kulli shay'in qadīr. Allāhumma lā māni'a limā a'ṭayt, wa lā mu'ṭiya limā mana't, wa lā yanfa'u dha l-jaddi minka l-jadd.",
    en: 'There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things. O Allah, none can withhold what You give, none can give what You withhold, and the wealth of the wealthy cannot avail him against You.',
    ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔ اے اللہ! جو تو دے اسے کوئی روکنے والا نہیں اور جو تو روک لے اسے کوئی دینے والا نہیں، اور کسی دولت مند کی دولت تیرے مقابلے میں اسے نفع نہیں دیتی۔',
    count: 1,
    ref: 'Sahih al-Bukhari 844; Sahih Muslim 593',
    grade: 'sahih',
    verify: { hisn: 1520680 },
  },
  {
    id: 'lahu-nimah',
    ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ، لَا إِلَهَ إِلَّا اللَّهُ، وَلَا نَعْبُدُ إِلَّا إِيَّاهُ، لَهُ النِّعْمَةُ وَلَهُ الْفَضْلُ، وَلَهُ الثَّنَاءُ الْحَسَنُ، لَا إِلَهَ إِلَّا اللَّهُ مُخْلِصِينَ لَهُ الدِّينَ وَلَوْ كَرِهَ الْكَافِرُونَ',
    tr: "Lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamd, wa huwa 'alā kulli shay'in qadīr. Lā ḥawla wa lā quwwata illā billāh. Lā ilāha illā llāh, wa lā na'budu illā iyyāh, lahu n-ni'matu wa lahu l-faḍl, wa lahu th-thanā'u l-ḥasan. Lā ilāha illā llāhu mukhliṣīna lahu d-dīna wa law kariha l-kāfirūn.",
    en: 'There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things. There is no might nor power except with Allah. There is no god but Allah, and we worship none but Him. His is all blessing, His is all grace, and His is all excellent praise. There is no god but Allah; we devote our religion sincerely to Him, even though the disbelievers dislike it.',
    ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔ گناہ سے بچنے کی طاقت اور نیکی کرنے کی قوت اللہ ہی کی توفیق سے ہے۔ اللہ کے سوا کوئی معبود نہیں، اور ہم اسی کی عبادت کرتے ہیں، اسی کی نعمت ہے، اسی کا فضل ہے اور اسی کی اچھی تعریف ہے۔ اللہ کے سوا کوئی معبود نہیں، ہم دین کو اسی کے لیے خالص کرتے ہیں، اگرچہ کافروں کو ناگوار ہو۔',
    count: 1,
    ref: 'Sahih Muslim 594',
    grade: 'sahih',
    verify: { hisn: 1520690 },
  },
  {
    id: 'tasbih-33',
    ar: 'سُبْحَانَ اللَّهِ (٣٣)، وَالْحَمْدُ لِلَّهِ (٣٣)، وَاللَّهُ أَكْبَرُ (٣٣)، ثُمَّ: لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    tr: "Subḥāna llāh (33), al-ḥamdu lillāh (33), Allāhu akbar (33), then: Lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamd, wa huwa 'alā kulli shay'in qadīr.",
    en: 'Glory be to Allah (33), praise be to Allah (33), Allah is the Greatest (33), then complete the hundred with: There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things.',
    ur: 'سبحان اللہ (۳۳ بار)، الحمد للہ (۳۳ بار)، اللہ اکبر (۳۳ بار)، پھر سو پورا کرنے کے لیے: اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔',
    count: 1,
    tasbeehPreset: 'after-prayer',
    ref: 'Sahih Muslim 597',
    grade: 'sahih',
    verify: { hisn: 1520700, loose: true },
    virtue: { en: 'His sins are forgiven even if they are like the foam of the sea.', ur: 'اس کے گناہ معاف کر دیے جاتے ہیں اگرچہ سمندر کی جھاگ کے برابر ہوں۔' },
  },
  ayatKursi(
    'Whoever recites it after every obligatory prayer, nothing stands between him and Paradise except death.',
    'جو ہر فرض نماز کے بعد اسے پڑھے، اس کے اور جنت کے درمیان صرف موت حائل ہے۔',
    "An-Nasa'i, ‘Amal al-Yawm wal-Laylah 100; as-Silsilah as-Sahihah 972",
  ),
  quls(
    'The Prophet ﷺ instructed to recite the Mu‘awwidhat after every prayer.',
    'نبی ﷺ نے ہر نماز کے بعد معوذات پڑھنے کا حکم دیا۔',
    'Sunan Abi Dawud 1523; Jami at-Tirmidhi 2903',
    1,
  ),
  {
    id: 'ainni-ala-dhikrika',
    ar: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
    tr: "Allāhumma a'innī 'alā dhikrika wa shukrika wa ḥusni 'ibādatik.",
    en: 'O Allah, help me to remember You, to thank You, and to worship You in the best manner.',
    ur: 'اے اللہ! اپنے ذکر، اپنے شکر اور اپنی اچھی عبادت پر میری مدد فرما۔',
    count: 1,
    ref: 'Sunan Abi Dawud 1522 (sahih, al-Albani)',
    grade: 'sahih',
    verify: [10, '1522'],
  },
];

export const sleep = [
  {
    id: 'sleep-quls',
    ...QULS,
    tr: "Cup the palms, blow lightly into them, recite Qul huwa llāhu aḥad, Qul a'ūdhu bi-rabbi l-falaq and Qul a'ūdhu bi-rabbi n-nās, then wipe over as much of the body as possible.",
    en: 'Cup your hands, blow lightly into them and recite al-Ikhlas, al-Falaq and an-Nas, then wipe over as much of your body as you can, beginning with the head, face and front of the body. Do this three times.',
    ur: 'دونوں ہتھیلیاں ملا کر ان میں ہلکا سا پھونکیں، سورۂ اخلاص، فلق اور ناس پڑھیں، پھر جہاں تک ہو سکے جسم پر ہاتھ پھیریں، سر، چہرے اور جسم کے اگلے حصے سے شروع کریں۔ یہ تین بار کریں۔',
    count: 3,
    ref: 'Sahih al-Bukhari 5017',
    grade: 'sahih',
  },
  ayatKursi(
    'A guardian from Allah stays with you and Satan does not come near you until morning.',
    'اللہ کی طرف سے ایک نگہبان مقرر رہتا ہے اور صبح تک شیطان قریب نہیں آتا۔',
    'Sahih al-Bukhari 2311',
  ),
  {
    id: 'baqarah-end',
    quran: [[2, 285, 286]],
    tr: "Āmana r-rasūlu bimā unzila ilayhi min rabbihī wa l-mu'minūn… (al-Baqarah 2:285–286)",
    en: 'The last two verses of Surah al-Baqarah.',
    ur: 'سورۂ بقرہ کی آخری دو آیات۔',
    count: 1,
    ref: 'Sahih al-Bukhari 5009; Sahih Muslim 808',
    grade: 'sahih',
    virtue: { en: 'Whoever recites them at night, they will suffice him.', ur: 'جو رات کو انہیں پڑھے، یہ اس کے لیے کافی ہو جاتی ہیں۔' },
  },
  {
    id: 'bismika-rabbi',
    ar: 'بِاسْمِكَ رَبِّي وَضَعْتُ جَنْبِي، وَبِكَ أَرْفَعُهُ، فَإِنْ أَمْسَكْتَ نَفْسِي فَارْحَمْهَا، وَإِنْ أَرْسَلْتَهَا فَاحْفَظْهَا بِمَا تَحْفَظُ بِهِ عِبَادَكَ الصَّالِحِينَ',
    tr: "Bismika rabbī waḍa'tu janbī, wa bika arfa'uh, fa-in amsakta nafsī fa-rḥamhā, wa in arsaltahā fa-ḥfaẓhā bimā taḥfaẓu bihī 'ibādaka ṣ-ṣāliḥīn.",
    en: 'In Your name, my Lord, I lie down on my side, and by You I raise it. If You take my soul, have mercy on it; and if You send it back, protect it as You protect Your righteous servants.',
    ur: 'اے میرے رب! تیرے نام سے میں نے اپنا پہلو رکھا اور تیری ہی مدد سے اسے اٹھاؤں گا۔ اگر تو میری جان روک لے تو اس پر رحم فرما، اور اگر چھوڑ دے تو اس کی ویسے ہی حفاظت فرما جیسے تو اپنے نیک بندوں کی حفاظت کرتا ہے۔',
    count: 1,
    ref: 'Sahih al-Bukhari 6320; Sahih Muslim 2714',
    grade: 'sahih',
    verify: { hisn: 1521020 },
  },
  {
    id: 'khalaqta-nafsi',
    ar: 'اللَّهُمَّ خَلَقْتَ نَفْسِي وَأَنْتَ تَوَفَّاهَا، لَكَ مَمَاتُهَا وَمَحْيَاهَا، إِنْ أَحْيَيْتَهَا فَاحْفَظْهَا، وَإِنْ أَمَتَّهَا فَاغْفِرْ لَهَا، اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ',
    tr: "Allāhumma khalaqta nafsī wa anta tawaffāhā, laka mamātuhā wa maḥyāhā, in aḥyaytahā fa-ḥfaẓhā, wa in amattahā fa-ghfir lahā. Allāhumma innī as'aluka l-'āfiyah.",
    en: 'O Allah, You created my soul and You take it back. Its death and its life belong to You. If You keep it alive, protect it; and if You cause it to die, forgive it. O Allah, I ask You for well-being.',
    ur: 'اے اللہ! تو نے میری جان کو پیدا کیا اور تو ہی اسے وفات دے گا، اس کی موت اور زندگی تیرے ہی لیے ہے۔ اگر تو اسے زندہ رکھے تو اس کی حفاظت فرما، اور اگر موت دے تو اسے بخش دے۔ اے اللہ! میں تجھ سے عافیت کا سوال کرتا ہوں۔',
    count: 1,
    ref: 'Sahih Muslim 2712',
    grade: 'sahih',
    verify: [2, '2712'],
  },
  {
    id: 'qini-adhabak',
    ar: 'اللَّهُمَّ قِنِي عَذَابَكَ يَوْمَ تَبْعَثُ عِبَادَكَ',
    tr: "Allāhumma qinī 'adhābaka yawma tab'athu 'ibādak.",
    en: 'O Allah, protect me from Your punishment on the Day You resurrect Your servants.',
    ur: 'اے اللہ! مجھے اپنے عذاب سے بچا جس دن تو اپنے بندوں کو اٹھائے گا۔',
    count: 1,
    ref: 'Sunan Abi Dawud 5045; Jami at-Tirmidhi 3398',
    grade: 'sahih',
    verify: [10, '5045'],
  },
  {
    id: 'bismika-amutu',
    ar: 'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا',
    tr: 'Bismika llāhumma amūtu wa aḥyā.',
    en: 'In Your name, O Allah, I die and I live.',
    ur: 'اے اللہ! تیرے ہی نام کے ساتھ میں مرتا ہوں اور جیتا ہوں۔',
    count: 1,
    ref: 'Sahih al-Bukhari 6324',
    grade: 'sahih',
    verify: { hisn: 1521050 },
  },
  {
    id: 'sleep-tasbih',
    ar: 'سُبْحَانَ اللَّهِ (٣٣)، وَالْحَمْدُ لِلَّهِ (٣٣)، وَاللَّهُ أَكْبَرُ (٣٤)',
    tr: 'Subḥāna llāh (33), al-ḥamdu lillāh (33), Allāhu akbar (34).',
    en: 'Glory be to Allah (33), praise be to Allah (33), Allah is the Greatest (34).',
    ur: 'سبحان اللہ (۳۳ بار)، الحمد للہ (۳۳ بار)، اللہ اکبر (۳۴ بار)۔',
    count: 1,
    tasbeehPreset: 'sleep',
    ref: 'Sahih al-Bukhari 3705; Sahih Muslim 2727',
    grade: 'sahih',
    virtue: { en: 'The Prophet ﷺ told Ali and Fatimah it is better for them than a servant.', ur: 'نبی ﷺ نے علی اور فاطمہ رضی اللہ عنہما سے فرمایا کہ یہ تمہارے لیے خادم سے بہتر ہے۔' },
  },
  {
    id: 'rabba-samawat',
    ar: 'اللَّهُمَّ رَبَّ السَّمَاوَاتِ السَّبْعِ وَرَبَّ الْعَرْشِ الْعَظِيمِ، رَبَّنَا وَرَبَّ كُلِّ شَيْءٍ، فَالِقَ الْحَبِّ وَالنَّوَى، وَمُنْزِلَ التَّوْرَاةِ وَالْإِنْجِيلِ وَالْفُرْقَانِ، أَعُوذُ بِكَ مِنْ شَرِّ كُلِّ شَيْءٍ أَنْتَ آخِذٌ بِنَاصِيَتِهِ، اللَّهُمَّ أَنْتَ الْأَوَّلُ فَلَيْسَ قَبْلَكَ شَيْءٌ، وَأَنْتَ الْآخِرُ فَلَيْسَ بَعْدَكَ شَيْءٌ، وَأَنْتَ الظَّاهِرُ فَلَيْسَ فَوْقَكَ شَيْءٌ، وَأَنْتَ الْبَاطِنُ فَلَيْسَ دُونَكَ شَيْءٌ، اقْضِ عَنَّا الدَّيْنَ، وَأَغْنِنَا مِنَ الْفَقْرِ',
    tr: "Allāhumma rabba s-samāwāti s-sab'i wa rabba l-'arshi l-'aẓīm, rabbanā wa rabba kulli shay', fāliqa l-ḥabbi wa n-nawā, wa munzila t-tawrāti wa l-injīli wa l-furqān, a'ūdhu bika min sharri kulli shay'in anta ākhidhun bi-nāṣiyatih. Allāhumma anta l-awwalu fa-laysa qablaka shay', wa anta l-ākhiru fa-laysa ba'daka shay', wa anta ẓ-ẓāhiru fa-laysa fawqaka shay', wa anta l-bāṭinu fa-laysa dūnaka shay'. Iqḍi 'anna d-dayna wa aghninā mina l-faqr.",
    en: 'O Allah, Lord of the seven heavens and Lord of the Mighty Throne, our Lord and Lord of all things, Splitter of the seed and the date-stone, Revealer of the Torah, the Gospel and the Criterion: I seek refuge in You from the evil of every creature whose forelock You hold. O Allah, You are the First, nothing is before You; You are the Last, nothing is after You; You are the Manifest, nothing is above You; You are the Hidden, nothing is beyond You. Settle our debts for us and free us from poverty.',
    ur: 'اے اللہ! ساتوں آسمانوں کے رب اور عرشِ عظیم کے رب، ہمارے رب اور ہر چیز کے رب، دانے اور گٹھلی کو پھاڑنے والے، تورات، انجیل اور فرقان کے نازل کرنے والے! میں ہر اس چیز کے شر سے تیری پناہ چاہتا ہوں جس کی پیشانی تیرے قبضے میں ہے۔ اے اللہ! تو ہی اول ہے، تجھ سے پہلے کچھ نہیں؛ تو ہی آخر ہے، تیرے بعد کچھ نہیں؛ تو ہی ظاہر ہے، تیرے اوپر کچھ نہیں؛ اور تو ہی باطن ہے، تجھ سے ورے کچھ نہیں۔ ہمارا قرض ادا کر دے اور ہمیں فقر سے بے نیاز کر دے۔',
    count: 1,
    ref: 'Sahih Muslim 2713',
    grade: 'sahih',
    verify: { hisn: 1521070 },
  },
  {
    id: 'atamana-wa-saqana',
    ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنَا وَسَقَانَا، وَكَفَانَا، وَآوَانَا، فَكَمْ مِمَّنْ لَا كَافِيَ لَهُ وَلَا مُؤْوِيَ',
    tr: "Al-ḥamdu lillāhi lladhī aṭ'amanā wa saqānā, wa kafānā, wa āwānā, fa-kam mimman lā kāfiya lahū wa lā mu'wī.",
    en: 'All praise is for Allah who fed us, gave us drink, sufficed us and sheltered us — for how many are there who have no one to suffice them or shelter them!',
    ur: 'تمام تعریف اللہ کے لیے ہے جس نے ہمیں کھلایا، پلایا، ہماری کفایت کی اور ہمیں ٹھکانا دیا، کتنے ہی لوگ ہیں جن کا نہ کوئی کفایت کرنے والا ہے اور نہ ٹھکانا دینے والا۔',
    count: 1,
    ref: 'Sahih Muslim 2715',
    grade: 'sahih',
    verify: { hisn: 1521080 },
  },
  {
    id: 'aslamtu-nafsi',
    ar: 'اللَّهُمَّ أَسْلَمْتُ نَفْسِي إِلَيْكَ، وَفَوَّضْتُ أَمْرِي إِلَيْكَ، وَوَجَّهْتُ وَجْهِي إِلَيْكَ، وَأَلْجَأْتُ ظَهْرِي إِلَيْكَ، رَغْبَةً وَرَهْبَةً إِلَيْكَ، لَا مَلْجَأَ وَلَا مَنْجَا مِنْكَ إِلَّا إِلَيْكَ، آمَنْتُ بِكِتَابِكَ الَّذِي أَنْزَلْتَ، وَبِنَبِيِّكَ الَّذِي أَرْسَلْتَ',
    tr: "Allāhumma aslamtu nafsī ilayk, wa fawwaḍtu amrī ilayk, wa wajjahtu wajhī ilayk, wa alja'tu ẓahrī ilayk, raghbatan wa rahbatan ilayk, lā malja'a wa lā manjā minka illā ilayk. Āmantu bi-kitābika lladhī anzalt, wa bi-nabiyyika lladhī arsalt.",
    en: 'O Allah, I submit myself to You, entrust my affair to You, turn my face to You, and rely on You for support, out of hope in You and fear of You. There is no refuge and no escape from You except to You. I believe in Your Book which You revealed and in Your Prophet whom You sent.',
    ur: 'اے اللہ! میں نے اپنی جان تیرے سپرد کی، اپنا معاملہ تیرے حوالے کیا، اپنا رخ تیری طرف کیا، اور اپنی پشت تیرے سہارے پر رکھی، تیری رغبت اور تیرے خوف سے۔ تجھ سے بچ کر کوئی پناہ گاہ اور جائے نجات نہیں مگر تیری ہی طرف۔ میں تیری کتاب پر ایمان لایا جو تو نے نازل کی اور تیرے نبی پر جسے تو نے بھیجا۔',
    count: 1,
    ref: 'Sahih al-Bukhari 6313; Sahih Muslim 2710',
    grade: 'sahih',
    verify: { hisn: 1521110 },
    virtue: { en: 'Make it the last thing you say; whoever dies that night dies upon the fitrah.', ur: 'اسے سونے سے پہلے آخری کلام بنائیں؛ جو اس رات فوت ہو وہ فطرت پر فوت ہوگا۔' },
  },
  {
    id: 'surah-mulk',
    quranOpen: { surah: 67 },
    ar: 'تِلَاوَةُ سُورَةِ الْمُلْكِ',
    tr: 'Recite Surah al-Mulk (67)',
    en: 'Recite Surah al-Mulk before sleeping. The Prophet ﷺ would not sleep until he had recited Alif-Lam-Mim as-Sajdah and al-Mulk.',
    ur: 'سونے سے پہلے سورۂ ملک کی تلاوت کریں۔ نبی ﷺ سورۂ سجدہ اور سورۂ ملک پڑھے بغیر نہیں سوتے تھے۔',
    count: 1,
    ref: 'Jami at-Tirmidhi 2892 (sahih, al-Albani)',
    grade: 'sahih',
  },
];

export const waking = [
  {
    id: 'ahyana',
    ar: 'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ',
    tr: "Al-ḥamdu lillāhi lladhī aḥyānā ba'da mā amātanā wa ilayhi n-nushūr.",
    en: 'All praise is for Allah who gave us life after causing us to die, and to Him is the resurrection.',
    ur: 'تمام تعریف اللہ کے لیے ہے جس نے ہمیں موت (نیند) کے بعد زندگی دی، اور اسی کی طرف اٹھ کر جانا ہے۔',
    count: 1,
    ref: 'Sahih al-Bukhari 6312; Sahih Muslim 2711',
    grade: 'sahih',
    verify: { hisn: 1520020 },
  },
  {
    id: 'afani-fi-jasadi',
    ar: 'الْحَمْدُ لِلَّهِ الَّذِي عَافَانِي فِي جَسَدِي، وَرَدَّ عَلَيَّ رُوحِي، وَأَذِنَ لِي بِذِكْرِهِ',
    tr: "Al-ḥamdu lillāhi lladhī 'āfānī fī jasadī, wa radda 'alayya rūḥī, wa adhina lī bi-dhikrih.",
    en: 'All praise is for Allah who granted health to my body, returned my soul to me, and allowed me to remember Him.',
    ur: 'تمام تعریف اللہ کے لیے ہے جس نے میرے جسم کو عافیت دی، میری روح مجھے لوٹا دی اور مجھے اپنے ذکر کی اجازت دی۔',
    count: 1,
    ref: 'Jami at-Tirmidhi 3401 (hasan, al-Albani)',
    grade: 'hasan',
    verify: { hisn: 1520040 },
  },
  {
    id: 'tahlil-waking',
    ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ، سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ، رَبِّ اغْفِرْ لِي',
    tr: "Lā ilāha illā llāhu waḥdahū lā sharīka lah, lahu l-mulku wa lahu l-ḥamd, wa huwa 'alā kulli shay'in qadīr. Subḥāna llāh, wa l-ḥamdu lillāh, wa lā ilāha illā llāh, wa llāhu akbar, wa lā ḥawla wa lā quwwata illā billāhi l-'aliyyi l-'aẓīm. Rabbi ghfir lī.",
    en: 'There is no god but Allah alone, without partner; His is the dominion and His is the praise, and He has power over all things. Glory be to Allah, praise be to Allah, there is no god but Allah, Allah is the Greatest, and there is no might nor power except with Allah, the Most High, the Most Great. My Lord, forgive me.',
    ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے، اس کا کوئی شریک نہیں، اسی کی بادشاہی اور اسی کی حمد ہے اور وہ ہر چیز پر قادر ہے۔ اللہ پاک ہے، تمام تعریف اللہ کے لیے ہے، اللہ کے سوا کوئی معبود نہیں، اللہ سب سے بڑا ہے، اور کوئی طاقت و قوت نہیں مگر اللہ بلند و عظیم کی توفیق سے۔ اے میرے رب! مجھے بخش دے۔',
    count: 1,
    ref: 'Sahih al-Bukhari 1154',
    grade: 'sahih',
    verify: { hisn: 1520030 },
    virtue: { en: 'Said on waking at night: whoever then supplicates is answered, and whoever performs wudu and prays, his prayer is accepted.', ur: 'رات کو جاگ کر یہ کہنے کے بعد جو دعا کرے اس کی دعا قبول ہوتی ہے، اور جو وضو کر کے نماز پڑھے اس کی نماز قبول ہوتی ہے۔' },
  },
  {
    id: 'al-imran-end',
    quran: [[3, 190, 200]],
    tr: "Inna fī khalqi s-samāwāti wa l-arḍ… (Āl 'Imrān 3:190–200)",
    en: 'The last eleven verses of Surah Al ‘Imran, which the Prophet ﷺ recited on waking for night prayer.',
    ur: 'سورۂ آلِ عمران کی آخری گیارہ آیات، جو نبی ﷺ تہجد کے لیے بیدار ہو کر تلاوت فرماتے تھے۔',
    count: 1,
    ref: 'Sahih al-Bukhari 4569; Sahih Muslim 763',
    grade: 'sahih',
  },
];
