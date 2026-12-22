import * as Location from 'expo-location';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { Screen } from '@/components/Screen';
import { Badge, Button, Card, haptic, Icon, Row, Text } from '@/components/ui';
import { angleDelta, compassPoint, distanceToKaabaKm, qiblaBearing, smoothHeading } from '@/core/qibla';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { useLocation } from '@/viewmodels/common';

const ALIGN_TOLERANCE = 4;

function Dial({ size, bearing }: { size: number; bearing: number }) {
  const { colors } = useTheme();
  const c = size / 2;
  const r = c - 6;
  const ticks = Array.from({ length: 72 }, (_, i) => i * 5);
  const kx = c + (r - 34) * Math.sin((bearing * Math.PI) / 180);
  const ky = c - (r - 34) * Math.cos((bearing * Math.PI) / 180);
  return (
    <Svg width={size} height={size}>
      <Circle cx={c} cy={c} r={r} fill={colors.surface} stroke={colors.outlineVariant} strokeWidth={2} />
      <Circle cx={c} cy={c} r={r - 26} fill="none" stroke={colors.gold} strokeOpacity={0.4} strokeWidth={1} />
      {ticks.map((d) => {
        const major = d % 30 === 0;
        const a = (d * Math.PI) / 180;
        const r1 = r - (major ? 16 : 9);
        return (
          <Line key={d} x1={c + r1 * Math.sin(a)} y1={c - r1 * Math.cos(a)} x2={c + (r - 3) * Math.sin(a)} y2={c - (r - 3) * Math.cos(a)} stroke={major ? colors.onSurface : colors.outline} strokeWidth={major ? 2 : 1} />
        );
      })}
      {(['N', 'E', 'S', 'W'] as const).map((l, i) => {
        const a = (i * 90 * Math.PI) / 180;
        return (
          <SvgText key={l} x={c + (r - 44) * Math.sin(a)} y={c - (r - 44) * Math.cos(a) + 7} fontSize={20} fontFamily={fonts.latin.bold} fill={l === 'N' ? colors.error : colors.onSurfaceVariant} textAnchor="middle">
            {l}
          </SvgText>
        );
      })}
      {/* Qibla direction ray + Kaaba */}
      <Line x1={c} y1={c} x2={kx} y2={ky} stroke={colors.gold} strokeWidth={3} strokeDasharray="6 6" />
      <G x={kx} y={ky}>
        <Circle r={22} fill={colors.secondaryContainer} stroke={colors.gold} strokeWidth={2} />
        <Path d="M-10,-7 L10,-7 L10,10 L-10,10 Z" fill="#1E1E1E" />
        <Path d="M-10,-3 L10,-3" stroke={colors.gold} strokeWidth={2.5} />
      </G>
    </Svg>
  );
}

