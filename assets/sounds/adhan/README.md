# Muezzin recordings (optional)

Rafeeq ships with four original Azan-alert tones. To offer real muezzin voices, place audio files
**you have the rights to distribute** in this folder before building:

- File names: lowercase letters, digits and underscores only, e.g. `makkah_mishary.mp3`, `madinah.ogg`
- Formats: `.mp3`, `.wav` or `.ogg`
- Length: Android plays the whole file as the notification sound; iOS plays at most **30 seconds**
  (longer files fall back to the default sound), so a 25–30 s excerpt is a good choice.

At build time `app.config.ts` finds these files and automatically:

1. bundles them as notification sounds,
2. creates one Android notification channel per voice, and
3. lists each one under **Settings → Azan & notifications → Azan voice** (and in the full-screen Azan screen).

Rebuild the app after adding or removing files. Only files in this folder are scanned; this README is ignored.
