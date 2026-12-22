import React, { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { getReciter } from '@/config/reciters';
import { useT } from '@/i18n';
import { setRange, setRepeatEach, setSpeed, skip, stopAudio, togglePlay, useAudio } from '@/services/quranAudio';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { Chip, IconButton, Row, Sheet, Text } from './ui';

const SPEEDS = [0.75, 1, 1.25, 1.5];

/** Floating mini player shown while a recitation is active. */
export function AudioBar({ bottomInset = 0 }: { bottomInset?: number }) {
  const { t } = useT();
  const { colors } = useTheme();
  const a = useAudio();
  const reciter = getReciter(useSettings((s) => s.reciter));
  const [sheet, setSheet] = useState(false);
  if (a.surah === null) return null;
  const cur = a.ayahs[a.index];
  const lastAyah = a.ayahs[a.ayahs.length - 1]?.ayah ?? 1;
  return (
    <>
      <Animated.View
        entering={FadeInDown}
        exiting={FadeOutDown}
        style={{
          position: 'absolute',
          left: spacing.md,
          right: spacing.md,
          bottom: bottomInset + spacing.md,
          backgroundColor: colors.heroMid,
          borderRadius: radius.xl,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.sm,
          shadowColor: colors.shadow,
          shadowOpacity: 0.25,
          shadowRadius: 16,
          elevation: 12,
        }}
      >
        <Row gap={4}>
          <View style={{ flex: 1, paddingStart: 6 }}>
            <Text variant="label" color="onHero" numberOfLines={1}>
              {`${a.surahName} · ${cur?.surah ?? ''}:${cur?.ayah ?? ''}`}
            </Text>
            <Text variant="caption" color="onHeroMuted" numberOfLines={1}>
              {a.error ? t('audio.error') : `${reciter.name}${a.repeatEach > 1 ? ` · ×${a.repeatEach}` : ''}${a.rangeEnd ? ` · ${t('audio.loopTo', { ayah: a.rangeEnd })}` : ''}`}
            </Text>
          </View>
          <IconButton icon="skip-previous" variant="onHero" size={40} label={t('audio.previous')} onPress={() => skip(-1)} />
          <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.goldSoft, alignItems: 'center', justifyContent: 'center' }}>
            {a.loading ? (
              <ActivityIndicator color="#2C1D00" />
            ) : (
              <IconButton icon={a.playing ? 'pause' : 'play'} size={48} label={a.playing ? t('audio.pause') : t('audio.play')} onPress={togglePlay} color="#2C1D00" />
            )}
          </View>
          <IconButton icon="skip-next" variant="onHero" size={40} label={t('audio.next')} onPress={() => skip(1)} />
          <IconButton icon="tune-vertical" variant="onHero" size={40} label={t('audio.options')} onPress={() => setSheet(true)} />
          <IconButton icon="close" variant="onHero" size={36} label={t('audio.stop')} onPress={stopAudio} />
        </Row>
      </Animated.View>
      <Sheet visible={sheet} onClose={() => setSheet(false)} title={t('audio.options')}>
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
          {t('audio.repeatEach')}
        </Text>
        <Row gap={8} wrap style={{ marginTop: 8 }}>
          {[1, 2, 3, 5, 7, 10].map((n) => (
            <Chip key={n} label={n === 1 ? t('audio.noRepeat') : `×${n}`} selected={a.repeatEach === n} onPress={() => setRepeatEach(n)} />
          ))}
        </Row>
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.lg }}>
          {t('audio.speed')}
        </Text>
        <Row gap={8} wrap style={{ marginTop: 8 }}>
          {SPEEDS.map((s) => (
            <Chip key={s} label={`${s}×`} selected={a.speed === s} onPress={() => setSpeed(s)} />
          ))}
        </Row>
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.lg }}>
          {t('audio.loopRange')}
        </Text>
        <Row gap={8} wrap style={{ marginTop: 8 }}>
          <Chip label={t('audio.loopOff')} selected={a.rangeEnd === null} onPress={() => setRange(null, false)} />
          {[3, 5, 10].map((n) => {
            const end = Math.min(lastAyah, (cur?.ayah ?? 1) + n - 1);
            return <Chip key={n} label={t('audio.loopNext', { count: n })} selected={a.rangeEnd === end && a.loopRange} onPress={() => setRange(end, true)} />;
          })}
          <Chip label={t('audio.loopSurah')} selected={a.rangeEnd === lastAyah && a.loopRange} onPress={() => setRange(lastAyah, true)} />
        </Row>
        <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: spacing.lg }}>
          {t('audio.memorizeHint')}
        </Text>
      </Sheet>
    </>
  );
}
