# Changelog

## 1.0.0

- Buzz a friend: link with a friend by a joint code (one week to join) and send a routine buzz for tahajjud, fajr, adhkar or Quran. The friend's phone gets a notification in their language. Needs the Google sign-in build and the Firebase setup in docs/BUZZ.md.
- Hifz: a word said in place of the verse's word is now a minor tajweed-category slip, as are letters said from the wrong place. Neither counts against memorisation; skipped words still do.
- Share images (Ayah and hadith) show Rafeeq.
- Version 1.0.0 is the first Play Store release. Older versions are kept on the archive/1.6.3 branch.

## 1.6.3 — 28 December 2026

**New**
- **Qaza prayers** (Prayer tab and More → Plan & track): what is owed for each prayer — the prayers marked Missed in your log plus earlier years you add (by days, months or lunar years) — with a tick for each one made up, undo, a recent list, Witr counted with Isha (can be turned off), an estimate of when you will finish at 1–10 a day, and an optional reminder after Isha. Prayers marked Made up (qada) on their day and period days are never owed.
- **Ayah card setup**: when you add the card, a setup screen asks for its translation (English or Urdu), whether the verse changes every hour or once a day, and its height (the whole widget, or small to extra large). The card always spans the widget's full width. The same options are on the Widgets page; touch and hold the card to change them later.
- **Tajweed letters in hifz and the reading check**: a letter said from the wrong place — a heavy letter said light (ص as س, ط as ت, ق as ك…), a light one made heavy, ع dropped, ح as ه, ث as س — is marked in its own colour, explained when tapped and listed in the result with a play button. The phone cannot hear vowels, madd lengths or ghunnah, and recognisers often write the word they expect, so this catches what they do hear.

**Changed**
- **Adhkar cards**: the tap counter is now a ring at the end of the card's actions that fills as you count, with the count still to go in its middle (a tick when done); the remembrance's number sits on a gold eight-pointed star.

## 1.6.2 — 28 December 2026

**New**
- **Ayah card for the lock screen** (Android widget): a whole verse in the Mushaf's Hafs script with its translation — English, or Urdu in Nastaliq, chosen on the Widgets page — on a dark card that reads over any wallpaper, so you can read it without unlocking. It changes every hour and only ever shows a verse that fits the card whole (never cut off with "…"); tap it to open the verse. On Samsung Galaxy phones add it to the lock screen and Always On Display with Samsung's free Good Lock → LockStar (steps and a Get Good Lock button on the Widgets page); on Android 16 phones that allow lock-screen widgets, add it straight from the lock screen; it works on the home screen too. The verse wallpaper uses the same translation.

