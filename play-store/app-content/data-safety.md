# Data safety form — answers for Rafeeq

Play Console → **Policy → App content → Data safety**. Answer for the build you are uploading:

- **A. First upload (no Google sign-in configured)** — the default build, without `GOOGLE_SERVICES_JSON`.
- **B. After you turn on Google sign-in** (docs/GOOGLE_SIGN_IN.md) — update the form *before* you upload that build.

Background for the answers: Play counts data as **collected** only when it leaves the phone through the app. Rafeeq
computes prayer times, the Qibla and everything else on the phone. It has no ads, analytics or crash-reporting SDK.
The only network traffic is downloading recitation audio (EveryAyah, Islamic Network) and Tafheem notes (Quran.com
API) — these requests carry no personal data.

## Data collection and security

| Question | A. First upload | B. With Google sign-in |
| --- | --- | --- |
| Does your app collect or share any of the required user data types? | **Yes** (only because of the voice check, see below) | **Yes** |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | **Yes** |
| Do you provide a way for users to request that their data is deleted? | **Yes** — URL below | **Yes** — URL below |

Deletion URL: `https://github.com/uroobasehar/Rafiq/blob/main/docs/ACCOUNT_DELETION.md`

### Why "Yes" even for the first upload: the hifz voice check

The hifz test and "Check my reading" use the phone's speech recogniser (Android's speech service, usually Google's).
When the offline Arabic model is not installed, the phone's speech service may send the recitation audio to Google to
turn it into text. Rafeeq itself never stores or uploads audio. Declaring it is the safe, honest choice:

| Data type | Collected | Shared | Processed ephemerally | Required or optional | Purposes |
| --- | --- | --- | --- | --- | --- |
| **Audio → Voice or sound recordings** | Yes | No | **Yes** | **Optional** (users choose to use the voice check) | App functionality |

If you prefer, you can answer "No data collected" instead, on the basis that the transfer is made by the system speech
service and not by Rafeeq. The declaration above is the conservative choice and costs nothing.

### Extra rows for B (Google sign-in and online backup)

| Data type | Collected | Shared | Processed ephemerally | Required or optional | Purposes |
| --- | --- | --- | --- | --- | --- |
| Personal info → **Name** | Yes | No | No | Optional | Account management |
| Personal info → **Email address** | Yes | No | No | Optional | Account management |
| Personal info → **User IDs** | Yes | No | No | Optional | Account management |
| Health and fitness → **Health info** (cycle dates, only if the user enters them and backs up) | Yes | No | No | Optional | App functionality |
| App activity → **Other user-generated content** (prayer log, goals, hifz, bookmarks in the backup) | Yes | No | No | Optional | App functionality |
| App activity → **Other actions** (app settings in the backup) | Yes | No | No | Optional | App functionality |

"Shared" is **No** for all: Firebase (Google) only stores the data on your behalf as a service provider, which Play
does not count as sharing.

## Not collected (both A and B)

Location (used on the phone only), contacts (friends' names and numbers are typed in by the user and stay on the
phone), photos and videos, files and docs, calendar, messages, financial info, web browsing, device or other IDs,
crash logs and diagnostics.

## Security practices section

- Data is encrypted in transit: **Yes** (HTTPS / Firebase TLS).
- Users can request deletion: **Yes**.
- Committed to the Play Families Policy: **No** (the app is not designed for children).
- Independent security review: **No**.
