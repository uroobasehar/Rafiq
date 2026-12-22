# Changelog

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
