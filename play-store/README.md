# Publishing Rafeeq on Google Play for the first time

Everything Play Console asks for is in this folder. Work through the steps in order; each links to the ready text.

| What | File |
| --- | --- |
| App name, short and full description (English, Urdu, Arabic) | `listing/en-US/`, `listing/ur/`, `listing/ar/` |
| Release notes for 1.6.3 (all three languages, Play's format) | `release-notes.txt` |
| App icon 512 × 512 | `graphics/icon-512.png` |
| Feature graphic 1024 × 500 | `graphics/feature-graphic.png` |
| Phone screenshots 1080 × 1920 (English and Urdu) | `graphics/phone/` |
| Store settings, URLs, category, audience | `app-content/store-settings.md` |
| Data safety form answers | `app-content/data-safety.md` |
| Content rating questionnaire | `app-content/content-rating.md` |
| Permissions and the foreground-service declaration | `app-content/permissions.md` |
| Health apps declaration | `app-content/health-apps.md` |
| Privacy policy (public URL) | `../docs/PRIVACY.md` |
| Account deletion page (public URL) | `../docs/ACCOUNT_DELETION.md` |

The **signed bundle (.aab)** and the **upload key** are not in the repository — never commit them. You get them
from Claude (or build them yourself, see the end of this page).

---

## 0. Before you start

- A Google Play developer account (one-time US$25): <https://play.google.com/console/signup>. Choose
  **personal** unless you have a registered organisation (an organisation needs a D-U-N-S number).
- **New personal accounts must run a closed test first**: at least **12 testers** opted in for **14 days in a row**
  before you can apply for production. Start this as early as you can (step 6). Organisation accounts skip it.
- Keep the upload key (`upload-keystore.jks`) and its password in two safe places (e.g. Google Drive **and** a USB
  drive). Every future update must be signed with it. If it is ever lost, Play support can reset it (Play App
  Signing), but that takes days.

## 1. Create the app

Play Console → **Create app**:

- App name: `Rafeeq: Muslim Daily Companion`
- Default language: **English (United States)**
- App or game: **App** · Free or paid: **Free**
- Tick the declarations → **Create app**.

## 2. App content (Policy → App content)

Fill in each card; the answers are ready:

1. **Privacy policy** → `https://github.com/uroobasehar/Rafiq/blob/main/docs/PRIVACY.md`
   (the repository must be public for this link to work — see `app-content/store-settings.md`).
2. **App access** → All functionality is available without special access.
3. **Ads** → No.
4. **Content rating** → `app-content/content-rating.md`.
5. **Target audience** → 13–15, 16–17, 18+ (not under 13).
6. **News app** → No. **Government app** → No. **Financial features** → none.
7. **Data safety** → `app-content/data-safety.md` (column A for this first upload).
8. **Health apps** → Period tracking (`app-content/health-apps.md`).
9. **Foreground service permissions** → Media playback, with the text and a short screen recording
   (`app-content/permissions.md`). Record the video on your phone first.

## 3. Store listing (Grow → Store presence → Main store listing)

- App name, short description, full description: copy from `listing/en-US/`.
- App icon: `graphics/icon-512.png`. Feature graphic: `graphics/feature-graphic.png`.
- Phone screenshots: upload the English ones from `graphics/phone/` (`en-01…`), in order (2–8 are allowed).
- Category: **Lifestyle**. Contact e-mail: yours. Website: optional.
- **Add translations** → Urdu (`ur`) and Arabic (`ar`): paste from `listing/ur/` and `listing/ar/`; for Urdu also
  upload the `ur-…` screenshots.

## 4. Countries

**Test and release → Production → Countries / regions** → add the countries you want (you can choose all).

## 5. Upload the bundle to internal testing (fast check, optional but recommended)

1. **Test and release → Testing → Internal testing → Create new release**.
2. **App integrity** asks about **Play App Signing** → keep **Google-generated key** (recommended) → the upload key
   is the one in `upload-keystore.jks`.
3. Upload `Rafeeq-1.6.3-play.aab`. Release name: `1.6.3`. Release notes: paste from `release-notes.txt`.
4. **Testers** tab → create a list with your own Gmail → copy the **join link**, open it on the phone, install from
   Play and check the app.

Uninstall any side-loaded Rafeeq/Rafiq APK first: the Play copy is signed by Google's key, so Android refuses to
install it over an APK from GitHub (and the other way round).

## 6. Closed testing (required for new personal accounts)

1. **Testing → Closed testing → Create track** (or use "Alpha") → **Create new release** → **Add from library** →
   pick the same 1.6.3 bundle → same release notes → **Save → Review → Start rollout**.
2. **Testers** → add an e-mail list with at least **12 Gmail addresses** (family, friends, a masjid or madrasa
   group). Send them the join link; each must tap **Become a tester** and install the app.
3. Keep them opted in for **14 days in a row**. Avoid uploading many new builds during the test.
4. Ask them to use it and send feedback — Play asks about this when you apply.

## 7. Apply for production

After 14 days, Play Console's **Dashboard** shows **Apply for production**. Answer the questions about your test
(who tested, what feedback you got, what you changed). Approval usually takes up to a week. Then **Production →
Create new release → Add from library** → the tested bundle → **Start rollout**.

## 8. Later updates

1. Make the change, push to GitHub. The build's `versionCode` is the GitHub Actions run number, so it always goes up.
2. Add the upload key to the repository once, so GitHub signs the bundle for you — **Settings → Secrets and
   variables → Actions → New repository secret**:

   | Secret | Value |
   | --- | --- |
   | `ANDROID_KEYSTORE_BASE64` | the contents of `upload-keystore.base64.txt` |
   | `RAFIQ_UPLOAD_STORE_PASSWORD` | the password from `UPLOAD_KEY.txt` |
   | `RAFIQ_UPLOAD_KEY_ALIAS` | `rafeeq` |
   | `RAFIQ_UPLOAD_KEY_PASSWORD` | the same password |

   After that, every build's `Rafeeq.aab` on the `apk-builds` branch is ready to upload as it is.
3. Bump `version` in `app.config.ts` and `package.json` (e.g. 1.6.3) and write release notes.

Once the key is in GitHub, the APKs on the `apk-builds` branch are signed with it too, so they install over each
other — but still not over the Play copy (Play re-signs with Google's key).

## Signing a bundle by hand

If you built an unsigned or debug-signed bundle yourself:

```bash
zip -d Rafeeq.aab 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/*.MF'   # drop an old signature, if any
jarsigner -keystore upload-keystore.jks -sigalg SHA256withRSA -digestalg SHA-256 Rafeeq.aab rafeeq
jarsigner -verify Rafeeq.aab
```

## Before you publish: content rights

The Quran text, fonts and Tanzil data are free to redistribute. Confirm permission for the **translations** and
**Tafheem-ul-Quran** (see `docs/CREDITS.md`) before the production release; Play can remove apps on a copyright
complaint.
