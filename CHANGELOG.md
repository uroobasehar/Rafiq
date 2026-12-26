# Changelog

## 1.4.0 — 26 December 2026

**New**
- **Hifz tab**: hifz planning and testing now have their own tab in the bottom bar.
- **Tajweed colours** in the Mushaf (15 and 16 lines) and the verse reader, with three legends modelled on printed colour-coded mushafs: Indo-Pak 7 colours (qalqala, idgham, idgham meem saakin, ikhfa meem saakin, ikhfa, ghunna, qalb — with Urdu labels), 16-line 4 colours (tafkheem, qalqala, ghunna, ikhfa) and Arabic madd lengths. A legend appears under each page; colours are lightened on dark pages. Computed at build time, so they work offline.
- **Mushaf page like a printed Indo-Pak copy**: a patterned border band with the para name, page number and surah in cartouches, منزل at the foot, a double-ruled text frame, ruled lines on the 16-line pages, and the ع ruku, quarter, juz, manzil and sajdah signs in small boxes on the border band, outside the text.
- **Built-in PDF Mushaf redesigned** in the same Indo-Pak style (olive border band, cartouches, ruled lines, margin boxes). Phones that already opened the old one get the new pages automatically.
- **Add your own PDF** straight from the PDF reader's toolbar (as well as Settings → PDF Mushaf).
- **EN | UR switch** in the verse reader header and the Mushaf verse sheet.
- **Prayer times on the lock screen**: a quiet notification with the next prayer and today's five times that updates by itself — it shows on every phone's lock screen, including phones that don't allow other apps' lock-screen widgets.
- **Offline downloads** page (More → Offline): download all of Tafheem-ul-Quran (Urdu or English) in one go, plus recitations; it lists what already works offline.
- **Hifz offline**: if the internet drops during a voice test, Rafiq switches to the phone's own recogniser; the Hifz tab offers to download the phone's Arabic speech model, and tap-to-mark is always one tap away.
- Hadith page: share any hadith as an image (also from the Hadith of the day).

**Improved**
- Home: the Ayah and Hadith cards have a new design with the reference on the top left and EN/UR, image and share in one row on the top right; they now come before Today's progress; the repeated "Open progress" link is gone.
- Hadith, adhkar and dua cards follow the same design: actions on top, an ornament divider, the source in a footer row. The adhkar tap counter moved to the top of each card.
- Prayer tab: only the next prayer is coloured, with square edges; the current prayer shows a small "Now" label.
- Verse reader: actions sit in one row above the verse; division badges get their own row.
- More tab: Khatm planner instead of the duplicate Hifz tile; screen-reader labels for closing sheets are now translated.
- 210 tests (was 197), including tajweed alignment for every verse and every Mushaf word.

## 1.3.0 — 23 December 2026

**New**
- Surah plans in Hifz: memorise one surah at a set number of verses a day, or finish by a date with a daily amount that adapts (e.g. one verse of al-Mulk a day through Ramadan), with revision of the verses already learnt, rest days and a reminder. Works with or without the main sabaq/sabqi/manzil plan.
- Check my reading: recite in the verse reader or the Mushaf and each word is marked (green / red / orange) with the text visible; listen to any verse you misread.
- Mushaf tabs: 15 lines · 16 lines · PDF, switching in place on the same verse; the Quran tab can open any of the three.
- Rafiq's own 16-line PDF Mushaf, built into the app (548 pages following the Taj Company page breaks, typeset from the verified text).
- Juz quarters in the margin and page header: الربع، النصف، الثلٰثة.
- Nafl prayers on the Prayer tab — Tahajjud, Ishraq, Chasht and Awwabin — with their times and one-tap reminders (also in Settings → Notifications).
- Progress in colour: a day, week, month and year view where each day is coloured by how much was done; "today at a glance" tiles; a yearly view; weekly, monthly and yearly goals added straight from each view.
- Offline recitations: download surahs, Juz ʿAmma or the whole Quran for any reciter and listen without internet.
- New logo: رفیق in Nastaliq inside a gold eight-pointed star (app icon, adaptive and themed icons, splash, notification icon).
- About: Rafiq's goal, and its dedication for the Isal-e-Thawab of Abdul Hameed Khan.

