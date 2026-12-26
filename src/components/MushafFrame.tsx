import React, { useState } from 'react';
import { Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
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
      <RNText numberOfLines={1} style={{ fontFamily: fonts.arabic.medium, fontSize: 11.5, lineHeight: 16, color: colors.secondary, textAlign: 'center' }}>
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
