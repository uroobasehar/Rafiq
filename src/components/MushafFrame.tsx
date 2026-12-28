import React, { useState } from 'react';
import { Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { inkRoomStyle } from '@/components/ui/Text';
import { titleCardLayout } from '@/core/titleCard';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/tokens';

/** Band widths of the page border, in dp. The side band is wide enough to carry the margin signs. */
export const FRAME = { top: 28, bottom: 24, side: 24, sideNarrow: 12 } as const;

export const PAPER = { light: '#FBF6EA', dark: '#0E1613' } as const;

function frameColors(dark: boolean, gold: string) {
  return {
    paper: dark ? PAPER.dark : PAPER.light,
    band: dark ? '#14201B' : '#F1E7CF',
    motif: gold,
    line: gold,
  };
}

/** A small rounded label sitting on the border, as the printed header and footer cartouches do. */
export function Cartouche({ children, minWidth }: { children: React.ReactNode; minWidth?: number }) {
  const { colors, dark } = useTheme();
  const c = frameColors(dark, colors.gold);
  return (
    <View
      style={{
        minWidth,
        height: 20,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: c.line,
        backgroundColor: c.paper,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <RNText allowFontScaling={false} numberOfLines={1} style={{ fontFamily: fonts.arabic.medium, fontSize: 11.5, lineHeight: 16, color: colors.secondary, textAlign: 'center', ...inkRoomStyle('arabic', 11.5, 16) }}>
        {children}
      </RNText>
    </View>
  );
}

/**
 * A printed-Mushaf page border: an outer rule, a patterned band, and an inner rule around the text. The band carries
 * the header and footer cartouches and, at the side, the margin signs (rows place them there themselves).
 * Children are laid out between the top and bottom bands, full width; each row leaves `side` dp on both sides.
 */
export function MushafFrame({
  id,
  width,
  side,
  header,
  footer,
  children,
  style,
}: {
  id: string;
  width: number;
  side: number;
  /** Shown right → left on the top band (RTL page): [right, centre, left]. */
  header: [React.ReactNode, React.ReactNode, React.ReactNode];
  /** [outer-right, centre, outer-left] on the bottom band. */
  footer: [React.ReactNode, React.ReactNode, React.ReactNode];
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, dark } = useTheme();
  const c = frameColors(dark, colors.gold);
  const [h, setH] = useState(0);
  const pid = `band-${id}`;
  const innerX = side - 3;
  const innerY = FRAME.top - 3;
  return (
    <View style={[{ width }, style]} onLayout={(e) => setH(Math.round(e.nativeEvent.layout.height))}>
      {h > 0 ? (
        <Svg width={width} height={h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <Defs>
            <Pattern id={pid} x={0} y={0} width={12} height={12} patternUnits="userSpaceOnUse">
              <Rect x={0} y={0} width={12} height={12} fill={c.band} />
              <Path d="M6 0.6 L11.4 6 L6 11.4 L0.6 6 Z" fill="none" stroke={c.motif} strokeOpacity={0.55} strokeWidth={0.7} />
              <Circle cx={6} cy={6} r={1.2} fill={c.motif} fillOpacity={0.6} />
              <Circle cx={0} cy={0} r={1} fill={c.motif} fillOpacity={0.45} />
              <Circle cx={12} cy={0} r={1} fill={c.motif} fillOpacity={0.45} />
              <Circle cx={0} cy={12} r={1} fill={c.motif} fillOpacity={0.45} />
              <Circle cx={12} cy={12} r={1} fill={c.motif} fillOpacity={0.45} />
            </Pattern>
          </Defs>
          {/* outer rules */}
          <Rect x={0.75} y={0.75} width={width - 1.5} height={h - 1.5} fill={`url(#${pid})`} stroke={c.line} strokeWidth={1.5} />
          <Rect x={3.5} y={3.5} width={width - 7} height={h - 7} fill="none" stroke={c.line} strokeOpacity={0.7} strokeWidth={0.6} />
          {/* inner text frame: double rule */}
          <Rect x={innerX} y={innerY} width={width - innerX * 2} height={h - innerY - (FRAME.bottom - 3)} fill={c.paper} stroke={c.line} strokeWidth={1.3} />
          <Rect x={innerX + 3} y={innerY + 3} width={width - innerX * 2 - 6} height={h - innerY - (FRAME.bottom - 3) - 6} fill="none" stroke={c.line} strokeOpacity={0.55} strokeWidth={0.6} />
        </Svg>
      ) : null}
      <View style={{ height: FRAME.top, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: side + 6 }}>
        {header.map((x, i) => (
          <View key={i} style={{ flex: i === 1 ? 0 : 1, alignItems: i === 0 ? 'flex-start' : i === 2 ? 'flex-end' : 'center' }}>
            {x}
          </View>
        ))}
      </View>
      <View style={{ paddingVertical: 6 }}>{children}</View>
      <View style={{ height: FRAME.bottom, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: side + 6 }}>
        {footer.map((x, i) => (
          <View key={i} style={{ flex: i === 1 ? 0 : 1, alignItems: i === 0 ? 'flex-start' : i === 2 ? 'flex-end' : 'center' }}>
            {x}
          </View>
        ))}
      </View>
    </View>
  );
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const ar = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

/**
 * A surah heading as printed in Indo-Pak copies, the same for every surah: a patterned band holding the surah's name
 * and number with Makki/Madani on the right, the Bismillah in a central cartouche (the name, for al-Fatihah and
 * at-Tawbah) and the counts of verses and rukus on the left.
 */
/**
 * A surah's title band, in the two forms of printed Indo-Pak copies:
 * - with `bismillah`: the name box on the right, the Bismillah in the centre, the ayah and ruku counts on the left
 *   (for a heading printed on one line with its Bismillah);
 * - without: the ayah count on the right, the name in the centre and the ruku count on the left (al-Fatihah,
 *   whose Bismillah is its first verse; at-Tawbah, which has none; and surahs whose Bismillah follows as its own
 *   text line, like al-Baqarah).
 * The boxes always read right to left, whatever the app's language.
 */
export function SurahTitleCard({
  id,
  surah,
  nameAr,
  ayahCount,
  rukuCount,
  revelation,
  height,
  bismillah,
  bismillahSize,
}: {
  id: string;
  surah: number;
  nameAr: string;
  ayahCount: number;
  rukuCount: number;
  revelation: 'meccan' | 'medinan';
  /** Height of the band. */
  height: number;
  /** The Bismillah for the centre, drawn by the caller in the Mushaf's own font at the given size; null = name in the centre. */
  bismillah: ((size: number, lineHeight: number) => React.ReactNode) | null;
  bismillahSize?: number;
}) {
  const { colors, dark } = useTheme();
  const c = frameColors(dark, colors.gold);
  const [w, setW] = useState(0);
  const h = Math.round(height);
  const inner = h - 8;
  const { t1, t2, t2Max, bismSize, nameSize, nameBoxW, countBoxW, minBox } = titleCardLayout(w, inner, !!bismillah, bismillahSize);
  const pid = `title-${id}`;
  const kind = revelation === 'meccan' ? 'مكية' : 'مدنية';
  const box = {
    height: inner,
    minWidth: minBox,
    paddingHorizontal: 5,
    borderRadius: 5,
    borderWidth: 0.8,
    borderColor: c.line,
    backgroundColor: c.paper,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  };
  const tier = (size: number, bold: boolean) => ({
    fontFamily: bold ? fonts.arabic.bold : fonts.arabic.medium,
    fontSize: size,
    lineHeight: Math.round(size * 1.35),
    color: colors.onSurface,
    textAlign: 'center' as const,
    alignSelf: 'stretch' as const,
    ...inkRoomStyle('arabic', size, Math.round(size * 1.35)),
  });
  const cartouche = { flex: 1, height: inner, borderRadius: inner / 2, borderWidth: 1, borderColor: c.line, backgroundColor: c.paper, alignItems: 'center' as const, justifyContent: 'center' as const, paddingHorizontal: 6 };

  return (
    <View style={{ height: h, justifyContent: 'center' }} onLayout={(e) => setW(Math.round(e.nativeEvent.layout.width))} accessibilityRole="header" accessibilityLabel={`سورة ${nameAr}`}>
      {w > 0 ? (
        <Svg width={w} height={h} style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
          <Defs>
            <Pattern id={pid} x={0} y={0} width={10} height={10} patternUnits="userSpaceOnUse">
              <Rect x={0} y={0} width={10} height={10} fill={c.band} />
              <Path d="M5 0.5 L9.5 5 L5 9.5 L0.5 5 Z" fill="none" stroke={c.motif} strokeOpacity={0.55} strokeWidth={0.6} />
              <Circle cx={5} cy={5} r={1} fill={c.motif} fillOpacity={0.6} />
            </Pattern>
          </Defs>
          <Rect x={0.75} y={0.75} width={w - 1.5} height={h - 1.5} rx={3} fill={`url(#${pid})`} stroke={c.line} strokeWidth={1.3} />
          <Rect x={2.8} y={2.8} width={w - 5.6} height={h - 5.6} rx={2} fill="none" stroke={c.line} strokeOpacity={0.6} strokeWidth={0.5} />
        </Svg>
      ) : null}
      {/* direction rtl: the first box is always on the right, as printed. */}
      <View style={{ flexDirection: 'row', direction: 'rtl', alignItems: 'center', height: h, paddingHorizontal: 4, gap: 5 }}>
        {bismillah ? (
          <>
            <View style={[box, { width: nameBoxW(t1, t2) }]}>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t1, true)}>{`سورة ${nameAr}`}</RNText>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t2, false)}>{`${ar(surah)} · ${kind}`}</RNText>
            </View>
            {/* No clipping: at nearly the page's size the Bismillah's marks may reach just past the cartouche. */}
            <View style={cartouche}>{w > 0 ? bismillah(bismSize, inner - 2) : null}</View>
            <View style={[box, { width: countBoxW(t2) }]}>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t2, false)}>{`آياتها ${ar(ayahCount)}`}</RNText>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t2, false)}>{`ركوعاتها ${ar(rukuCount)}`}</RNText>
            </View>
          </>
        ) : (
          <>
            <View style={box}>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t2Max + 1, false)}>{`آياتها ${ar(ayahCount)}`}</RNText>
            </View>
            <View style={cartouche}>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(nameSize, true)}>
                {`سورة ${nameAr} `}
                <RNText allowFontScaling={false} style={{ fontFamily: fonts.arabic.medium, fontSize: Math.round(nameSize * 0.8) }}>{kind}</RNText>
              </RNText>
            </View>
            <View style={box}>
              <RNText allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={tier(t2Max + 1, false)}>{`ركوعاتها ${ar(rukuCount)}`}</RNText>
            </View>
          </>
        )}
      </View>
    </View>
  );
}
