import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRAYER_ICONS } from '@/components/islamic';
import { Button, Icon, IslamicPattern, Text } from '@/components/ui';
import { PRAYERS, type PrayerName } from '@/core/prayer';
import { getVoice, VOICE_ASSETS, voiceSource } from '@/config/sounds';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { markPrayer } from '@/viewmodels/actions';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

/** Full-screen Azan shown when a prayer alert arrives while the app is open. */
export default function AzanScreen() {
  const params = useLocalSearchParams<{ prayer?: string; auto?: string }>();
  const prayer = (PRAYERS as readonly string[]).includes(params.prayer ?? '') ? (params.prayer as PrayerName) : 'dhuhr';
  const { t } = useT();
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const voiceId = useSettings((s) => (prayer === 'fajr' ? s.notifications.fajrVoice : s.notifications.voice));
  const asset = voiceSource(getVoice(voiceId)) ?? VOICE_ASSETS.adhan_emerald;
  const player = useAudioPlayer(asset);
  const status = useAudioPlayerStatus(player);
  const pt = usePrayerTimes(30_000);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (params.auto === '1') player.play();
    pulse.value = withRepeat(withTiming(1.12, { duration: 1400 }), -1, true);
    return () => player.pause();
  }, [player, params.auto, pulse]);

  const ring = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }], opacity: 2 - pulse.value }));
  const name = prayer === 'dhuhr' && pt.today.isFriday ? t('prayers.jumuah') : t(`prayers.${prayer}`);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: insets.top, paddingBottom: insets.bottom + spacing.xl }}>
      <LinearGradient colors={[colors.heroStart, colors.heroMid, colors.heroEnd]} style={{ position: 'absolute', width, height }} />
      <IslamicPattern width={width} height={height} opacity={0.07} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, paddingHorizontal: spacing.xl }}>
        <View style={{ width: 170, height: 170, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={[{ position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 2, borderColor: colors.goldSoft }, ring]} />
          <View style={{ width: 128, height: 128, borderRadius: 64, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={PRAYER_ICONS[prayer]} size={64} color={colors.goldSoft} />
          </View>
        </View>
        <Text script="arabic" weight="bold" size={40} color={colors.goldSoft} align="center">
          اللَّهُ أَكْبَرُ
        </Text>
        <Text variant="display" color="onHero" align="center">
          {name}
        </Text>
        <Text variant="title" color="onHeroMuted" align="center">
          {pt.formatTime(pt.today[prayer])} · {pt.location.city}
        </Text>
        <Text variant="body" color="onHeroMuted" align="center">
          {prayer === 'fajr' ? t('notif.prayerBodyFajr') : t('azan.callToPrayer')}
        </Text>
      </View>
      <View style={{ width: '100%', paddingHorizontal: spacing.xl, gap: spacing.md }}>
        <Button
          label={t('azan.prayed')}
          variant="gold"
          size="lg"
          icon="check-circle"
          onPress={() => {
            player.pause();
            void markPrayer(pt.todayKey, prayer, 'ontime', pt.todayKey);
            router.back();
          }}
        />
        <Button label={status.playing ? t('azan.stop') : t('azan.play')} variant="onHero" size="lg" icon={status.playing ? 'stop' : 'play'} style={{ borderWidth: 1, borderColor: 'rgba(255,255,255,0.5)' }} onPress={() => (status.playing ? player.pause() : player.play())} />
        <Button label={t('common.close')} variant="onHero" onPress={() => { player.pause(); router.back(); }} style={{ alignSelf: 'center' }} />
      </View>
    </View>
  );
}