**Improved**
- Hidden words in hifz tests are now fully covered by solid blocks (white or black) and fade in as they are recited.
- Home: tick goals off (or +1) right from today's progress, or open the progress page; switch the Ayah and Hadith of the day between English and Urdu; quick links fit on one line ("Adhkar").
- Settings: the "Open surahs in" switch no longer runs off the screen.
- 197 tests (was 180).

## 1.2.0 — 22 December 2026

**New**
- Hifz: a memorisation companion with sabaq (new lesson by lines, verses or pages; from An-Nas backwards or any surah forwards), sabqi (the latest pages, daily) and manzil (older pages in rotation, ¼–2 juz a day), reminders, and a journey screen (juz map, verses per month, streak, completion estimate, history, most-missed words).
- Voice checking: recite from memory and each word is marked as you go — hidden text revealed word by word, wrong words in red with what was heard, skipped words in orange, extra words flagged; repeats, a basmala, spelled-out opening letters and split/joined words are handled. Uses the phone's speech recogniser (optionally on-device only) and the Tanzil standard spelling for word-by-word matching. Tap-to-mark mode for teachers, and "heard by teacher" self-assessment.
- Mushaf margin signs: ع ruku endings with their number and length, ۞ hizb quarters, juz, manzil and sajdah, on both layouts; division badges in the verse reader; the hizb in the page header.
- PDF Mushaf: import a scanned Mushaf (e.g. Taj Company 16 lines) from the phone or a link, set its first page, and read it with surah/juz navigation, zoom, dimming, last-read and khatm tracking. Rendered by the app's own native module.
- Share any verse — including the Ayah of the day — as an image for a WhatsApp status (9:16), a post (4:5) or a square, in four designs.

**Improved**
- 180 tests (was 131), including a check that a perfect recitation of every verse of the Quran is matched without a single false mistake.


## 1.1.0 — 22 December 2026

**New**
- Seven colour schemes (Emerald, Turquoise, Sapphire, Amethyst, Rose, Desert, Midnight), each with light and dark palettes; widgets follow the scheme.
- Habit companion: a daily routine grouped by part of the day, with built-in habits you can switch on or off — Tahajjud, Ishraq, Chasht, Surah Yasin (morning), al-Mulk (night), al-Waqiah (evening), al-Kahf (Friday), morning and evening adhkar as separate habits, white-day fasts (monthly) — plus 16 one-tap Sunnah suggestions and custom habits with daily, weekly, monthly or yearly targets.
- Reminders relative to prayer times ("20 min after Fajr"), resolved every day from the computed times; habits already done today aren't reminded.
- Surah al-Baqarah (or any surah) every N days, with today's exact pages for the chosen Mushaf.
- Finish-the-Quran plan: choose an end date and starting page; daily target that adapts, automatic tracking of in-app reading, manual logging for a printed Mushaf, ahead / on track / behind.
- Per-habit streaks, 30-day consistency and a 12-month heatmap.
- 16-line Indo-Pak (Taj Company, 548 pages) Mushaf layout alongside the 15-line Madani layout, selectable in Settings → Quran. Both layouts are drawn line by line, with line widths measured against the real fonts so lines never clip.
- Tafheem-ul-Quran by Sayyid Abul Aʿla Maududi (Urdu and English): explanatory notes for each verse and the introduction to each surah, downloaded once per surah and kept offline.
- Hourly Ayah: a quiet lock-screen notification with a verse and translation that changes every hour, and an Hourly Ayah widget (lock screen on Android 16 QPR2+, home screen elsewhere).
- Ishraq and Chasht times on the Prayer tab.

**Improved**
- Cross-platform `npm run apk:release` / `aab:release` (works in Windows cmd and PowerShell).
- GitHub Actions builds on every push to `main` and publishes releases for `v*` tags.
- Gradle gets 4 GB of memory for release builds.
- 131 tests (was 63), including end-to-end planner tests on a real SQLite database and full checks of both Mushaf layouts.
- Step-by-step setup guide: `docs/GETTING_STARTED.md`.

## 1.0.0 — 21 December 2026

First release.
