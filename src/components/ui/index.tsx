import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch as RNSwitch,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient as SvgGradient, Path, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, type Palette } from '@/theme/tokens';
import { Text } from './Text';

export { SIZES as TEXT_SIZES, Text } from './Text';
export type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

const DIRECTIONAL = new Set<string>(['chevron-left', 'chevron-right', 'arrow-left', 'arrow-right', 'chevron-double-left', 'chevron-double-right', 'arrow-top-right', 'page-next-outline', 'page-previous-outline']);

export function Icon({ name, size = 22, color = 'onSurfaceVariant', style }: { name: IconName; size?: number; color?: keyof Palette | (string & {}); style?: StyleProp<ViewStyle> }) {
  const t = useTheme();
  const c = (t.colors as unknown as Record<string, string>)[color] ?? color;
  const flip = t.isRTL && DIRECTIONAL.has(name as string);
  return (
    <View style={[flip && { transform: [{ scaleX: -1 }] }, style]} importantForAccessibility="no-hide-descendants">
      <MaterialCommunityIcons name={name} size={size * t.scale} color={c} />
    </View>
  );
}

export function haptic(kind: 'light' | 'medium' | 'success' | 'select' = 'light') {
  if (Platform.OS === 'web') return;
  try {
    if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else if (kind === 'select') void Haptics.selectionAsync();
    else void Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  } catch {
    // haptics are best-effort
  }
}

// ───────────────────────── Surfaces

type CardVariant = 'elevated' | 'filled' | 'outlined' | 'tonal' | 'gold';

export interface CardProps extends Omit<PressableProps, 'style' | 'children'> {
  variant?: CardVariant;
  padding?: number;
  style?: StyleProp<ViewStyle>;
  children?: React.ReactNode;
}

export function Card({ variant = 'elevated', padding = spacing.lg, style, children, onPress, ...rest }: CardProps) {
  const { colors, dark } = useTheme();
  const bg =
    variant === 'tonal'
      ? colors.primaryContainer
      : variant === 'gold'
        ? colors.secondaryContainer
        : variant === 'filled'
          ? colors.surfaceContainer
          : variant === 'outlined'
            ? 'transparent'
            : colors.surface;
  const base: ViewStyle = {
    backgroundColor: bg,
    borderRadius: radius.lg,
    padding,
    borderWidth: variant === 'outlined' || (variant === 'elevated' && dark) ? StyleSheet.hairlineWidth * 2 : 0,
    borderColor: colors.outlineVariant,
    ...(variant === 'elevated' && !dark
      ? { shadowColor: colors.shadow, shadowOpacity: 0.07, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 2 }
      : null),
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      android_ripple={{ color: colors.primary + '22', borderless: false }}
      style={({ pressed }) => [base, { overflow: 'hidden' }, pressed && Platform.OS === 'ios' && { opacity: 0.85 }, style]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}

export function Row({ children, gap = spacing.sm, align = 'center', justify, style, wrap }: { children: React.ReactNode; gap?: number; align?: ViewStyle['alignItems']; justify?: ViewStyle['justifyContent']; style?: StyleProp<ViewStyle>; wrap?: boolean }) {
  return <View style={[{ flexDirection: 'row', alignItems: align, justifyContent: justify, gap, flexWrap: wrap ? 'wrap' : 'nowrap' }, style]}>{children}</View>;
}

export function Spacer({ size = spacing.md }: { size?: number }) {
  return <View style={{ height: size, width: size }} />;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { colors } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.outlineVariant, marginStart: inset }} />;
}

// ───────────────────────── Buttons

/** `onHero` is a text button for the emerald hero/gradient surfaces. */
type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'gold' | 'onHero';

