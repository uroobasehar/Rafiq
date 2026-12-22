# Privacy Policy — Rafiq: Muslim Daily Companion

_Last updated: 22 December 2026_

Rafiq is designed so that your worship data stays with you.

## What the app stores

Your prayer log, routine and habits, khatm plans, hifz progress and test results, Quran reading progress and bookmarks, tasbeeh counts, fasting and charity records, achievements and settings are stored **only on your device**, in the app's private storage. They are not uploaded anywhere. Uninstalling the app or using **Settings → Reset my data** deletes them.

## Location

If you choose "Use my current location", the app reads your approximate or precise location **while you are using it** to calculate prayer times and the Qibla direction. The coordinates are saved on your device. The city name is looked up in an offline list built into the app, so your location is never sent to a server. The app never requests background location. You can instead pick a city manually and deny the location permission.

## Microphone

The microphone is used only while you test your memorisation with voice checking in Hifz, and only after you allow it. Nothing is recorded or stored; see "Network use" for where the speech is turned into text. You can always test by tapping instead.

## Notifications and alarms

Azan alerts, habit reminders and the optional Hourly Ayah on the lock screen are created locally on your device. No push service or server is involved. The Hourly Ayah notification is visible on the lock screen by design; switch it off in Settings → Notifications if you prefer.

## Network use

The app works offline. It connects to the internet only to:

- stream or download Quran recitations that you play or download (from everyayah.com and cdn.islamic.network; these services receive a normal web request, which includes your IP address);
- when you use voice checking in Hifz, send your recitation to the phone's own speech service (Google's on Android, Apple's on iPhone) to be turned into text. With "Recognise speech on this phone only" and the offline Arabic model installed, the audio never leaves the phone. Rafiq itself records nothing, keeps no audio and compares the text with the Quran on the phone; only the words you got wrong are saved, on the phone, for your hifz history;
- download a PDF Mushaf from a link you enter (only that link is contacted);
- download Tafheem-ul-Quran notes for a surah the first time you open its tafsir (from api.quran.com; the request contains only the surah number and language, plus your IP address as with any web request). They are then kept on your device; Settings → Quran → Tafsir lets you delete them;
- show ads, **only** in builds where the developer enabled ads (see below).

## No accounts, analytics or tracking

There is no sign-up, no analytics SDK, no crash-reporting SDK and no advertising identifier collection in the default build.

## Ads (only if enabled in the build)

If a build of Rafiq includes ads, they are served by Google AdMob. Before any ad is requested, you are asked for consent where required by law (Google User Messaging Platform). Without consent, only non-personalised ads are shown. Ads are limited to family-safe content and are never shown on Quran, prayer, adhkar or Qibla screens. You can turn ads off in Settings. Google's use of data is described at https://policies.google.com/technologies/ads.

## Children

The app does not knowingly collect personal information from anyone, including children.

## Changes and contact

Updates to this policy will be published with new versions of the app. Questions: contact the developer through the store listing.

---

## Google Play "Data safety" answers (default, ad-free build)

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | **No** |
| Is all of the user data collected by your app encrypted in transit? | Not applicable (no data is collected); recitation audio and tafsir are downloaded over HTTPS |
| Do you provide a way for users to request that their data is deleted? | Data never leaves the device; users can delete it in Settings → Reset my data or by uninstalling |

Location is processed only on the device and is not transmitted, which Google Play does not count as "collection". Voice checking passes the microphone audio to the phone's speech service (Google's or Apple's) rather than to Rafiq or the developer. When you complete the Data safety form, Google asks about data your app's own code or SDKs collect; read its current guidance on on-device speech services and, if in doubt, declare *Audio — Voice or sound recordings: processed ephemerally, not stored, used for app functionality*.

**If you build with ads enabled**, declare that the app shares *Device or other IDs* and *Approximate location* (inferred from IP) with Google AdMob for advertising, and answer "Yes, the app contains ads".
