# Privacy Policy — Rafeeq: Muslim Daily Companion

_Last updated: 27 December 2026_

This policy covers the Rafeeq app (Android package `app.rafeeq.companion`). The same information is in the app under **More → Privacy**, in English, Urdu and Arabic.

Rafeeq is designed so that your worship data stays with you.

## What the app stores

Your prayer log, routine and habits, khatm plans, hifz progress and test results, Quran reading progress and bookmarks, tasbeeh counts, fasting and charity records, achievements, settings, your name and profile (if you enter them), the friends you save for reminders and — for sisters who use it — period dates are stored **only on your device**, in the app's private storage. They are not uploaded anywhere unless you make a backup (below). Uninstalling the app or using **Settings → Reset my data** deletes them.

## Period tracking (optional, for sisters)

If you choose "Sister" in your profile and mark period days, the dates are kept on your phone and used only to show those days' prayers as excused, pause streaks, keep the Azan quiet if you choose, and estimate when the next period may start from your own past dates. The estimate is not medical advice. The dates are never sent anywhere, except inside a backup that you choose to make.

## Friend reminders

Reminders to friends are sent **by you**, through WhatsApp, SMS or another app you pick: Rafeeq opens that app with the message ready, and you press send. Rafeeq does not read your contacts. The names and phone numbers you type in are kept only on this phone.

## Backups

- **Backup file**: "Save backup" creates a file with your data that you save or send wherever you choose (for example Google Drive or WhatsApp). Rafeeq does not upload it anywhere itself. Anyone with the file can read it, so keep it private.
- **Google sign-in (optional, only in builds where it is turned on)**: if you sign in with Google, your name, e-mail address, account ID and — when you tap "Back up now" — a backup of your app data (the same contents as the backup file, including period dates if you use that feature) are stored in Rafeeq's Firebase project (Google Cloud Firestore), encrypted in transit. Security rules let only your own account read or write your backup. It is used only to restore your data on this or another phone; it is never shared, sold or analysed. Downloaded audio, PDFs and tafsir are not uploaded.

## Location

If you choose "Use my current location", the app reads your approximate or precise location **while you are using it** to calculate prayer times and the Qibla direction. The coordinates are saved on your device. The city name is looked up in an offline list built into the app, so your location is never sent to a server. The app never requests background location. You can instead pick a city manually and deny the location permission.

## Microphone

The microphone is used only while you test your memorisation with voice checking in Hifz, and only after you allow it. Nothing is recorded or stored; see "Network use" for where the speech is turned into text. You can always test by tapping instead.

## Notifications and alarms

Azan alerts, habit reminders and the optional Hourly Ayah on the lock screen are created locally on your device. No push service or server is involved. The Hourly Ayah notification is visible on the lock screen by design; switch it off in Settings → Notifications if you prefer.

## Network use

The app works offline. It connects to the internet only to:

- stream or download Quran recitations that you play or download (from everyayah.com and cdn.islamic.network; these services receive a normal web request, which includes your IP address);
- when you use voice checking in Hifz, send your recitation to the phone's own speech service (Google's on Android, Apple's on iPhone) to be turned into text. With "Recognise speech on this phone only" and the offline Arabic model installed, the audio never leaves the phone. Rafeeq itself records nothing, keeps no audio and compares the text with the Quran on the phone; only the words you got wrong are saved, on the phone, for your hifz history;
- download a PDF Mushaf from a link you enter (only that link is contacted);
- download Tafheem-ul-Quran notes for a surah the first time you open its tafsir (from api.quran.com; the request contains only the surah number and language, plus your IP address as with any web request). They are then kept on your device; Settings → Quran → Tafsir lets you delete them;
- show ads, **only** in builds where the developer enabled ads (see below).

## No analytics or tracking

An account is never needed. There is no analytics SDK, no crash-reporting SDK and no advertising identifier collection in the default build.

## Deleting your data

- On the phone: uninstall Rafeeq, or use Settings → Reset my data.
- Online backup: More → Profile & backup → **Delete account** deletes your backup and your sign-in at once. Without the app, see [ACCOUNT_DELETION.md](ACCOUNT_DELETION.md).

## Ads (only if enabled in the build)

If a build of Rafeeq includes ads, they are served by Google AdMob. Before any ad is requested, you are asked for consent where required by law (Google User Messaging Platform). Without consent, only non-personalised ads are shown. Ads are limited to family-safe content and are never shown on Quran, prayer, adhkar or Qibla screens. You can turn ads off in Settings. Google's use of data is described at https://policies.google.com/technologies/ads.

## Children

The app does not knowingly collect personal information from anyone, including children. Google sign-in is meant for users aged 13 and over.

## Changes and contact

Updates to this policy will be published here and in the app, with a new date. Questions: contact the developer through the e-mail address on the store listing, or open an issue at https://github.com/uroobasehar/Rafiq/issues.