export function Button({
  label,
  onPress,
  variant = 'filled',
  icon,
  disabled,
  loading,
  size = 'md',
  style,
  accessibilityLabel,
  full,
}: {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  size?: 'sm' | 'md' | 'lg';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  full?: boolean;
}) {
  const { colors } = useTheme();
  const map: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    filled: { bg: colors.primary, fg: colors.onPrimary },
    tonal: { bg: colors.primaryContainer, fg: colors.onPrimaryContainer },
    outlined: { bg: 'transparent', fg: colors.primary, border: colors.outline },
    text: { bg: 'transparent', fg: colors.primary },
    gold: { bg: colors.secondary, fg: colors.onSecondary },
    onHero: { bg: 'transparent', fg: colors.goldSoft },
  };
  const c = map[variant];
  const h = size === 'sm' ? 36 : size === 'lg' ? 54 : 46;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptic('light');
        onPress?.();
      }}
      android_ripple={{ color: c.fg + '33' }}
      style={({ pressed }) => [
        {
          height: h,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          borderRadius: radius.pill,
          backgroundColor: c.bg,
          borderWidth: c.border ? 1 : 0,
          borderColor: c.border,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: disabled ? 0.45 : pressed && Platform.OS === 'ios' ? 0.8 : 1,
          overflow: 'hidden',
          alignSelf: full ? 'stretch' : 'auto',
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={c.fg} size="small" /> : icon ? <Icon name={icon} size={size === 'sm' ? 18 : 20} color={c.fg} /> : null}
      <Text variant={size === 'sm' ? 'label' : 'subtitle'} weight="semibold" color={c.fg} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} align="center" style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  label,
  variant = 'standard',
  size = 44,
  color,
  disabled,
  selected,
}: {
  icon: IconName;
  onPress?: () => void;
  label: string;
  variant?: 'standard' | 'filled' | 'tonal' | 'onHero';
  size?: number;
  color?: string;
  disabled?: boolean;
  selected?: boolean;
}) {
  const { colors } = useTheme();
  const bg =
    variant === 'filled'
      ? colors.primary
      : variant === 'tonal'
        ? colors.primaryContainer
        : variant === 'onHero'
          ? 'rgba(255,255,255,0.16)'
          : selected
            ? colors.secondaryContainer
            : 'transparent';
  const fg =
    color ??
    (variant === 'filled'
      ? colors.onPrimary
      : variant === 'tonal'
        ? colors.onPrimaryContainer
        : variant === 'onHero'
          ? '#FFFFFF'
          : selected
            ? colors.onSecondaryContainer
            : colors.onSurfaceVariant);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      hitSlop={6}
      disabled={disabled}
      onPress={() => {
        haptic('select');
        onPress?.();
      }}
      android_ripple={{ color: fg + '33', borderless: true, radius: size / 2 }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: disabled ? 0.4 : pressed && Platform.OS === 'ios' ? 0.7 : 1,
      })}
    >
      <Icon name={icon} size={size * 0.5} color={fg} />
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, icon, compact }: { label: string; selected?: boolean; onPress?: () => void; icon?: IconName; compact?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        haptic('select');
        onPress?.();
      }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: compact ? 10 : 14,
        height: compact ? 30 : 36,
        borderRadius: radius.pill,
        backgroundColor: selected ? colors.secondaryContainer : colors.surfaceContainer,
        borderWidth: 1,
        borderColor: selected ? colors.gold : colors.outlineVariant,
      }}
    >
      {icon ? <Icon name={icon} size={16} color={selected ? 'onSecondaryContainer' : 'onSurfaceVariant'} /> : null}
      <Text variant="label" color={selected ? 'onSecondaryContainer' : 'onSurfaceVariant'} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void }) {
  const { colors } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', backgroundColor: colors.surfaceContainer, borderRadius: radius.pill, padding: 4, gap: 4 }}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              haptic('select');
              onChange(o.value);
            }}
            style={{
              flex: 1,
              minHeight: 38,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'row',
              gap: 6,
              paddingHorizontal: 6,
              paddingVertical: 4,
              backgroundColor: active ? colors.surface : 'transparent',
              ...(active ? { shadowColor: colors.shadow, shadowOpacity: 0.08, shadowRadius: 6, elevation: 1 } : null),
            }}
          >
            {o.icon ? <Icon name={o.icon} size={16} color={active ? 'primary' : 'onSurfaceVariant'} /> : null}
            <Text variant="label" color={active ? 'primary' : 'onSurfaceVariant'} numberOfLines={2} align="center" style={{ flexShrink: 1 }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ───────────────────────── Lists & controls

export function ListItem({
  title,
  subtitle,
  icon,
  iconColor = 'primary',
  iconBg,
  trailing,
  value,
  onPress,
  chevron,
  disabled,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  icon?: IconName;
  iconColor?: keyof Palette | (string & {});
  iconBg?: string;
  trailing?: React.ReactNode;
  value?: string;
  onPress?: () => void;
  chevron?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { colors } = useTheme();
  const content = (
    <>
      {icon ? (
        <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: iconBg ?? colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={21} color={iconColor} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="subtitle" weight="semibold" numberOfLines={3}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="bodySmall" color="onSurfaceVariant" numberOfLines={4}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text variant="bodySmall" color="primary" weight="semibold" numberOfLines={1} style={{ maxWidth: 150 }}>
          {value}
        </Text>
      ) : null}
      {trailing}
      {chevron ? <Icon name="chevron-right" size={22} color="outline" /> : null}
    </>
  );
  const style: ViewStyle = { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: spacing.lg, minHeight: 60, opacity: disabled ? 0.5 : 1 };
  if (!onPress) return <View style={style}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle, value].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={onPress}
      android_ripple={{ color: colors.primary + '1A' }}
      style={({ pressed }) => [style, pressed && Platform.OS === 'ios' && { backgroundColor: colors.surfaceContainer }]}
    >
      {content}
    </Pressable>
  );
}

