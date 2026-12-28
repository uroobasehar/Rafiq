# Rafeeq — Muslim Daily Companion (رفیق)

<img src="docs/screenshots/logo.png" alt="Rafeeq logo: رفیق in Nastaliq inside a gold eight-pointed star" width="96" align="right">

A complete, offline-first Muslim companion app for **Android and iOS**, built with React Native (Expo SDK 58, New Architecture). English, Arabic and Urdu, with full right-to-left layouts.

| | | | |
|---|---|---|---|
| ![Home](docs/screenshots/home.jpg) | ![Azan](docs/screenshots/azan.jpg) | ![15-line Mushaf with ruku and quarter signs](docs/screenshots/mushaf.jpg) | ![16-line Mushaf](docs/screenshots/mushaf-16-line.jpg) |
| ![Planner with khatm plan](docs/screenshots/progress.jpg) | ![Routine & habits](docs/screenshots/routine.jpg) | ![Finish-the-Quran plan](docs/screenshots/khatm.jpg) | ![Colour schemes](docs/screenshots/themes.jpg) |
| ![Hifz: today's sabaq, sabqi and manzil](docs/screenshots/hifz.jpg) | ![Hifz test with hidden text](docs/screenshots/hifz-test.jpg) | ![Ayah as a status image](docs/screenshots/share-ayah-image.jpg) | ![Sapphire, dark](docs/screenshots/home-sapphire-dark.jpg) |
| ![Arabic](docs/screenshots/home-ar.jpg) | ![Urdu, dark](docs/screenshots/home-ur-dark.jpg) | ![Adhkar](docs/screenshots/adhkar.jpg) | ![Prayer](docs/screenshots/prayer.jpg) |
| ![Surah plan: al-Mulk in Ramadan](docs/screenshots/hifz-surah-plan.jpg) | ![Check my reading](docs/screenshots/reading-check.jpg) | ![Rafeeq's built-in 16-line PDF Mushaf](docs/screenshots/pdf-mushaf.jpg) | ![Nafl prayers with reminders](docs/screenshots/prayer-nafl.jpg) |
| ![Today at a glance](docs/screenshots/progress-today.jpg) | ![The year in colour](docs/screenshots/progress-year.jpg) | ![15 / 16 / PDF tabs](docs/screenshots/mushaf-tabs.jpg) | ![About and dedication](docs/screenshots/about.jpg) |

*Screenshots are from the web preview; on Android the app uses the same layouts with native fonts and controls.*

## Features

**Dashboard** – next prayer with live countdown and progress, Hijri + Gregorian dates, one-tap prayer tracking, quick tools, Ramadan countdown, Ayah and Hadith of the day (reference, EN | UR switch, share as image or text — all in one row on top of each card), today's goals with tick-off and +1 buttons, upcoming Islamic dates.

**Tabs** – Home · Prayer · Quran · **Hifz** · Progress · More.

**Themes** – eight colour schemes (Royal purple and gold — the default — Emerald, Turquoise, Sapphire, Amethyst, Rose, Desert, Midnight), each with its own light and dark palette, plus System / Light / Dark. Every palette is tested for readable (WCAG AA) contrast. Widgets follow the chosen scheme.

**Prayer times** – computed on the device with [adhan](https://github.com/batoulapps/adhan-js) (no network): GPS or 7,000+ offline cities, 16 calculation methods, Hanafi/majority Asr, high-latitude rules, per-prayer minute adjustments, Imsak, midnight, weekly table, and the nafl prayers — **Tahajjud** (last third of the night until Fajr), **Ishraq**, **Chasht (Duha)** and **Awwabin** (after Maghrib until Isha) — each with a one-tap reminder. The locally customary method is chosen automatically from the country.

**Azan & reminders** – per-prayer mode (Azan / tone / vibrate / off), pre-prayer reminders, separate Fajr voice, original Azan-alert tones (licensed muezzin recordings can be dropped in at build time — see `assets/sounds/adhan/README.md`), exact alarms with an optional strict alarm-clock mode, "I have prayed" and snooze actions, a full-screen Azan screen. Alerts are planned 7 days ahead (4 on iOS) and re-planned on launch, on settings changes and by a battery-friendly background task.

**Habit companion (routine planner)** – a daily routine grouped into morning, daytime, evening and night, with ready-made habits you can switch on or off:
- five daily prayers (tracked from the prayer log), Tahajjud, Ishraq and Chasht (with reminders at the right time: last third of the night, 20 min after sunrise, mid-morning);
- Surah Yasin in the morning, Surah al-Mulk at night, Surah al-Waqiah in the evening, Surah al-Kahf on Fridays — ticked automatically when you reach the last verse in the reader;
- **Surah al-Baqarah in 1, 3, 5, 7… days** — Rafeeq shows exactly which pages to read today for your chosen Mushaf, and ticks them off as you read;
- morning and evening adhkar (ticked when you finish them, with notification reminders), daily Quran pages, dhikr count, charity, Monday/Thursday fasts, the white-day fasts (monthly);
- 16 one-tap Sunnah suggestions (Awwabin, Witr, as-Sajdah before sleep, istighfar, durood, sleep adhkar, Shawwal fasts, a juz a week, two khatms a year…) and unlimited custom habits with daily, weekly, monthly or yearly targets;
- reminders by clock time or relative to a prayer ("20 min after Fajr", "30 min after Isha");
- per-habit streaks, 30-day consistency and a 12-month heatmap; prayer tracking, 23 achievement badges, weekly charts, monthly report;
- **progress in colour** for a day, week, month or year: every day is coloured red → orange → yellow → green by how much of its prayers and goals got done (grey when nothing was logged), with "today at a glance" tiles, a yearly view of twelve month grids, monthly averages, and weekly, monthly and yearly goals set right from each view.

**Hifz (memorisation) with voice checking** – its own tab. Works offline: if the connection drops, Rafeeq switches to the phone's own speech recogniser (download the Arabic model once from the Hifz tab), and tap-to-mark needs nothing at all. Recite from memory and Rafeeq follows along word by word with the phone's speech recogniser: the text stays hidden until each word is recited, wrong words turn red (showing what was heard), skipped words orange, extra words are flagged, while going back over a phrase, a basmala, spelled-out opening letters (ألف لام ميم) and the recogniser splitting or joining words are not counted against you. The Uthmani text is compared through the Tanzil standard spelling, word for word, so spelling conventions aren't mistaken for errors. The daily plan follows the madrasa method:
- **Sabaq** – today's new lesson in lines, verses or pages (from An-Nas backwards or from any surah forwards); pass it to add it to your hifz;
- **Sabqi** – the most recently memorised pages, revised daily;
- **Manzil** – everything older in a rotating cycle (¼, ½, 1 or 2 juz a day), oldest and weakest pages first.
- **Surah plans** – memorise a single surah at your own pace alongside (or instead of) the main plan: a number of verses a day, or "finish by a date" where the daily amount adapts if you miss a day — e.g. *one verse of al-Mulk a day through Ramadan* is one tap. Each plan can revise the verses already learnt and has its own reminder.
Hidden words are covered by solid blocks (white in light mode, black in dark mode) that fade away as each word is recited. Also: tap-to-mark testing for a teacher (or without speech recognition), "heard by teacher" self-assessment, marking what you already know by surah or juz, a 30-juz map, verses memorised per month, streak, estimated completion date, session history and your most-missed words. It checks words, not vowels or tajweed.

**Finish-the-Quran plan (khatm)** – pick a date (7 / 30 days, 2–6 months, a year, by the end of Ramadan, or any number of days) and where you are starting. Rafeeq tells you today's pages ("pages 122–142"), counts pages read in the app automatically, lets you log reading from a printed Mushaf (+1 / +5 pages, or "I've finished up to page N"), shows whether you are ahead, on track or behind, and raises or lowers the daily target so you still finish on time. It works in either Mushaf layout.

**Quran** – verified Uthmani (KFGQPC Hafs) text of all 6,236 verses in a bundled SQLite database, and three ways to read the Mushaf, switched with tabs at the top of the Mushaf (or from the Quran tab):
- **15 lines · Madani** (King Fahd Complex print, 604 pages);
- **16 lines · Indo-Pak** (Taj Company print, 548 pages);
- **PDF** – Rafeeq's own 16-line PDF Mushaf, built into the app (see below), or a scanned PDF you added.

Each page is framed like a printed Indo-Pak copy — a patterned border band carrying the para name, page number and surah in cartouches and the manzil at the foot, a double-ruled text frame and, on the 16-line pages, ruled lines. Pages are drawn line by line exactly as printed, with every line measured against the real fonts at build time so it fits the screen without clipping, and the printed division signs in small boxes on the border band, outside the text: ع ruku endings (with the ruku's number and length, Indo-Pak style), the quarters of each juz by name — **الربع، النصف، الثلٰثة** (rubʿ, nisf, thuluth) — plus the remaining ۞ hizb quarters on the Madani pages, juz, manzil and sajdah.

**Tajweed colours** (Mushaf and verse reader): Indo-Pak 7 colours, 16-line 4 colours, or Arabic madd lengths, each following a printed colour-coded mushaf's legend, with a legend under the page — computed at build time, offline. Each coloured word is drawn whole with the colour laid over its letters, so words stay joined and lines keep exactly the width they have without colours (letter positions measured at build time with HarfBuzz, `scripts/measure-tajweed.mjs`). A **Tajweed rules** page (More) explains every colour with a real example.

Verse-by-verse reader with Saheeh International (English) and Maududi (Urdu) translations and a compact **EN | UR** switch in the header (also in the Mushaf verse sheet); Surah/Juz/bookmark navigation; Arabic + translation search; KFGQPC Hafs or Amiri Quran fonts; reading progress and khatm tracking per layout. Works fully offline.

**Check my reading** – in the verse reader (or from any verse in the Mushaf), recite a verse, five verses, a ruku or a surah aloud and each word is marked as in hifz mode, with the text visible: green when read correctly, red when a different word was heard, orange when skipped, and a play button next to each mistake to hear the verse recited. It checks words, not tajweed rules.

**PDF Mushaf** – the app includes **Rafeeq's own 16-line PDF Mushaf**, 548 pages that follow the Taj Company 16-line page and line breaks (so page *n* matches a Taj print), typeset from the verified text in an Indo-Pak style — olive border band with para/page/surah cartouches, double-ruled frame, ruled lines, surah headings and margin signs in boxes on the border — nothing to download, works offline (`scripts/build-pdf-mushaf.mjs`). You can also add your own PDF — from the **＋ button in the PDF reader** or Settings → PDF Mushaf — e.g. a Taj Company copy you have or download one from a link, set which page shows Al-Fatihah, and surah/juz navigation, last-read and khatm tracking work with it. Pages render natively (Android PdfRenderer / iOS Core Graphics) with zoom and a dim mode. No publisher's scans are included.

**Tafsir: Tafheem-ul-Quran** – Sayyid Abul Aʿla Maududi's explanatory notes in Urdu and English, plus his introduction to each surah (background, period of revelation, themes). Open it from any verse, the reader header or the Mushaf. Each surah downloads once from the Quran.com API and is then available offline — or download all 114 surahs at once from **More → Offline**.

**Recitation** – 12 reciters, verse-level highlighting and auto-scroll, play from any verse, repeat each verse up to 10×, loop a range for memorisation, speed control, lock-screen controls, background playback, and **offline recitations**: download a surah, the popular surahs, Juz ʿAmma or the whole Quran for any reciter while online, then listen without internet (Settings → Quran → Offline recitations, or the More tab).

**Lock screen** – an optional **verse on the lock-screen wallpaper** (Android, renewed each hour; the home screen keeps its own), **Prayer times on the lock screen** (a quiet notification with the next prayer and today's times that updates itself at each prayer) and an *Hourly Ayah* notification. Both show on every phone's lock screen. Most phones only list their own apps' widgets on the lock screen; on Samsung, Good Lock → LockStar adds Rafeeq's **Ayah card** there (steps on the Widgets page), and Android 16 phones with lock-screen widgets can add it directly.

**Daily guidance** – Ayah of the day (share it as a picture for a WhatsApp status: 9:16, 4:5 or square, four designs, with or without translation), 53 authentic hadith (Arabic matched letter-by-letter against the source collections, with references and grades), daily reminders, all on configurable notification schedules.

**Tools** – Qibla compass, Tasbeeh with presets and custom dhikr, morning / evening / after-prayer / sleep / waking adhkar (54 items, sahih or hasan only), 75 categorised duas with search.

**Qaza prayers** – what is owed for each prayer (prayers marked Missed in the log plus earlier years added by hand), ticked off as each is made up, with an estimate of when it will be done and an optional reminder after Isha.

**My fasts** – Ramadan make-up days (from the Ramadan log plus earlier years), vows with a *waiting for the condition* state, expiations and other fasts, each ticked off as it is kept; reminders the evening before Tasu'a and Ashura, Arafah, the six of Shawwal and the first of Dhul Hijjah (never on Eid or the days of tashreeq).

**Calendar & Ramadan** – Umm al-Qura Hijri calendar with ±2-day moon-sighting adjustment, white days, important Islamic dates, Ramadan countdown, Sehri/Iftar countdown and timetable, fasting tracker with qada balance.

**Android widgets** – Prayer times, Next prayer countdown, Daily Ayah, Hourly Ayah, Today's goals, and the **Ayah card** for the lock screen (a whole verse in the Hafs script with its English or Urdu translation, readable without unlocking, new every hour or once a day, its height chosen in a setup screen when it is added; on Samsung it goes on the lock screen and Always On Display through Good Lock → LockStar); refreshed by the app, the system and the background task.

**For sisters** – asked once at setup (brother / sister / not now). Period tracking with one-tap start and end, history and averages; on those days prayers are kept as *excused*, streaks pause, the Azan can stay quiet, Ramadan fasts are marked for qada, a reminder comes when the period should end, and a rest-day card suggests acts of worship that are still open (dhikr, dua, listening to the Quran, durood, istighfar…). Stored only on the phone.

**Remind a friend** – ready messages (Fajr, Jumuʿah, Quran, adhkar, fasting, Tahajjud, khatm together, dua) in three languages, sent by you through WhatsApp or any app, with saved friends and weekly nudges.

**Profile & backup** – your name in the greeting, a backup file to restore on any phone, and optional **Google sign-in with an online backup** in your own Firebase project ([docs/GOOGLE_SIGN_IN.md](docs/GOOGLE_SIGN_IN.md)); hidden until configured.

**Accessibility** – English, Arabic and Urdu with right-to-left layouts, app-wide text scaling plus separate Arabic and translation sizes, screen-reader labels, large touch targets, responsive on phones and tablets.

**About** – Rafeeq's goal is to help you memorise the Quran and build a steady routine and discipline for the Quran and your prayers. It is made for the Isal-e-Thawab of Abdul Hameed Khan — please remember him in your duas.

**Privacy** – no account needed, no analytics, no tracking. Everything is stored on the device (an online backup only if you sign in and tap Back up). Policy: [docs/PRIVACY.md](docs/PRIVACY.md). Location is used only on the device and only while the app is in use. The only network use is recitation audio and Tafheem notes — and both can be downloaded once (More → Offline) and used without internet. Ads are **off** by default and the AdMob SDK is not even compiled in unless you enable it.

## Architecture (MVVM, offline-first)

The requested Android-native concepts map onto their React Native equivalents:

| Requested | In this project |
|---|---|
| Room database | `expo-sqlite` with versioned migrations (`src/data/db/database.ts`) and repository/DAO modules (`src/data/repositories/*`). The Quran ships as a read-only pre-built database. |
| ViewModel | `src/viewmodels/*` hooks (`usePrayerTimes`, `useDashboard`, `useAsync`) that expose screen state, plus `actions.ts` for writes. |
| LiveData | Zustand stores (`settingsStore`, `useDataVersion`): any write bumps a version and every bound view model re-queries. |
| Model | Pure, unit-tested domain logic in `src/core/*` (prayer, Hijri, Qibla, streaks, achievements). |
| Background services | `expo-background-task` (WorkManager / BGTaskScheduler) every ~6 h, or hourly while the Hourly Ayah is on; exact alarms for the alerts themselves. |
| Secure APIs | No backend and no API keys. The only network calls are HTTPS downloads of recitation audio and Tafheem notes. |

```
src/
  app/            screens (expo-router; tabs, Quran reader, Mushaf, tools, settings, onboarding)
  components/     design system (ui/), Islamic text components, prayer tracker, audio bar
  core/           pure domain logic: prayer, Hijri, Qibla, planner & khatm maths, Mushaf line layout and signs, hifz plan and recitation matching (no React, fully tested)
  data/           SQLite, repositories, verified content JSON
  viewmodels/     screen state + actions
  services/       notifications, audio, location, background task, ads, widget snapshot
  widgets/        Android home-screen widgets
  i18n/           en / ar / ur dictionaries (type-checked to have identical keys)
  theme/          tokens, colour schemes, fonts, theme provider
scripts/          data builders (Quran DB, division signs, Tanzil text, Mushaf layouts and line measurement, content verification, cities), asset generators, build helper
modules/rafiq-pdf/ the app's own native module that renders PDF pages (Kotlin + Swift)
__tests__/        Jest tests
```

## Getting started

**New to this? Follow [docs/GETTING_STARTED.md](docs/GETTING_STARTED.md)** — a step-by-step guide for Windows (and macOS) with VS Code: installing the tools, running the app on your phone, building an APK on your computer or on GitHub, and installing it.

Quick version (Node 22 LTS, JDK 17 and the Android SDK installed):

```bash
npm ci
npm run typecheck && npm run lint && npm test
npx expo run:android        # build and run on a phone/emulator (development build)
npm run apk:release         # → android/app/build/outputs/apk/release/app-release.apk
npm run aab:release         # → android/app/build/outputs/bundle/release/app-release.aab
```

This app uses native modules (widgets, exact alarms, SQLite), so it runs as a development or release build rather than in Expo Go.

Every push to `main` builds an APK and AAB on GitHub Actions (download them from the run's *Artifacts*); pushing a tag such as `v1.1.0` also publishes them on the repository's *Releases* page. Store builds and signing are in **[docs/BUILD.md](docs/BUILD.md)**; everything for the first Google Play upload (listing texts, graphics, form answers, step-by-step checklist) is in **[play-store/](play-store/README.md)**.

## Optional AdMob

Build with `EXPO_PUBLIC_ADS_ENABLED=true` (plus your `ADMOB_ANDROID_APP_ID` / `EXPO_PUBLIC_ADMOB_BANNER_ANDROID`, see `.env.example`). Consent is gathered with Google UMP first, ads are family-safe and non-personalised until consent, users can turn them off in Settings, and banners never appear on Quran, prayer, adhkar or Qibla screens. Without the flag the SDK is excluded from the build entirely.

## Tests

`npm test` runs 210 tests in 23 suites covering prayer times (checked against published timetables to within 2 minutes), every calculation method, high latitudes, Hijri conversion and Ramadan dates, Qibla bearings, DST-safe time-zone maths, streaks and badges, the notification planner, offline city search, translation completeness (keys and placeholders in all three languages), content integrity (every Quranic excerpt matches the Mushaf text verbatim; every hadith and dhikr has a source and grade), both Mushaf layouts (every page of each layout reproduces all 6,236 verses exactly once and no line overflows a 320-px screen), the habit planner over a real SQLite database (automatic tracking, Baqarah plan pages, khatm targets, monthly goals, prayer-relative reminders), Tafheem download/caching, colour-scheme contrast, the hifz checker (perfect recitations of every verse of the Quran come out all-correct; skipped, wrong and extra words are caught; live tracking), the hifz plan over a real database, every Mushaf margin sign on both layouts (including the rubʿ / nisf / thuluth of all 30 juz), the PDF page mapping and the built-in PDF (one page per Mushaf page), surah plans (Ramadan pacing, missed days, rest days), the day-score colours, the nafl prayer windows, tajweed colours (every stored run lies on whole letters of its verse, and every Mushaf word finds its place in its verse) and the lock-screen prayer card.

## Content sources and licences

See [docs/CREDITS.md](docs/CREDITS.md). In short: Quran text and font from the King Fahd Glorious Quran Printing Complex; Mushaf line layouts from Quranic Universal Library (Tarteel AI); Tanzil Simple text (for the hifz checker) and division metadata; Tafheem-ul-Quran via the Quran.com API; translations via Tanzil — confirm redistribution rights for the translations and the tafsir before publishing (see the notes there); hadith verified against the standard collections, fonts under the SIL Open Font License, audio streamed from EveryAyah / Islamic Network.

## Licence

The app's source code is MIT-licensed (see `LICENSE`). Bundled third-party content keeps its own licence (see `docs/CREDITS.md`).