**Fixed**
- **Bismillah readable in every surah heading on Android**: Android's shrink-to-fit counted the line height against the cartouche's border and drew the Bismillah as a speck. It is now sized from its measured width — 24–26 in the reader (was 21, and shrunk), and the page's own text size inside the 16-line title bands — with the name and count boxes worked out the same way, so nothing is cut off.
- **Mushaf pages keep their layout with a larger system font size**: the page text, title bands and margin signs no longer grow with Android's font-size setting (which pushed words past the margin); use the Mushaf's own text size instead.
- **No more tiny text anywhere**: every text that shrinks to fit now stops at 60 % of its size (Android's own floor is 4 dp); the Naskh texts in the title bands keep room for their marks.

## 1.6.1 — 27 December 2026

- **Surah headings as in printed Indo-Pak copies**: al-Fatihah and at-Tawbah show the name in the centre of the title bar (ayah count right, ruku count left); al-Baqarah does too, with its Bismillah as a text line below; every other surah printed with its Bismillah on the heading line has the name on the right, the Bismillah in the centre and the counts on the left. Surahs whose Bismillah has a line of its own in the layout (most of the 15-line Madani pages) follow al-Baqarah's form. The same in the verse reader and the built-in PDF; the boxes read right to left in every app language.
- **The first word of each para** (2–30) is set in bold in the Mushaf and the built-in PDF.
- **My cycle**: the start and end are chosen as "before Fajr", "after Fajr" … "after Isha"; prayers after the end that day can be ticked as usual. An end earlier than the start on the same day can't be saved. Home and the Prayer tab update at once.

## 1.6.0 — 27 December 2026

**New**
- **My fasts** (More → Plan & track, and from the Ramadan page): what you still owe at a glance — Ramadan make-up days (counted from the Ramadan log, plus earlier years you add), vows ("if my PhD completes I will fast two days", with a *waiting for the condition* state), expiations and any other fast. Tick each one off with **Kept one today**; it also goes on the fasting calendar.
- **Reminders the evening before special fasts**: Tasu'a and Ashura, the day of Arafah, the six of Shawwal and the first of Dhul Hijjah, with an optional word about the fasts you owe. No fasting reminders on Eid or the days of tashreeq (Monday/Thursday reminders used to ignore them).
- **Verse on the lock-screen wallpaper** (Android, optional): the verse of the hour drawn as the lock-screen picture, renewed each hour; the home screen keeps its own wallpaper. The hourly verse notification also explains how to show notification text on a Samsung lock screen.
- **Sunset time** on Home and in the Prayer tab.
- **Separate EN | UR on every card**: the ayah and hadith cards on Home, each hadith and each dua switch on their own; the share-as-image page opens in the card's language. A default for all cards is in Settings → Quran → Translation on cards, and at the top of the Hadith page.
- **Period start and end prayers**: when a period starts or ends you choose the prayer ("not praying from Asr", "praying again from Dhuhr"); only the prayers in between are excused.

**Fixed and improved**
- **Tajweed colours keep the text exactly as without colours**: each coloured word is drawn whole and the colour laid over its letters, so lines no longer grow past the margin and letters stay joined (positions measured at build time with the same shaper Android uses).
- **Bismillah readable in every surah heading**: in its own cartouche under the title band at almost the text's size where the Mushaf prints it on its own line (15-line pages, reader, built-in PDF), and much larger inside the band where the 16-line print puts it on the heading line. Al-Fatihah's band no longer repeats its name in the centre.
- **Prayer checkboxes** respond on the first tap and never tick a neighbour: the tick shows at once while it is saved, and a day's ticks are never shown on another day.
- **Rest days**: excused prayers show the flower on Home and in the Prayer tab and can't be ticked by mistake.
- **Hifz offline**: where the phone can't download Arabic from inside the app (many Samsung phones), Rafeeq explains how to add it in Google's speech settings and opens them.
- "Home-screen widgets" is now just **Widgets**.

## 1.5.0 — 27 December 2026

**Renamed and redesigned**
- **Rafiq is now Rafeeq** everywhere, with a new app ID (`app.rafeeq.companion`) ready for Google Play. It installs as a new app: uninstall the old Rafiq test build.
- New **Royal** colour scheme — deep purple with gold — is the default (the other seven schemes are still in Settings), with a new logo: a gold eight-pointed star, a purple medallion with a beaded gold ring and رفیق in cream Nastaliq.

**New**
- **Tajweed rules** page (More → Worship): every colour of each legend with its rule explained in English, Urdu and Arabic and a real coloured example from Juz ʿAmma; one tap to use that legend.
- **Sisters**: setup now asks once whether you are a brother or sister (change it in More → Profile & backup). Sisters get **period tracking** — start/end with one tap, history and averages, an estimate of the next period — and on those days prayers are kept as **excused** (not missed), streaks pause instead of breaking, the day's score counts only other goals, the Azan can stay quiet, Ramadan fasts are marked for qada, and a reminder comes when the period is expected to end. A **rest-day card** on Home and seven acts to stay close to Allah (dhikr, dua, listening to the Quran, durood, istighfar, learning, charity).
- **Remind a friend**: eight ready messages (Fajr, Jumuʿah and al-Kahf, Quran today, adhkar, Sunnah fast, Tahajjud, khatm together, dua request) in English, Urdu or Arabic, sent through WhatsApp or any app; save friends and set **weekly nudges** that remind you to send them.
- **Profile & backup**: your name (shown in the Home greeting), a backup file to save anywhere and restore on any phone, and **Google sign-in with an online backup** — switched on by adding a Firebase configuration to the build (see docs/GOOGLE_SIGN_IN.md); hidden until then.
- **Home-screen widgets** and **Privacy** pages (they used to open About by mistake).
- **On-time checkbox** on every prayer row; the current prayer's row is highlighted.
- **Play Store kit** in `play-store/`: listing texts in three languages, icon, feature graphic, screenshots, release notes and ready answers for data safety, content rating, permissions and the health declaration.

**Fixed and improved**
- **Cut-off Urdu text** (the greeting, page titles such as ترتیبات, captions): Nastaliq now gets room for its tall letters and the start and end of each line; checked on every screen at 360, 393 and 412 dp in all three languages and at 125% text size.
- **Surah title cards** in the 15 and 16-line Mushaf, the verse reader and the built-in PDF follow printed Indo-Pak copies: surah name and Makki/Madani on the right, the Bismillah in the centre cartouche, the ayah and ruku counts on the left — the same on every surah, with the Bismillah always inside the card.
- **Tajweed colours keep letters joined**: a coloured letter part now stays connected to the rest of the word instead of breaking it apart.
- **Home**: Continue reading comes right after the quick actions and the Ramadan countdown moves down; the daily reminder now comes before Today's progress, in a calmer card.
- **Adhkar and dua cards**: the tap counter, EN | UR switch, copy and share are in one row at the top; the source stays at the bottom.
- More tab grouped into Worship · Plan & track · Together & offline · App.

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
- **Hifz offline**: if the internet drops during a voice test, Rafeeq switches to the phone's own recogniser; the Hifz tab offers to download the phone's Arabic speech model, and tap-to-mark is always one tap away.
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
- Rafeeq's own 16-line PDF Mushaf, built into the app (548 pages following the Taj Company page breaks, typeset from the verified text).
- Juz quarters in the margin and page header: الربع، النصف، الثلٰثة.
- Nafl prayers on the Prayer tab — Tahajjud, Ishraq, Chasht and Awwabin — with their times and one-tap reminders (also in Settings → Notifications).
- Progress in colour: a day, week, month and year view where each day is coloured by how much was done; "today at a glance" tiles; a yearly view; weekly, monthly and yearly goals added straight from each view.
- Offline recitations: download surahs, Juz ʿAmma or the whole Quran for any reciter and listen without internet.
- New logo: رفیق in Nastaliq inside a gold eight-pointed star (app icon, adaptive and themed icons, splash, notification icon).
- About: Rafeeq's goal, and its dedication for the Isal-e-Thawab of Abdul Hameed Khan.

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
