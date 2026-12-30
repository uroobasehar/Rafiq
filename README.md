# Rafeeq 1.0.0 — latest Android build

Built from commit b724da3 (run 12).

- **Rafeeq-arm64.apk** — for almost every phone from the last 8 years. Install this one.
- **Rafeeq-armv7.apk** — only for older 32-bit phones that say the arm64 file "isn't compatible".

- **Rafeeq.aab** (or Rafeeq.aab.part-00, -01 … to join) — the Google Play bundle.

Signed with the debug key unless an upload key is set (see docs/BUILD.md and play-store/README.md). The
universal and emulator APKs are in the workflow run's artifacts.
