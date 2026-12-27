# Tanzil Quran Text (Simple)

`quran-simple.json` is the Tanzil Quran Text (Simple, version 1.0.2), © 2008–2010 [Tanzil.net](http://tanzil.net),
Creative Commons Attribution 3.0, as packaged in the npm package `ar.tanzil.quran-simple.txt` 1.0.0
(an array of the 6,236 verses; retrieved 22 December 2026). It is kept verbatim; the copyright notice is in
`LICENSE.txt`.

Rafeeq does **not** display this text. `scripts/build-simple-text.mjs` stores it unchanged in `assets/db/quran.db`
(`ayahs.simple`), and the hifz checker (`src/core/recitation.ts`) uses its standard (imla'i) spelling to compare a
recitation, as recognised by the phone's speech service, with the Uthmani text shown on screen.
