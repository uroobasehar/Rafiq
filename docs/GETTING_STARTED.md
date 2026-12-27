# Rafeeq — step-by-step guide: run, build and install

This guide takes you from a fresh Windows PC to Rafeeq running on your Android phone. macOS differences are noted where they matter. You don't need prior React Native experience. Copy the commands exactly.

**There are three ways to get the app. Pick the one you need:**

| I want to… | Do this | Time |
|---|---|---|
| Just get an APK and install it | [Part 6](#part-6--build-the-apk-on-github-no-android-studio-needed): download it from GitHub. No tools needed. | 5 min (after the build finishes) |
| Change the code and see it live on my phone | Parts [1](#part-1--install-the-tools-once) → [2](#part-2--get-the-code-and-open-it-in-vs-code) → [3](#part-3--check-that-everything-works) → [4](#part-4--run-the-app-on-your-phone-or-an-emulator) | 1–2 hours the first time |
| Build a release APK on my own computer | Parts 1 → 2 → [5](#part-5--build-a-release-apk-on-your-computer) | 1–2 hours the first time |

---

## Part 1 — Install the tools (once)

You need six things. Install them in this order. After each install, **close and reopen** PowerShell (or VS Code) so it sees the new tool.

> **Tip:** open PowerShell from the Start menu by typing `PowerShell`. Commands below that start with `winget` install software; Windows may ask you to confirm.

### 1. Git — downloads the code and uploads your changes

```powershell
winget install --id Git.Git -e
```

Or download it from <https://git-scm.com/download/win> and accept the defaults. Then tell Git who you are (use your GitHub name and email):

```powershell
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

### 2. Node.js 22 LTS — runs the JavaScript tools

```powershell
winget install --id OpenJS.NodeJS.LTS -e
```

Or download the **LTS** installer from <https://nodejs.org>. Rafeeq needs **Node 22** (22.18 or newer is best). Check it:

```powershell
node -v     # should print v22.x.x
npm -v
```

If `node -v` prints v18 or v20, uninstall that version first, or use [nvm-windows](https://github.com/coreybutler/nvm-windows): `nvm install 22` then `nvm use 22`.

### 3. Visual Studio Code — the editor

```powershell
winget install --id Microsoft.VisualStudioCode -e
```

Recommended extensions (open VS Code → Extensions, `Ctrl+Shift+X`, and search):

- **Expo Tools** (expo.vscode-expo-tools) — autocompletion for `app.config.ts`
- **ESLint** (dbaeumer.vscode-eslint) — shows lint problems as you type
- **Prettier – Code formatter** (esbenp.prettier-vscode) — optional, formats code

> "VS" here means **Visual Studio Code**. The big *Visual Studio* IDE is not needed.

### 4. Java JDK 17 — needed to build Android apps

```powershell
winget install Microsoft.OpenJDK.17
```

Check it in a **new** PowerShell window:

```powershell
java -version          # should say version "17..."
echo $env:JAVA_HOME    # should print a folder like C:\Program Files\Microsoft\jdk-17...
```

If `JAVA_HOME` is empty: Start → "Edit the system environment variables" → **Environment Variables…** → under *User variables* click **New…**, name `JAVA_HOME`, value = the JDK folder (e.g. `C:\Program Files\Microsoft\jdk-17.0.13.11-hotspot`).

Use JDK **17**. Newer JDKs can fail with React Native's Gradle setup.

### 5. Android Studio — installs the Android SDK and the emulator

1. Download Android Studio from <https://developer.android.com/studio> and install it. Choose the **Standard** setup and keep **Android Virtual Device** ticked.
2. Open Android Studio → **More Actions → SDK Manager** (or *Settings → Languages & Frameworks → Android SDK*).
3. **SDK Platforms** tab → tick **Show Package Details** → under **Android 17.0 ("CinnamonBun")** tick **Android SDK Platform 37**. (If you can't find it, install the newest platform shown; Gradle downloads the exact one it needs during the first build.)
4. **SDK Tools** tab → make sure these are ticked: **Android SDK Build-Tools**, **Android SDK Platform-Tools**, **Android Emulator**, **Android SDK Command-line Tools (latest)**. Click **Apply** and accept the licences.
5. Note the **Android SDK Location** at the top of that window (usually `C:\Users\<you>\AppData\Local\Android\Sdk`).

### 6. Environment variables for the Android SDK

Start → "Edit the system environment variables" → **Environment Variables…**

- Under *User variables* click **New…** → name `ANDROID_HOME`, value `%LOCALAPPDATA%\Android\Sdk` (or the SDK location from step 5).
- Select the user variable **Path** → **Edit…** → **New** → add `%LOCALAPPDATA%\Android\Sdk\platform-tools` → **OK**.

Close all PowerShell and VS Code windows, open a new PowerShell and check:

```powershell
adb --version      # prints "Android Debug Bridge version ..."
echo $env:ANDROID_HOME
```

<details>
<summary><b>macOS instead of Windows</b></summary>

```bash
brew install git node@22 watchman
brew install --cask zulu@17 visual-studio-code android-studio
```

Then add to `~/.zshrc` and open a new terminal:

```bash
export JAVA_HOME=/Library/Java/JavaVirtualMachines/zulu-17.jdk/Contents/Home
export ANDROID_HOME=$HOME/Library/Android/sdk
export PATH=$PATH:$ANDROID_HOME/emulator:$ANDROID_HOME/platform-tools
```

Do the Android Studio SDK steps above. For iPhone builds you also need Xcode from the App Store.
</details>

---

## Part 2 — Get the code and open it in VS Code

Use a **short folder path** such as `C:\dev`. Long paths can make the Android build fail on Windows (see [Troubleshooting](#troubleshooting)).

```powershell
mkdir C:\dev
cd C:\dev
git clone https://github.com/uroobasehar/Rafeeq.git
cd Rafeeq
code .
```

`code .` opens the folder in VS Code. If Windows says `code` is not recognised, open VS Code and use **File → Open Folder…** → `C:\dev\Rafeeq`.

In VS Code, open a terminal with **Terminal → New Terminal** (`` Ctrl+` ``). All the next commands are typed there, inside the project folder.

Install the project's packages:

```powershell
npm ci
```

This reads `package-lock.json` and installs the exact versions the project was tested with into `node_modules` (about 1 GB, a few minutes). You **don't** install packages one by one. Use `npm ci` again whenever `package.json` changes.

<details>
<summary><b>What gets installed? (the main packages)</b></summary>

| Package | What it does in Rafeeq |
|---|---|
| `expo` (SDK 58), `react-native` 0.88, `react` 19 | The app framework (New Architecture) |
| `expo-router` | Screens and navigation (files in `src/app/`) |
| `expo-sqlite` | Local database: Quran text, layouts and all your data |
| `expo-notifications`, `expo-background-task` | Azan, reminders, Hourly Ayah, background re-planning |
| `expo-audio` | Quran recitation and Azan playback |
| `expo-location`, `expo-sensors` | GPS for prayer times, compass for Qibla |
| `react-native-android-widget` | Home-screen and lock-screen widgets |
| `adhan`, `hijri-converter` | Prayer-time and Hijri calendar maths (offline) |
| `i18next`, `react-i18next` | English, Arabic and Urdu |
| `zustand` | App state (settings, data refresh) |
| `react-native-reanimated`, `react-native-svg`, `@expo/vector-icons` | Animations, graphics, icons |
| `@expo-google-fonts/*` | Amiri Quran, Noto Naskh Arabic, Noto Nastaliq Urdu, Plus Jakarta Sans |
| `jest`, `jest-expo`, `typescript`, `eslint` (dev) | Tests, type checking, linting |
| `harfbuzzjs`, `quran-json`, `quran-meta` (dev) | Only used by the data-building scripts |

The full list with versions is in `package.json`.
</details>

---

## Part 3 — Check that everything works

```powershell
npm run typecheck    # TypeScript: should finish with no output
npm run lint         # ESLint: should finish with no errors
npm test             # Jest: "Tests: 210 passed"
```

If all three pass, your setup is correct.

---

## Part 4 — Run the app on your phone or an emulator

Rafeeq uses native features (widgets, exact alarms, SQLite), so it does **not** run in the *Expo Go* app. Instead you build a *development build* once, and after that your code changes appear on the phone instantly.

### Option A — a real Android phone (recommended)

1. On the phone: **Settings → About phone** → tap **Build number** 7 times until it says you are a developer.
2. **Settings → System → Developer options** → turn on **USB debugging**.
3. Connect the phone with a USB cable. On the phone, accept **Allow USB debugging?** (tick *Always allow*).
4. Check that the computer sees it:

   ```powershell
   adb devices
   ```

   It should list one device as `device`. If it says `unauthorized`, look at the phone and accept the prompt.

### Option B — an Android emulator

Android Studio → **More Actions → Virtual Device Manager** → **+** → pick a Pixel → pick a system image (download the newest) → **Finish** → press ▶ to start it. Leave it running.

### Start the app

```powershell
npx expo run:android
```

The first time this takes 10–30 minutes: it generates the `android/` folder, downloads Gradle and the Android build tools, compiles the app and installs **Rafeeq** on the phone or emulator. Later runs take a minute or two.

When it's done, the app opens and the terminal keeps running the **Metro** bundler. Now:

- Edit any file in `src/` and save — the app reloads by itself.
- In the terminal, press **r** to reload, **j** to open the debugger, **Ctrl+C** to stop.
- Next time, if the app is already installed and you only changed JavaScript/TypeScript, `npx expo start` is enough (then open the installed Rafeeq app). Run `npx expo run:android` again after changing `app.config.ts`, adding a package or changing anything native.

> The development build installs as a separate app. Uninstall it before installing a release APK of the same app, or Android will refuse because the signatures differ.

---

## Part 5 — Build a release APK on your computer

A release APK is a standalone app file: no computer or Metro needed. You can share it with anyone.

```powershell
npm run apk:release
```

When it finishes you'll see `✔ Done:` and the file is at:

```
C:\dev\Rafeeq\android\app\build\outputs\apk\release\app-release.apk
```

(For Google Play you need an AAB instead: `npm run aab:release` → `android\app\build\outputs\bundle\release\app-release.aab`.)

Without your own upload key, the APK is signed with Android's debug key. That's fine for installing on your phones and sharing for testing, but not for Google Play. See [Signing for Google Play](#part-9--google-play-signing-and-the-aab).

To install it on a phone connected by USB:

```powershell
adb install -r android\app\build\outputs\apk\release\app-release.apk
```

Or copy the file to the phone and open it (see [Part 7](#part-7--install-the-apk-on-an-android-phone)).

---

## Part 6 — Build the APK on GitHub (no Android Studio needed)

The repository has a GitHub Actions workflow (`.github/workflows/android.yml`) that builds the app on GitHub's computers for free.

**It runs by itself on every push to `main`.** The quickest way to get the APK — no sign-in, works on the phone:

- **<https://github.com/uroobasehar/Rafeeq/raw/apk-builds/Rafeeq-arm64.apk>** — the latest build for almost every phone (about 40 MB).
- <https://github.com/uroobasehar/Rafeeq/raw/apk-builds/Rafeeq-armv7.apk> — only for old 32-bit phones that say the arm64 file isn't compatible.

Each build replaces these files (the **apk-builds** branch holds only the latest APKs, no history).

All files of a build, including the universal APK and the Google Play bundle:

1. Open <https://github.com/uroobasehar/Rafeeq/actions>.
2. Click the newest **Android build** run with a green tick ✅ (a yellow dot means it's still running — it takes about 25–40 minutes).
3. Scroll down to **Artifacts** and click **rafiq-android-N**. A zip downloads.
4. Unzip it. Inside are `Rafeeq-…-arm64.apk` (most phones), `Rafeeq-…-armv7.apk` (older phones), `Rafeeq-…-universal.apk` (any phone, largest), `Rafeeq-…-x86_64-emulator.apk` (the emulator) and `Rafeeq-…aab` (for Google Play).

To start a build without pushing anything: **Actions → Android build → Run workflow → Run workflow**.

**Releases (a permanent download link):** pushing a version tag builds the app and attaches the APK and AAB to a release on <https://github.com/uroobasehar/Rafeeq/releases>:

```powershell
git tag v1.1.1
git push origin v1.1.1
```

Or do it on the website: **Releases → Draft a new release → Choose a tag** → type `v1.1.0` → **Create new tag** → **Publish release**. The build starts by itself and adds the APK and AAB to that release about 20 minutes later.

Use a new number each time (v1.1.1, v1.2.0…). Artifacts from normal runs are deleted after 90 days; release files stay.

If a build fails (red ✖), click it, then the failed step, to read the log. The first steps run the typecheck, lint and tests, so a mistake in the code stops the build early with a clear message.

---

## Part 7 — Install the APK on an Android phone

1. Copy the `.apk` to the phone (USB cable, Google Drive, WhatsApp to yourself, or download it on the phone from the GitHub release page).
2. Open it from the **Files** app or the browser's downloads.
3. Android asks to allow installs from this source → **Settings** → turn on **Allow from this source** → go back → **Install**.
4. If **Play Protect** warns that the app is unknown, tap **More details → Install anyway**. (This happens to every app that isn't from the Play Store.)

On first launch Rafeeq asks for a few permissions. For Azan to work reliably:

- **Notifications** → Allow.
- **Alarms & reminders** (exact alarms) → Allow when the app asks, so the Azan fires on the minute.
- **Location** → *While using the app*, or skip it and choose your city by hand.
- Battery: on Samsung, Xiaomi, Oppo, Vivo and Huawei phones, set Rafeeq's battery usage to **Unrestricted** (Settings → Apps → Rafeeq → Battery), otherwise the phone may delay alerts.

Requires Android 8.0 or newer.

---

## Part 8 — Save your changes to GitHub

After you change code:

```powershell
npm run typecheck; npm run lint; npm test   # make sure nothing broke
git status                                  # see what changed
git add -A
git commit -m "Describe what you changed"
git push
```

Or use VS Code's **Source Control** panel (`Ctrl+Shift+G`): type a message, click **Commit**, then **Sync Changes**.

The first `git push` opens a browser window to sign in to GitHub (Git Credential Manager). Sign in with the account that owns the repository.

Every push to `main` starts a new GitHub build (Part 6). Never commit passwords, keystores (`*.jks`) or `.env` files — `.gitignore` already excludes them.

---

## Part 9 — Google Play: signing and the AAB

Google Play needs an **AAB** signed with **your own upload key**.

1. Create the key once (keep the file and passwords safe and private — never put them in the repository):

   ```powershell
   keytool -genkeypair -v -storetype JKS -keystore C:\keys\upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   ```

   (`keytool` comes with the JDK. If PowerShell can't find it, run it from `"$env:JAVA_HOME\bin\keytool.exe"`.)

2. **To sign GitHub builds:** in the repository go to **Settings → Secrets and variables → Actions → New repository secret** and add:

   | Name | Value |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | the keystore as base64 — in PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("C:\keys\upload.jks")) \| Set-Clipboard`, then paste |
   | `RAFIQ_UPLOAD_STORE_PASSWORD` | keystore password |
   | `RAFIQ_UPLOAD_KEY_ALIAS` | `upload` |
   | `RAFIQ_UPLOAD_KEY_PASSWORD` | key password |

   The next build's APK and AAB are signed with your key.

3. **To sign local builds:** create or edit `C:\Users\<you>\.gradle\gradle.properties`:

   ```properties
   RAFIQ_UPLOAD_STORE_FILE=C:/keys/upload.jks
   RAFIQ_UPLOAD_STORE_PASSWORD=your-store-password
   RAFIQ_UPLOAD_KEY_ALIAS=upload
   RAFIQ_UPLOAD_KEY_PASSWORD=your-key-password
   ```

   Then `npm run aab:release`.

Upload the AAB in Play Console (start with *Internal testing*). The full checklist — privacy policy, Data safety answers, exact-alarm declaration, version codes — is in [BUILD.md](BUILD.md). Before publishing, also read the licensing notes in [CREDITS.md](CREDITS.md) about the translations and the Tafheem tafsir.

---

## Part 10 — A quick tour of the new features

| Feature | Where to find it |
|---|---|
| **Colour schemes** (7 schemes × light/dark) | Settings → Appearance → *Colour scheme*; light/dark/system just above it |
| **Routine & habits** | *Progress* tab → **Manage** (or *Add or switch habits*). Switch on Tahajjud, Ishraq, Chasht, Surah al-Waqiah, al-Kahf, the Baqarah plan, white-day fasts…, add a suggestion with **+**, or **Create your own habit** |
| **Habit reminders** | Tap a habit → *Reminder* → **By prayer time** (e.g. 20 min after Fajr) or **At a time**. Morning/evening adhkar and Tahajjud reminders live in Settings → Notifications |
| **Surah al-Baqarah in N days** | Routine → *Surah al-Baqarah plan* → choose 1 / 3 / 5 / 7… days. The Progress tab shows today's pages; tap it to open the Mushaf there |
| **Finish-the-Quran plan** | Progress → *Plan to finish the Quran* → pick a date and starting page → **Start plan**. Read in the app (counted automatically) or tap **Log reading** for a printed Mushaf |
| **16-line Mushaf** | Settings → Quran & recitation → *Mushaf layout* → **16 lines · Indo-Pak** |
| **Tafheem-ul-Quran** | In the verse-by-verse reader tap the open-book icon on a verse, or *Introduction & tafsir* at the top; in the Mushaf tap a verse and choose *Tafsir*. Needs internet the first time for each surah |
| **Hifz (memorisation)** | *More* tab → **Hifz** (or the *Hifz* button on the Quran tab) → **Set up my hifz plan**. Choose the order (from An-Nas, or from any surah), how many lines a day, and how much sabqi and manzil. Tap **Recite** on today's sabaq, sabqi or manzil and read from memory. Mark what you already know under *Already memorised* |
| **Voice checking** | Allow the microphone the first time. The words stay hidden until you recite them; red = wrong (tap it to see what was heard), orange = skipped. For privacy, turn on *Recognise speech on this phone only* in the hifz plan and download the offline Arabic model |
| **Surah plans (e.g. al-Mulk in Ramadan)** | Hifz → *Surah plans* → **Add** → tap *Al-Mulk in Ramadan* (or choose any surah, verses a day or a finish date, start day and reminder) → **Save plan**. Each day the plan card shows today's verses; tap **Recite** |
| **Check my reading** | In the verse-by-verse reader tap the microphone icon at the top, choose this verse / 5 verses / to the end of the ruku or surah, and recite. In the Mushaf, tap a verse → *Check reading*. Words turn green, red (different word) or orange (skipped); it doesn't judge tajweed |
| **Ruku, rubʿ / nisf / thuluth, juz, manzil and sajdah signs** | Shown in the Mushaf margin by default (الربع، النصف، الثلٰثة on both layouts); switch them off in Settings → Quran & recitation, or in the Mushaf's text-size menu |
| **15 / 16 lines / PDF tabs** | At the top of the Mushaf, or *Mushaf:* on the Quran tab. **PDF** opens Rafeeq's own 16-line PDF Mushaf (built in, no download), or the last PDF you added |
| **Nafl prayer reminders** | *Prayer* tab → scroll to **Nafl prayers** → tap the bell next to Tahajjud, Ishraq, Chasht or Awwabin (also in Settings → Notifications) |
| **Progress in colour, yearly view and period goals** | *Progress* tab → **Today / Week / Month / Year**. Each day is coloured red → green by how much was done; *Add goal* under each view sets a weekly, monthly or yearly goal |
| **Offline recitations** | *More* tab → **Offline audio** (or Settings → Quran & recitation → *Offline recitations*): pick a reciter, then download a surah, *Juz ʿAmma*, the popular surahs or the whole Quran. Downloaded audio plays without internet |
| **Your own PDF Mushaf (e.g. Taj Company)** | Settings → Quran & recitation → **PDF Mushaf** → *Choose a PDF on this phone* (or paste a link and *Download*). Then set which PDF page shows Al-Fatihah and tap **Save and read this Mushaf**. The Mushaf's **PDF** tab then opens it; use the 15 / 16 tabs to go back |
| **Ayah as a status image** | Home → Ayah of the day → the picture icon (or the picture icon on any verse). Pick *Status / story*, a style and the translation, then **Share image** → WhatsApp → *My status* |
| **Hourly Ayah on the lock screen** | Settings → Notifications → *Lock screen* → **Hourly Ayah on the lock screen**. Widgets: long-press the home screen → Widgets → Rafeeq |

### New in 1.4

| Feature | Where to find it |
|---|---|
| **Hifz tab** | The **Hifz** tab in the bottom bar (between Quran and Progress) |
| **Tajweed colours** | In the Mushaf or the verse reader tap the **Tт** (Display) icon → *Tajweed colours* → **Indo-Pak · 7 colours**, **16-line · 4 colours** or **Arabic · madd lengths**. Also in Settings → Quran & recitation. A legend appears under each Mushaf page |
| **Printed-style Mushaf page** | Open the Mushaf: para name, page number and surah sit in cartouches on the border; the ع ruku and quarter signs are in boxes on the border band, outside the text; 16-line pages have ruled lines |
| **EN / UR translation switch** | Verse-by-verse reader → **EN UR** at the top. In the Mushaf, tap a verse: the same switch is above the translation |
| **Your own PDF** | Mushaf → **PDF** tab → the **page-with-plus** icon at the top → pick the PDF on your phone (or Settings → Quran & recitation → PDF Mushaf). Rafeeq's built-in PDF now has the Indo-Pak border too |
| **Prayer times on the lock screen** | Settings → Notifications → *Lock screen* → **Prayer times on the lock screen**. Shows the next prayer and today's times, and updates itself at each prayer |
| **Everything offline** | *More* tab → **Offline**: *Download all of Tafheem* (Urdu or English) and recitations. The Quran, translations, prayer times, adhkar, duas, tajweed colours, Mushaf and hifz tap-to-mark are always offline |
| **Hifz without internet** | Hifz tab → *Hifz without internet* → **Download Arabic model** (once, on Wi-Fi). Voice tests then work offline; if the internet drops mid-test Rafeeq switches to the phone's recogniser by itself, or tap **Use tap-to-mark** |
| **Share a hadith as an image** | Home → Hadith of the day → picture icon, or any hadith on the Hadith page |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `'node' / 'git' / 'adb' is not recognized` | Close and reopen PowerShell/VS Code after installing. For `adb`, check the `Path` entry from Part 1 step 6. |
| `npm ci` fails with `EBADENGINE` or odd syntax errors | You're on an old Node. `node -v` must show v22. |
| `JAVA_HOME is set to an invalid directory` / `Unsupported class file major version` | Point `JAVA_HOME` to JDK **17** (Part 1 step 4) and reopen the terminal. In Android Studio, *Settings → Build Tools → Gradle → Gradle JDK* can also be set to 17. |
| `SDK location not found` | Set `ANDROID_HOME` (Part 1 step 6) and reopen the terminal. |
| `Filename longer than 260 characters`, or CMake/ninja errors on Windows | Move the project to a short path like `C:\dev\Rafeeq`. Also enable long paths: in PowerShell **as administrator** run `New-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem" -Name LongPathsEnabled -Value 1 -PropertyType DWORD -Force` and `git config --system core.longpaths true`, then restart. |
| `adb devices` shows nothing | Use a data cable (not charge-only), allow USB debugging on the phone, try another USB port. Some phones need the manufacturer's USB driver. |
| `INSTALL_FAILED_UPDATE_INCOMPATIBLE` | A copy with a different signature is installed. Uninstall Rafeeq from the phone, then install again. |
| Build runs out of memory (`Java heap space`, `Gradle daemon disappeared`) | Close other programs. The project already gives Gradle 4 GB (`plugins/withGradleMemory.js`); on a PC with 16 GB+ RAM you can raise it there, then run the build again. |
| Metro shows "Unable to resolve module" after pulling changes | Run `npm ci` again, then `npx expo start --clear`. |
| Weird native errors after changing `app.config.ts` or packages | Regenerate the native folder: `npx expo prebuild --platform android --clean`, then `npx expo run:android`. |
| Azan comes late or not at all | Allow exact alarms and notifications, set battery to Unrestricted, and keep Rafeeq out of "sleeping apps". |
| Tafsir says "You're offline" | Connect once and use *More → Offline → Download all of Tafheem*, or open each surah once while online; it's saved for offline use afterwards. |
| A downloaded recitation stopped half-way | Downloads run while Rafeeq is open. Open *Offline recitations* and tap the surah again — files already downloaded are kept. |
| The PDF tab says it can't open the PDF | Make sure there is about 20 MB free (the built-in PDF is copied once into the app's storage), then try again. In a web browser the PDF reader isn't available — use the phone app. |
| Rafeeq isn't in the lock-screen widget list | Most phones (Samsung, Xiaomi, Oppo, Vivo, Pixel before the newest Android) only allow their own widgets on the lock screen — no app can add itself there. Turn on Settings → Notifications → **Prayer times on the lock screen** and **Hourly Ayah**: both show on every phone's lock screen. |
| "App not installed" / "isn't compatible" with Rafeeq-arm64.apk | Your phone is 32-bit: install **Rafeeq-armv7.apk** instead (or the universal APK from the build's artifacts). If an older Rafeeq built elsewhere is installed, uninstall it first. |
| Voice test says the network is needed | Hifz tab → **Download Arabic model** once on Wi-Fi, or use **tap-to-mark**, which never needs internet. |

Still stuck? Copy the **first** red error line from the terminal and search for it, or open an issue on the repository with the full log.

---

## Useful commands

| Command | What it does |
|---|---|
| `npm ci` | Install exact package versions |
| `npx expo run:android` | Build + install a development build, then start Metro |
| `npx expo start` | Start Metro only (app already installed) |
| `npm run typecheck` / `npm run lint` / `npm test` | Check types / lint / run the 210 tests |
| `npm run apk:release` | Release APK → `android/app/build/outputs/apk/release/` |
| `npm run aab:release` | Release AAB for Google Play → `android/app/build/outputs/bundle/release/` |
| `npx expo prebuild --platform android --clean` | Regenerate the `android/` folder from `app.config.ts` |
| `npm run build:data` | Rebuild the Quran database, layouts and tajweed colours (only if you change the data scripts; needs Node 22.18+) |

The `android/` and `ios/` folders are generated and not stored in Git — never edit them by hand. Change `app.config.ts` or a plugin in `plugins/` instead.
