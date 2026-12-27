import { ayahOfTheHour, DAILY_AYAHS, hourlyAyahIndex, localHourNumber } from '@/core/dailyContent';
import { getPalette, SCHEME_IDS } from '@/theme/schemes';
import { light } from '@/theme/tokens';

describe('hourly ayah', () => {
  it('changes at the local top of the hour', () => {
    // 10:59:59 and 11:00:00 in Karachi (UTC+5) are 05:59:59 and 06:00:00 UTC.
    const a = new Date(Date.UTC(2026, 11, 22, 5, 59, 59));
    const b = new Date(Date.UTC(2026, 11, 22, 6, 0, 0));
    expect(localHourNumber(b, 'Asia/Karachi') - localHourNumber(a, 'Asia/Karachi')).toBe(1);
    expect(ayahOfTheHour(a, 'Asia/Karachi')).not.toEqual(ayahOfTheHour(b, 'Asia/Karachi'));
    // India is half an hour ahead of Pakistan, so the hour turns 30 minutes earlier there.
    const c = new Date(Date.UTC(2026, 11, 22, 5, 30, 0));
    expect(localHourNumber(c, 'Asia/Kolkata')).toBe(localHourNumber(b, 'Asia/Karachi') + 5 - 5);
  });

  it('cycles through every curated verse before repeating', () => {
    const seen = new Set<number>();
    for (let h = 0; h < DAILY_AYAHS.length; h++) seen.add(hourlyAyahIndex(h));
    expect(seen.size).toBe(DAILY_AYAHS.length);
  });
});

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

describe('colour schemes', () => {
  it.each(SCHEME_IDS.flatMap((id) => [[id, false], [id, true]] as const))('%s (dark: %s) has every colour role with readable text', (id, dark) => {
    const p = getPalette(id, dark);
    expect(Object.keys(p).sort()).toEqual(Object.keys(light).sort());
    const hex = (v: string) => v.startsWith('#');
    // Body text on backgrounds and surfaces: WCAG AA (4.5:1).
    for (const bg of [p.background, p.surface, p.surfaceContainer, p.surfaceContainerHigh]) {
      if (hex(bg)) expect(contrast(p.onSurface, bg)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(p.onSurfaceVariant, p.surface)).toBeGreaterThanOrEqual(4.5);
    // Buttons and containers.
    expect(contrast(p.onPrimary, p.primary)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onPrimaryContainer, p.primaryContainer)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.primary, p.surface)).toBeGreaterThanOrEqual(3);
    // White hero text on the hero gradient.
    for (const h of [p.heroStart, p.heroMid, p.heroEnd]) expect(contrast('#FFFFFF', h)).toBeGreaterThanOrEqual(4.5);
  });

  it('falls back to the default (royal) scheme for an unknown one', () => {
    expect(getPalette('nope' as never, false).primary).toBe(getPalette('royal', false).primary);
    expect(getPalette('emerald', false).primary).toBe(light.primary);
  });
});
