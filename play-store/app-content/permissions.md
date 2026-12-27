# Permissions and declarations

Rafeeq asks for these Android permissions (see `app.config.ts`). Background location, storage access and "display
over other apps" are explicitly **blocked** and not in the app.

| Permission | Why | Play Console action |
| --- | --- | --- |
| `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` | Prayer times and Qibla for the current place, **only while the app is open**, calculated on the phone | None (foreground location needs no declaration). The user can pick a city instead. |
| `POST_NOTIFICATIONS` | Azan, prayer reminders, habit and friend reminders | None |
| `SCHEDULE_EXACT_ALARM` | The Azan has to sound at the exact minute of each prayer | None. On Android 14+ this is off for new installs; the app asks the user to allow "Alarms & reminders" in settings. Do **not** switch to `USE_EXACT_ALARM` (that one is reserved for alarm-clock and calendar apps). |
| `RECEIVE_BOOT_COMPLETED` | Re-plan prayer alerts after the phone restarts | None |
| `VIBRATE`, `WAKE_LOCK` | Vibrate mode for alerts; keep audio playing with the screen off | None |
| `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK` | Quran recitation keeps playing with the screen off and shows lock-screen controls | **Foreground service declaration required** (below) |
| `SET_WALLPAPER` | Optional "Verse on the lock-screen wallpaper": sets only the lock-screen picture (the home screen keeps its own). Granted at install, no prompt; nothing is read from the user's wallpaper | None |
| `RECORD_AUDIO` | Hifz voice check and "Check my reading": the phone's speech recogniser listens while the user recites. Nothing is recorded or saved. | None beyond the Data safety answer (see data-safety.md) |

## Foreground service declaration

Play Console → **Policy → App content → Foreground service permissions → Start**.

1. Tick **Media playback**.
2. **Description** (paste):

   > Rafeeq plays Quran recitation chosen by the user (a verse, a surah or a range repeated for memorisation). The
   > foreground service keeps the recitation playing when the screen turns off or the user switches apps, and shows
   > play/pause controls in the notification and on the lock screen. It runs only while recitation is playing and
   > stops when the user pauses or the recitation ends.

3. **Video link**: Play wants a short video of the feature. Record your phone's screen (Quick settings → Screen
   recorder on the Samsung A55) for about 30 seconds: open Quran → Al-Fatihah → tap Play → lock the phone → show the
   recitation continuing with the controls on the lock screen → unlock and pause. Upload it to YouTube as **Unlisted**
   and paste the link.

## Exact alarm

There is no form for `SCHEDULE_EXACT_ALARM`; if Play Console ever asks, the reason is: "A prayer-time app: the Azan
must sound at the exact minute of each of the five daily prayers, which the user sets up in the app."