export function Switch({ value, onValueChange, label }: { value: boolean; onValueChange: (v: boolean) => void; label?: string }) {
  const { colors } = useTheme();
  return (
    <RNSwitch
      accessibilityLabel={label}
      value={value}
      onValueChange={(v) => {
        haptic('select');
        onValueChange(v);
      }}
      trackColor={{ false: colors.surfaceContainerHighest, true: colors.primary }}
      thumbColor={Platform.OS === 'android' ? (value ? colors.onPrimary : colors.outline) : undefined}
      ios_backgroundColor={colors.surfaceContainerHighest}
    />
  );
}

export function SwitchRow({ title, subtitle, value, onValueChange, icon }: { title: string; subtitle?: string; value: boolean; onValueChange: (v: boolean) => void; icon?: IconName }) {
  return <ListItem title={title} subtitle={subtitle} icon={icon} onPress={() => onValueChange(!value)} trailing={<Switch value={value} onValueChange={onValueChange} label={title} />} accessibilityLabel={title} />;
}

export function Stepper({ value, onChange, min, max, step = 1, format, label }: { value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string; label: string }) {
  const { colors } = useTheme();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <View accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: format ? format(value) : String(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(clamp(value + (e.nativeEvent.actionName === 'increment' ? step : -step)))}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surfaceContainer, borderRadius: radius.pill, padding: 3 }}>
      <IconButton icon="minus" label={`${label} −`} size={34} onPress={() => onChange(clamp(value - step))} disabled={value <= min} />
      <Text variant="label" weight="bold" align="center" style={{ minWidth: 44 }} tabular>
        {format ? format(value) : String(value)}
      </Text>
      <IconButton icon="plus" label={`${label} +`} size={34} onPress={() => onChange(clamp(value + step))} disabled={value >= max} />
    </View>
  );
}

export function SectionHeader({ title, action, onAction, icon }: { title: string; action?: string; onAction?: () => void; icon?: IconName }) {
  return (
    <Row justify="space-between" style={{ paddingHorizontal: 4, marginTop: spacing.lg, marginBottom: spacing.sm }}>
      <Row gap={8} style={{ flex: 1, flexShrink: 1 }}>
        {icon ? <Icon name={icon} size={18} color="secondary" /> : null}
        <Text variant="title" weight="bold" style={{ flexShrink: 1 }}>
          {title}
        </Text>
      </Row>
      {action ? (
        <Pressable accessibilityRole="button" onPress={onAction} hitSlop={10} style={{ flexShrink: 0, marginStart: 12 }}>
          <Text variant="label" color="primary">
            {action}
          </Text>
        </Pressable>
      ) : null}
    </Row>
  );
}

