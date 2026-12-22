# Content sources, credits and licences

Rafiq's own source code, artwork (icon, splash, star pattern, widget previews) and alert tones are original to this project (MIT, see `LICENSE`). Bundled third-party content keeps its own terms:

## Quran

| Item | Source | Terms |
|---|---|---|
| Arabic text (Uthmani, Hafs ʿan ʿĀṣim, 6,236 verses) | King Fahd Glorious Quran Printing Complex (KFGQPC) text as published by The Noble Qur'an Encyclopedia (quranenc.com), packaged by [`quran-json`](https://github.com/risan/quran-json) 3.1.2 | `quran-json` packaging: CC BY 4.0. The Quran text itself must be reproduced unaltered; the build script validates the verse count and the tests check every excerpt verbatim. |
| Page, juz, hizb, rubʿ, rukūʿ, manzil and sajda boundaries | [`quran-meta`](https://github.com/quran-center/quran-meta) (Tanzil metadata: 556 rukus, 240 quarters, 7 manzils) | MIT. `scripts/build-markers.mjs` moves one quarter start (15:50 → 15:49) to where the KFGQPC text prints the ۞ sign. |
| Standard (imla'i) spelling used by the hifz checker | Tanzil Quran Text (Simple, v1.0.2), © 2008–2010 [Tanzil.net](http://tanzil.net), kept verbatim in `scripts/data/tanzil/` with its notice | CC BY 3.0, verbatim copies allowed with attribution and a link to tanzil.net. It is never displayed; it is only compared with what the speech recogniser hears. |
| KFGQPC Uthmanic Script HAFS font (`assets/fonts/UthmanicHafs.otf`) | King Fahd Glorious Quran Printing Complex | Free to use, copy and redistribute **unmodified**; may not be sold or modified. |
| English translation | Saheeh International (Umm Muhammad), via tanzil.net | Tanzil's translation terms allow non-commercial use with attribution; commercial use requires permission from the copyright holder. |
| Urdu translation | Sayyid Abul Aʿla Maududi (Tafheem-ul-Quran), via tanzil.net | As above. |
| 15-line (KFGQPC V1, 604 pages) and 16-line (IndoPak, Taj Company, 548 pages) Mushaf line layouts | [Quranic Universal Library](https://qul.tarteel.ai) (QUL) by Tarteel AI, retrieved via a public mirror (see `scripts/data/qul/README.md`) | QUL resources are shared for use in Quran apps; keep the attribution and check QUL's current terms before publishing. Our `scripts/build-layouts.mjs` maps them onto the verified text and fails the build if any word is missing, duplicated or out of order. The 16-line pages are shown in Uthmani script, with the Indo-Pak print's line and page breaks. |
| Tafheem-ul-Quran (Urdu and English) — translation notes and surah introductions by Sayyid Abul Aʿla Maududi | Downloaded on demand from the [Quran.com API](https://api-docs.quran.foundation) (resources 97 and 95, `foot_notes`, `chapters/{n}/info`) and cached on the device; nothing is bundled | Tafheem-ul-Quran is copyrighted (Islamic Publications, Lahore; English: The Islamic Foundation). The public Quran.com API is provided by the Quran Foundation under its own terms. **Before publishing**, confirm that your use is allowed (or apply for an API client and permission), or switch the source in `src/services/tafsir.ts`. |
| Recitations (12 reciters) | Streamed from [EveryAyah.com](https://everyayah.com) with [Islamic Network CDN](https://alquran.cloud) as a fallback | Recordings belong to their respective owners; the app streams them from the public services and caches only what the user downloads. |

> **Before publishing on a store**, confirm you may redistribute the two translations. `quran-json` is now deprecated, and its maintainer notes that its translations ship without redistribution rights; Tanzil's terms also require permission for commercial use. Either obtain permission from the copyright holders (Saheeh International / Dar Abul-Qasim; the Islamic Publications rights holder for Tafheem-ul-Quran), or swap in translations you are licensed to use: `scripts/build-quran-db.mjs` accepts any verse-aligned translation, and the app switches to Arabic-only automatically if a column is empty. The Arabic Quran text itself is not affected.

## Hadith, adhkar and duas

- 53 hadith from Sahih al-Bukhari, Sahih Muslim and Jamiʿ at-Tirmidhi. Every Arabic text was matched letter-by-letter (≥ 97 % coverage) against the source collections by `scripts/build-content.mjs`; references and gradings are shown in the app.
- 54 adhkar and 75 duas following *Ḥiṣn al-Muslim* and the hadith collections it cites. Only narrations graded *sahih* or *hasan* were kept (items graded weak by al-Albani were removed). Qurʾanic adhkar are taken directly from the Mushaf text above.
- English and Urdu translations, transliterations and short virtue notes for hadith, adhkar and duas were written for this project.

## Data

- Recitation checking uses each phone's own speech recogniser through [`expo-speech-recognition`](https://github.com/jamsch/expo-speech-recognition) (MIT); verse images are captured with [`react-native-view-shot`](https://github.com/gre/react-native-view-shot) (MIT); PDF pages are drawn by the platform (Android `PdfRenderer`, iOS Core Graphics) through the app's own module in `modules/rafiq-pdf`.
- Line widths used to size Mushaf pages are measured at build time with [HarfBuzz](https://harfbuzz.github.io) (`harfbuzzjs`, MIT) — `scripts/measure-lines.mjs`.
- Offline city list: [`city-timezones`](https://github.com/kevinroberts/city-timezones) (MIT).
- Prayer-time calculation: [`adhan`](https://github.com/batoulapps/adhan-js) (MIT).
- Hijri (Umm al-Qura) conversion: [`hijri-converter`](https://www.npmjs.com/package/hijri-converter) (MIT).

## Fonts and icons

- Amiri Quran, Noto Naskh Arabic, Noto Nastaliq Urdu and Plus Jakarta Sans — SIL Open Font License 1.1 (via `@expo-google-fonts`).
- Material Design Icons (Pictogrammers) via `@expo/vector-icons` — Apache 2.0.

## Libraries

React Native, Expo and the other npm dependencies listed in `package.json`, each under its own licence (predominantly MIT).
