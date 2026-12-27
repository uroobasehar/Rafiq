# Turning on Google sign-in and cloud backup

Rafeeq works fully without an account. Google sign-in only adds an online backup that can be restored on a new
phone. It uses your own free Firebase project, so the data is yours and nobody else's. Until you set it up, the
"Google account" part of **More → Profile & backup** stays hidden and the rest of the app is unchanged. The backup
**file** (save to Drive, WhatsApp, e-mail… and restore) works without any of this.

Time needed: about 15 minutes. Cost: nothing (Firebase's free Spark plan is more than enough).

## 1. Create the Firebase project

1. Open <https://console.firebase.google.com> and sign in with the Google account that will own the app.
2. **Create a project** → name it `Rafeeq` → you can turn Google Analytics **off** (the app does not use it).

## 2. Add the Android app

1. In the project, click the **Android** icon ("Add app").
2. **Android package name:** `app.rafeeq.companion` (exactly this).
3. **App nickname:** Rafeeq. Leave **Debug signing certificate SHA-1** for the next step and click **Register app**.
4. Click **Download google-services.json** and keep the file. Skip the remaining SDK steps (the app already has them).

## 3. Add the signing fingerprints (SHA-1)

Google only lets an app sign in if it knows the certificate the app is signed with. Add **all** that apply under
**Project settings → Your apps → Rafeeq → Add fingerprint**:

| Which build | Where to get the SHA-1 |
| --- | --- |
| APKs from GitHub without your key (debug-signed test builds) | `keytool -list -v -keystore debug.keystore -alias androiddebugkey -storepass android` on the debug keystore from a prebuild (`android/app/debug.keystore`) — or simply sign in once: the error message in the app's log names the missing fingerprint |
| Builds signed with your upload key (CI with the signing secrets) | `keytool -list -v -keystore upload-keystore.jks -alias rafeeq` (the SHA-1 is also in `play-store/UPLOAD_KEY.txt` if you got the key from Claude) |
| The app installed from Google Play | Play Console → your app → **Test and release → App integrity → App signing** → copy the **App signing key certificate SHA-1** |

The Play one matters most: Google re-signs the app for Play, so without that fingerprint sign-in fails only for
people who installed from the store.

## 4. Turn on Google sign-in

**Build → Authentication → Get started → Sign-in method → Google → Enable**, choose a support e-mail, **Save**.

Download **google-services.json** again after this step (Project settings → Your apps), because it now contains the
web client ID the app needs. If the file has no entry with `"client_type": 3`, sign-in is not enabled yet.

## 5. Create the backup database

1. **Build → Firestore Database → Create database** → choose a location near your users (for Pakistan,
   `asia-south1` Mumbai is close) → **Start in production mode**.
2. Open the **Rules** tab, replace everything with the contents of [`firestore.rules`](../firestore.rules) from this
   repository and click **Publish**. These rules let each signed-in person read and write only their own backup.

## 6. Give the file to the build

The file holds only public client identifiers, but keep it out of the repository anyway (it is in `.gitignore`).

- **GitHub build (recommended):** repository **Settings → Secrets and variables → Actions → New repository secret**,
  name `GOOGLE_SERVICES_JSON`, value: the whole contents of the file (open it in Notepad, select all, copy, paste).
  The next build picks it up.
- **Local build:** put `google-services.json` in the project root (next to `app.config.ts`) and build as usual.

## 7. Check it

Install the new build, open **More → Profile & backup**. A **Google account** section appears with **Sign in with
Google**. Sign in, tap **Back up now**, then look in Firebase → Firestore: a `users/<id>` document with a `backup`
sub-collection appears.

## Troubleshooting

| What you see | Fix |
| --- | --- |
| No Google section at all | The build had no `GOOGLE_SERVICES_JSON` / `google-services.json`, or the file has no web client (redo step 4 and download it again). Sign-in is Android-only for now. |
| "Developer error" / code 10 when signing in | The SHA-1 of the certificate this copy is signed with is missing (step 3). Installed from Play? Add the App signing key SHA-1. |
| "Missing or insufficient permissions" when backing up | The Firestore rules were not published (step 5). |
| Sign-in works but restore says no backup | Back up once from the old phone first, signed in with the same Google account. |

## What is stored

Only when the person taps **Back up now**: their settings and the app's own records (prayer log, goals, hifz,
bookmarks, Quran progress, cycle dates if used). Downloaded audio, PDF Mushafs and tafsir caches are not uploaded.
**Delete account** removes the backup and the sign-in. See [PRIVACY.md](PRIVACY.md) and
[ACCOUNT_DELETION.md](ACCOUNT_DELETION.md).