export function Badge({ label, tone = 'gold', icon }: { label: string; tone?: 'gold' | 'emerald' | 'neutral' | 'success' | 'warning' | 'error'; icon?: IconName }) {
  const { colors } = useTheme();
  const map = {
    gold: [colors.secondaryContainer, colors.onSecondaryContainer],
    emerald: [colors.primaryContainer, colors.onPrimaryContainer],
    neutral: [colors.surfaceContainerHigh, colors.onSurfaceVariant],
    success: [colors.successContainer, colors.success],
    warning: [colors.warningContainer, colors.warning],
    error: [colors.errorContainer, colors.error],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 9, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: bg }}>
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text variant="caption" weight="bold" color={fg} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

// ───────────────────────── Progress

export function ProgressRing({ progress, size = 64, stroke = 6, color, track, children }: { progress: number; size?: number; stroke?: number; color?: string; track?: string; children?: React.ReactNode }) {
  const { colors } = useTheme();
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress || 0));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(p * 100) }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track ?? colors.surfaceContainerHighest} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color ?? colors.primary}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children}
    </View>
  );
}

export function ProgressBar({ progress, color, height = 8, track }: { progress: number; color?: string; height?: number; track?: string }) {
  const { colors } = useTheme();
  const w = useSharedValue(0);
  useEffect(() => {
    w.value = withTiming(Math.max(0, Math.min(1, progress || 0)), { duration: 500 });
  }, [progress, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value * 100}%` }));
  return (
    <View style={{ height, borderRadius: height, backgroundColor: track ?? colors.surfaceContainerHighest, overflow: 'hidden' }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round((progress || 0) * 100) }}>
      <Animated.View style={[{ height, borderRadius: height, backgroundColor: color ?? colors.primary }, style]} />
    </View>
  );
}

// ───────────────────────── Decorative

/** Eight-fold star lattice drawn with react-native-svg — the app's signature pattern. */
export function IslamicPattern({ width, height, color = '#FFFFFF', opacity = 0.08, cell = 56 }: { width: number; height: number; color?: string; opacity?: number; cell?: number }) {
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const s = cell;
  const star = (cx: number, cy: number) => {
    const r1 = s * 0.42;
    const r2 = s * 0.2;
    let d = '';
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = (Math.PI / 8) * i - Math.PI / 2;
      d += `${i === 0 ? 'M' : 'L'}${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    }
    return d + 'Z';
  };
  const paths: string[] = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) paths.push(star(x * s, y * s));
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <G stroke={color} strokeOpacity={opacity} strokeWidth={1} fill="none">
        <Path d={paths.join(' ')} />
        {Array.from({ length: rows }).map((_, y) => (
          <Rect key={y} x={0} y={y * s - s / 2} width={width} height={s} fill="none" stroke="none" />
        ))}
      </G>
    </Svg>
  );
}

export function HeroCard({ children, style, compact }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; compact?: boolean }) {
  const { colors } = useTheme();
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  return (
    <View
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={[{ borderRadius: radius.xl, overflow: 'hidden', padding: compact ? spacing.lg : spacing.xl }, style]}
    >
      <LinearGradient colors={[colors.heroStart, colors.heroMid, colors.heroEnd]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      {size.w > 0 ? <IslamicPattern width={size.w} height={size.h} opacity={0.07} /> : null}
      <Svg width={180} height={180} style={{ position: 'absolute', top: -50, end: -40, opacity: 0.18 }} pointerEvents="none">
        <Defs>
          <SvgGradient id="g" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#F3D27A" />
            <Stop offset="1" stopColor="#C08A2E" />
          </SvgGradient>
        </Defs>
        <G transform="translate(90 90)">
          <Rect x={-55} y={-55} width={110} height={110} rx={8} fill="url(#g)" />
          <Rect x={-55} y={-55} width={110} height={110} rx={8} fill="url(#g)" transform="rotate(45)" />
        </G>
      </Svg>
      {children}
    </View>
  );
}

export function EmptyState({ icon, title, message, action, onAction }: { icon: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: spacing.xxxl, gap: spacing.md }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={34} color="onSecondaryContainer" />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      {message ? (
        <Text variant="body" color="onSurfaceVariant" align="center">
          {message}
        </Text>
      ) : null}
      {action ? <Button label={action} onPress={onAction} variant="tonal" /> : null}
    </View>
  );
}

