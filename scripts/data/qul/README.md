# Mushaf layout data (QUL)

Line-by-line page layouts from the [Quranic Universal Library (QUL)](https://qul.tarteel.ai/resources/mushaf-layout)
by Tarteel AI, which publishes them for developers "to download and package with your own project".
The copies here were taken unmodified from the open [`dfordev1/usxv2`](https://github.com/dfordev1/usxv2) mirror
(`data/layouts/`), retrieved 22 December 2026.

| File | Mushaf | Pages × lines |
|---|---|---|
| `qpc-v1-15-lines.db` | King Fahd Complex Madani Mushaf, 1405H print | 604 × 15 |
| `taj-indopak-16-lines.db` | Indo-Pak Mushaf, Taj Company | 548 × 16 |

Each `pages` row is one printed line: `page_number`, `line_number`, `line_type` (`surah_name`, `basmallah`,
`ayah`), `is_centered`, and for verse lines the range of QUL global word ids (`first_word_id`…`last_word_id`,
1…83,668, where every verse's number counts as a word). `scripts/build-layouts.mjs` maps those ids onto the
app's own verified KFGQPC text and checks that every word of the Quran appears exactly once in each layout.