export default function QiblaScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { location } = useLocation();
  const size = Math.min(width - 48, 340);
  const bearing = qiblaBearing(location.latitude, location.longitude);
  const distance = distanceToKaabaKm(location.latitude, location.longitude);
  const [heading, setHeading] = useState<number | null>(null);
  const [accuracy, setAccuracy] = useState<number>(3);
  const [unavailable, setUnavailable] = useState(Platform.OS === 'web');
  const [attempt, setAttempt] = useState(0);
  const smoothed = useRef<number | null>(null);
  const rotation = useSharedValue(0);
  const wasAligned = useRef(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: Location.LocationSubscription | null = null;
    let alive = true;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (!perm.granted) {
          setUnavailable(true);
          return;
        }
        sub = await Location.watchHeadingAsync((h) => {
          if (!alive) return;
          const raw = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          smoothed.current = smoothHeading(smoothed.current, raw, 0.2);
          setHeading(smoothed.current);
          setAccuracy(h.accuracy);
        });
      } catch {
        setUnavailable(true);
      }
    })();
    return () => {
      alive = false;
      sub?.remove();
    };
  }, [attempt]);

  // Rotate the dial opposite to the device heading, taking the short way round.
  useEffect(() => {
    if (heading === null) return;
    const target = -heading;
    const cur = rotation.value;
    rotation.value = withSpring(cur + angleDelta(target, cur), { damping: 20, stiffness: 120 });
  }, [heading, rotation]);

  const dialStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const delta = heading === null ? null : angleDelta(bearing, heading);
  const aligned = delta !== null && Math.abs(delta) <= ALIGN_TOLERANCE;

  useEffect(() => {
    if (aligned && !wasAligned.current) haptic('success');
    wasAligned.current = aligned;
  }, [aligned]);

  return (
    <Screen back title={t('features.qibla')} subtitle={location.city}>
      <Card style={{ alignItems: 'center', paddingVertical: spacing.xxl }}>
        <View style={{ width: size, height: size + 30, alignItems: 'center' }}>
          {/* fixed pointer */}
          <Svg width={40} height={30} style={{ zIndex: 2 }}>
            <Polygon points="20,28 6,2 34,2" fill={aligned ? colors.success : colors.primary} />
          </Svg>
          <Animated.View style={[{ width: size, height: size }, unavailable ? { transform: [{ rotate: '0deg' }] } : dialStyle]}>
            <Dial size={size} bearing={bearing} />
          </Animated.View>
        </View>
        <View style={{ alignItems: 'center', marginTop: spacing.lg, gap: 6 }}>
          {unavailable ? (
            <Badge tone="warning" icon="compass-off-outline" label={t('qibla.noSensor')} />
          ) : aligned ? (
            <Badge tone="success" icon="check-circle" label={t('qibla.aligned')} />
          ) : delta !== null ? (
            <Text variant="subtitle" color="onSurfaceVariant" align="center">
              {delta > 0 ? t('qibla.turnRight', { deg: Math.round(Math.abs(delta)) }) : t('qibla.turnLeft', { deg: Math.round(Math.abs(delta)) })}
            </Text>
          ) : (
            <Text variant="bodySmall" color="onSurfaceVariant">
              {t('qibla.calibrating')}
            </Text>
          )}
          <Text variant="display" weight="heavy" script="latin" color={aligned ? colors.success : colors.onSurface}>
            {`${Math.round(bearing)}°`}
          </Text>
          <Text variant="bodySmall" color="onSurfaceVariant" align="center">
            {t('qibla.bearingFromNorth', { deg: Math.round(bearing) })} · {compassPoint(bearing)}
          </Text>
        </View>
      </Card>
      <Row gap={spacing.sm}>
        <Card variant="filled" style={{ flex: 1, gap: 4 }}>
          <Icon name="map-marker-distance" color="primary" />
          <Text variant="title" script="latin">{`${Math.round(distance).toLocaleString('en-US')} km`}</Text>
          <Text variant="caption" color="onSurfaceVariant">
            {t('qibla.distance')}
          </Text>
        </Card>
        <Card variant="filled" style={{ flex: 1, gap: 4 }}>
          <Icon name="compass-rose" color="secondary" />
          <Text variant="title" script="latin">{heading === null ? '—' : `${Math.round(heading)}°`}</Text>
          <Text variant="caption" color="onSurfaceVariant">
            {t('qibla.heading')}
          </Text>
        </Card>
      </Row>
      {accuracy < 2 && !unavailable ? (
        <Card variant="gold">
          <Row gap={12} align="flex-start">
            <Icon name="rotate-3d-variant" color="onSecondaryContainer" />
            <Text variant="bodySmall" color="onSecondaryContainer" style={{ flex: 1 }}>
              {t('qibla.calibrate')}
            </Text>
          </Row>
        </Card>
      ) : null}
      <Card variant="filled">
        <Row gap={12} align="flex-start">
          <Icon name="information-outline" color="onSurfaceVariant" />
          <Text variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
            {t('qibla.tips')}
          </Text>
        </Row>
      </Card>
      {unavailable && Platform.OS !== 'web' ? <Button label={t('qibla.retry')} variant="tonal" onPress={() => {
            setUnavailable(false);
            setAttempt((a) => a + 1);
          }} /> : null}
    </Screen>
  );
}