/** `compact` lets three tiles share one row on narrow phones (no minimum width). */
export function StatTile({ icon, value, label, tint, compact }: { icon: IconName; value: string; label: string; tint?: string; compact?: boolean }) {
  const { colors } = useTheme();
  const c = tint ?? colors.primary;
  return (
    <Card variant="filled" padding={spacing.md} style={{ flex: 1, minWidth: compact ? 0 : 140, gap: 6 }}>
      <View style={{ width: 34, height: 34, borderRadius: 12, backgroundColor: c + '22', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={19} color={c} />
      </View>
      <Text variant="headline" weight="heavy" script="latin" numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="caption" color="onSurfaceVariant" numberOfLines={2}>
        {label}
      </Text>
    </Card>
  );
}

/** Minimal accessible bar chart (values 0..max). */
export function BarChart({ data, max, height = 120, color, highlightLast }: { data: { label: string; value: number; secondary?: number }[]; max?: number; height?: number; color?: string; highlightLast?: boolean }) {
  const { colors } = useTheme();
  const m = Math.max(1, max ?? Math.max(...data.map((d) => d.value)));
  return (
    <View accessibilityRole="image" accessibilityLabel={data.map((d) => `${d.label}: ${d.value}`).join(', ')}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 8 }}>
        {data.map((d, i) => {
          const h = Math.max(4, (d.value / m) * (height - 18));
          const active = highlightLast && i === data.length - 1;
          return (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height }}>
              <Text variant="caption" color="onSurfaceVariant" script="latin" align="center">
                {d.value || ''}
              </Text>
              <View style={{ width: '70%', height: h, borderRadius: 8, backgroundColor: active ? colors.gold : (color ?? colors.primary), opacity: d.value ? 1 : 0.25 }} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
        {data.map((d, i) => (
          <Text key={i} variant="caption" color="onSurfaceVariant" align="center" style={{ flex: 1 }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  );
}

// ───────────────────────── Sheet

export function Sheet({ visible, onClose, title, children, scroll = true }: { visible: boolean; onClose: () => void; title?: string; children: React.ReactNode; scroll?: boolean }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const y = useSharedValue(40);
  useEffect(() => {
    y.value = visible ? withSpring(0, { damping: 18, stiffness: 180 }) : 40;
  }, [visible, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={{ flex: 1, backgroundColor: colors.scrim }} onPress={onClose} accessibilityLabel={t('common.close')} accessibilityRole="button" />
      <Animated.View
        style={[
          {
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            maxHeight: '88%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.xl,
            borderTopRightRadius: radius.xl,
            paddingBottom: Platform.OS === 'ios' ? 34 : 20,
          },
          anim,
        ]}
      >
        <View style={{ alignItems: 'center', paddingTop: 10 }}>
          <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: colors.outlineVariant }} />
        </View>
        {title ? (
          <Row justify="space-between" style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.md, paddingBottom: spacing.sm }}>
            <Text variant="title" style={{ flex: 1 }}>
              {title}
            </Text>
            <IconButton icon="close" label={t('common.close')} onPress={onClose} size={38} />
          </Row>
        ) : null}
        {scroll ? (
          <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: spacing.lg }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={{ paddingHorizontal: spacing.xl }}>{children}</View>
        )}
      </Animated.View>
    </Modal>
  );
}
