/**
 * Text sizes and box widths of a surah's title band `w` wide with boxes `inner` high. Sizes come from the texts'
 * measured widths (HarfBuzz, in em: "سورة <name>" up to 5.66 in Naskh Bold, the count and kind lines up to 4.2 in
 * Naskh Medium, the Bismillah 7.1 in either Quran font, "سورة <name> مكية" 7.5), not from Android's fit-to-size,
 * which counted the line height against the cartouche's border and drew the Bismillah as a speck. Beside the
 * Bismillah the side boxes give way first (down to 11 / 9), then the Bismillah.
 */
export function titleCardLayout(w: number, inner: number, withBismillah: boolean, bismillahSize?: number) {
  const t1Max = Math.max(9, Math.min(15, Math.round(inner * 0.34)));
  const t2Max = Math.max(8, Math.min(12, Math.round(inner * 0.27)));
  const rowW = Math.max(0, w - 8 - 10);
  const CHROME = 12;
  const minBox = withBismillah ? Math.max(48, w * 0.15) : Math.max(50, w * 0.17);
  const nameBoxW = (a: number, b: number) => Math.max(minBox, Math.ceil(Math.max(5.66 * a, 4.2 * b)) + CHROME);
  const countBoxW = (b: number) => Math.max(minBox, Math.ceil(4.2 * b) + CHROME);
  const bismWant = bismillahSize ?? Math.round(inner * 0.66);
  let t1 = t1Max;
  let t2 = t2Max;
  let bismSize = bismWant;
  if (withBismillah && rowW > 0) {
    const fit = (a: number, b: number) => Math.floor((rowW - nameBoxW(a, b) - countBoxW(b) - 14) / 7.1);
    for (let k = 0; k <= 10; k++) {
      t1 = Math.round(t1Max - (Math.max(0, t1Max - 11) * k) / 10);
      t2 = Math.round(t2Max - (Math.max(0, t2Max - 9) * k) / 10);
      if (fit(t1, t2) >= bismWant) break;
    }
    bismSize = Math.max(12, Math.min(bismWant, fit(t1, t2)));
  }
  // Name in the centre: the side boxes hold the count line at t2 + 1.
  const sideW = countBoxW(t2Max + 1);
  const nameSize = Math.max(11, Math.min(18, Math.round(inner * 0.5), rowW > 0 ? Math.floor((rowW - 2 * sideW - 14) / 7.6) : 18));
  return { t1, t2, t2Max, bismSize, nameSize, nameBoxW, countBoxW, minBox, rowW };
}
