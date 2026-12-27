# Building Rafeeq: APK, Google Play AAB and iOS

> New to this? Start with **[GETTING_STARTED.md](GETTING_STARTED.md)** — it walks through installing the tools on Windows and running everything step by step. This page is the reference for release builds.

There are three ways to get installable builds. Pick whichever suits you.

| Route | What you need | Output |
|---|---|---|
| **A. GitHub Actions** (easiest, free) | A GitHub account | APK + AAB to download from the Actions run |
| **B. EAS Build** (Expo's cloud) | A free Expo account | APK or AAB link; also iOS |
| **C. Local Gradle** | JDK 17 + Android SDK on your computer | APK + AAB in `android/app/build/outputs` |

The native `android/` and `ios/` folders are generated (`expo prebuild`) and are not committed. Never edit them by hand: change `app.config.ts` or a config plugin instead.

---

## A. GitHub Actions (one click)

The workflow runs by itself on every push to `main`. You can also start it by hand: **Actions → Android build → Run workflow**.

When the run finishes (≈ 15–40 min), the latest phone APKs and the Play bundle are also pushed as plain files to the **`apk-builds`** branch (replaced on every build, no history), so they can be downloaded without signing in:
`https://github.com/<owner>/<repo>/raw/apk-builds/Rafeeq-arm64.apk` (and `Rafeeq-armv7.apk` for 32-bit phones), and `Rafeeq.aab` — or, when the bundle is over GitHub's 100 MB file limit, `Rafeeq.aab.part-00`, `-01`… to join with `cat Rafeeq.aab.part-* > Rafeeq.aab` (Windows: `copy /b Rafeeq.aab.part-00 + Rafeeq.aab.part-01 Rafeeq.aab`).

The **rafeeq-android-N** artifact (a zip) of the run contains every file:
   - `Rafeeq-…-arm64.apk` — most phones; `Rafeeq-…-armv7.apk` — older 32-bit phones; `Rafeeq-…-universal.apk` — any phone (largest); `Rafeeq-…-x86_64-emulator.apk` — the emulator. Install on Android 8.0+ (allow "install unknown apps"). The split APKs come from `plugins/withAbiSplits.js`.
   - `Rafeeq-…aab` — the bundle for Google Play (not split: Play delivers per-device code itself).

Without signing secrets the build is signed with the debug key: perfect for testing, but Google Play needs your own upload key. Add these repository secrets (**Settings → Secrets and variables → Actions**) and re-run:

| Secret | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | `base64 -w0 upload.jks` (macOS: `base64 -i upload.jks`) |
| `RAFIQ_UPLOAD_STORE_PASSWORD` | keystore password |
| `RAFIQ_UPLOAD_KEY_ALIAS` | key alias (e.g. `upload`) |
| `RAFIQ_UPLOAD_KEY_PASSWORD` | key password |
| `GOOGLE_SERVICES_JSON` *(optional)* | contents of your Firebase `google-services.json` — turns on Google sign-in and cloud backup ([GOOGLE_SIGN_IN.md](GOOGLE_SIGN_IN.md)) |

Pushing a tag such as `v1.1.0` also builds and attaches the APK/AAB to a GitHub Release (`git tag v1.1.0 && git push origin v1.1.0`). The workflow's run number becomes the `versionCode`, so every upload to Play is automatically higher than the last.

## B. EAS Build

```bash
npm install -g eas-cli
eas login
eas init                                   # links the project to your Expo account (adds a projectId)
eas build -p android --profile preview     # installable APK (internal distribution)
eas build -p android --profile production  # AAB for Google Play (EAS can create and store the upload key)
eas submit -p android --profile production # optional: upload to the Play internal track as a draft
```

`eas.json` uses remote version numbers, so EAS increments `versionCode` for every production build.

## C. Local build

Requirements: Node 22 LTS, JDK 17, Android SDK with platform 37 (Android Studio installs it; set `ANDROID_HOME`). Works on Windows, macOS and Linux.

```bash
npm ci
npm run apk:release   # android/app/build/outputs/apk/release/app-release.apk
npm run aab:release   # android/app/build/outputs/bundle/release/app-release.aab
```

To sign with your upload key, provide it through `~/.gradle/gradle.properties` (or environment variables) — never commit it:

```properties
RAFIQ_UPLOAD_STORE_FILE=/absolute/path/to/upload.jks
RAFIQ_UPLOAD_STORE_PASSWORD=…
RAFIQ_UPLOAD_KEY_ALIAS=upload
RAFIQ_UPLOAD_KEY_PASSWORD=…
```

(`plugins/withReleaseSigning.js` wires these into the generated Gradle file; without them the release build falls back to the debug key.) On Windows the file is `C:\Users\<you>\.gradle\gradle.properties`; use forward slashes in the path, e.g. `C:/keys/upload.jks`.

Bump the version for each Play upload: `ANDROID_VERSION_CODE=2 npm run aab:release` (PowerShell: `$env:ANDROID_VERSION_CODE=2; npm run aab:release`), and change `version` in `app.config.ts` for the user-visible version name.

### Creating an upload key (once)

```bash
keytool -genkeypair -v -storetype JKS -keystore upload.jks -alias upload \
  -keyalg RSA -keysize 2048 -validity 10000
```

Back it up somewhere safe. With Play App Signing (the default), Google holds the app signing key and you can reset a lost upload key through Play Console support.

---

## Google Play checklist

Everything for the first upload — listing texts in English, Urdu and Arabic, the icon, feature graphic and
screenshots, release notes, and ready answers for data safety, content rating, permissions (exact alarm, foreground
service) and the health apps declaration — is in **[play-store/](../play-store/README.md)**, with a step-by-step
checklist including the closed test that new personal developer accounts must run first.

## iOS

```bash
eas build -p ios --profile production   # needs an Apple Developer account
```

or `npx expo run:ios --configuration Release` on a Mac with Xcode. Home-screen and lock-screen widgets are Android-only in this version; on iPhone the Hourly Ayah appears as a lock-screen notification.

## Build-time options

| Variable | Effect |
|---|---|
| `EXPO_PUBLIC_ADS_ENABLED=true` | Compiles in AdMob and shows the consent-gated banner. |
| `ADMOB_ANDROID_APP_ID`, `ADMOB_IOS_APP_ID` | Your AdMob app ids (Google's test ids otherwise). |
| `EXPO_PUBLIC_ADMOB_BANNER_ANDROID`, `EXPO_PUBLIC_ADMOB_BANNER_IOS` | Banner unit ids. |
| `ANDROID_VERSION_CODE` | Android `versionCode`. |
| `APP_VARIANT=development` | Installs side by side as "Rafeeq (Dev)". |

**Muezzin recordings**: put licensed files in `assets/sounds/adhan/` before building — see the README in that folder.

## Regenerating data and assets (optional)

Everything generated is already committed. To rebuild:

```bash
npm run build:data      # assets/db/quran.db (text, translations, both Mushaf layouts, measured line widths, tajweed colours) and the city list — needs Node 22.18+
npm run build:content -- --hadith-db path/to/hadith.db   # re-verifies adhkar, duas and hadith
npm run build:assets    # icons, splash, widget previews and alert tones (needs Python 3, numpy, rsvg-convert)
```

## Offering PDF Mushaf downloads

The app doesn't include or link to any scanned Mushaf. If you have permission to distribute a PDF (or host your own), you can offer it as a one-tap download in *Settings → Quran → PDF Mushaf* by setting this variable when building:

```bash
EXPO_PUBLIC_PDF_MUSHAF_SOURCES='[{"name":"Taj Company 16 lines","url":"https://example.org/taj-16.pdf","layout":16}]'
```

In GitHub Actions, add it as a repository *variable* and pass it in the workflow's `env`.

## Regenerating the built-in PDF Mushaf and the logo

After changing the PDF's design, bump `BUILTIN_PDF_VERSION` in `src/services/pdfMushaf.ts` so phones that already copied the old PDF copy the new one (and drop their cached pages).

Both are committed, so a normal build needs neither step. To rebuild them (for example after changing the page design), you need Python 3 with Playwright and Google Chrome:

```bash
pip install playwright
npm run build:pdf-mushaf     # build/pdf-mushaf/mushaf16.html → assets/mushaf/rafiq-16-line.pdf (+ preview PNGs)
python3 scripts/generate-logo.py   # icon, adaptive/monochrome icons, splash, favicon, notification icon, logo-mark
```

`build-pdf-mushaf.mjs` refuses to write the pages unless every one of the 83,668 word ids is placed exactly once and in order; `__tests__/pdf-mushaf-asset.test.ts` checks the PDF has one page per Mushaf page (548). Set `CHROME=/path/to/chrome` if Chrome isn't at `/usr/bin/google-chrome`.
