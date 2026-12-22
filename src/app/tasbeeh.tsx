import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { ArabicText } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, IconButton, Row, Sheet, Text } from '@/components/ui';
import { deleteCustomDhikr, getCustomDhikr, getDhikrTotal, saveCustomDhikr, type CustomDhikr } from '@/data/repositories/activityRepository';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { saveTasbeeh } from '@/viewmodels/actions';
import { useAsync, useToday } from '@/viewmodels/common';

interface Step {
  id: string;
  ar: string;
  tr: string;
  target: number;
}
interface Preset {
  id: string;
  label: string;
  steps: Step[];
}

const D = {
  subhanallah: { id: 'subhanallah', ar: 'سُبْحَانَ اللَّهِ', tr: 'SubḥānAllāh' },
  alhamdulillah: { id: 'alhamdulillah', ar: 'الْحَمْدُ لِلَّهِ', tr: 'Al-ḥamdu lillāh' },
  allahuakbar: { id: 'allahuakbar', ar: 'اللَّهُ أَكْبَرُ', tr: 'Allāhu akbar' },
  tahlil: { id: 'tahlil', ar: 'لَا إِلَهَ إِلَّا اللَّهُ', tr: 'Lā ilāha illā llāh' },
  tahlilFull: { id: 'tahlil-full', ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ', tr: 'Lā ilāha illā llāhu waḥdahū lā sharīka lah…' },
  istighfar: { id: 'istighfar', ar: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ', tr: 'Astaghfirullāha wa atūbu ilayh' },
  salawat: { id: 'salawat', ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ', tr: 'Allāhumma ṣalli ʿalā Muḥammad' },
  bihamdihi: { id: 'bihamdihi', ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', tr: 'SubḥānAllāhi wa bi-ḥamdih' },
  hawqala: { id: 'hawqala', ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', tr: 'Lā ḥawla wa lā quwwata illā billāh' },
};

export default function TasbeehScreen() {
  const params = useLocalSearchParams<{ preset?: string }>();
  const { t } = useT();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const today = useToday();
  const hapticsOn = useSettings((s) => s.tasbeehHaptics);
  const setSettings = useSettings((s) => s.set);
  const custom = useAsync(getCustomDhikr, []);
  const todayTotal = useAsync(() => getDhikrTotal(today), [today]);
  const lifetime = useAsync(() => getDhikrTotal(), []);

  const presets: Preset[] = useMemo(
    () => [
      { id: 'after-prayer', label: t('tasbeeh.afterPrayer'), steps: [{ ...D.subhanallah, target: 33 }, { ...D.alhamdulillah, target: 33 }, { ...D.allahuakbar, target: 33 }, { ...D.tahlilFull, target: 1 }] },
      { id: 'sleep', label: t('tasbeeh.beforeSleep'), steps: [{ ...D.subhanallah, target: 33 }, { ...D.alhamdulillah, target: 33 }, { ...D.allahuakbar, target: 34 }] },
      { id: 'subhanallah', label: 'SubḥānAllāh', steps: [{ ...D.subhanallah, target: 33 }] },
      { id: 'alhamdulillah', label: 'Al-ḥamdu lillāh', steps: [{ ...D.alhamdulillah, target: 33 }] },
      { id: 'allahuakbar', label: 'Allāhu akbar', steps: [{ ...D.allahuakbar, target: 34 }] },
      { id: 'bihamdihi', label: 'SubḥānAllāhi wa bi-ḥamdih', steps: [{ ...D.bihamdihi, target: 100 }] },
      { id: 'tahlil', label: 'Lā ilāha illā llāh', steps: [{ ...D.tahlil, target: 100 }] },
      { id: 'istighfar', label: 'Astaghfirullāh', steps: [{ ...D.istighfar, target: 100 }] },
      { id: 'salawat', label: t('tasbeeh.salawat'), steps: [{ ...D.salawat, target: 100 }] },
      { id: 'hawqala', label: 'Lā ḥawla wa lā quwwata', steps: [{ ...D.hawqala, target: 33 }] },
      ...(custom.data ?? []).map((c) => ({ id: c.id, label: c.label, steps: [{ id: c.id, ar: c.ar, tr: c.label, target: c.target }] })),
      { id: 'free', label: t('tasbeeh.free'), steps: [{ id: 'free', ar: '', tr: '', target: 0 }] },
    ],
    [t, custom.data],
  );

  const [presetId, setPresetId] = useState(params.preset === 'after-prayer' || params.preset === 'sleep' ? params.preset : 'after-prayer');
  const preset = presets.find((p) => p.id === presetId) ?? presets[0];
  const [stepIdx, setStepIdx] = useState(0);
  const [count, setCount] = useState(0);
  const [rounds, setRounds] = useState(0);
  const [editor, setEditor] = useState(false);
  const [draft, setDraft] = useState<CustomDhikr>({ id: '', ar: '', label: '', target: 33 });
  const unsaved = useRef<{ id: string; count: number; target: number }>({ id: preset.steps[0].id, count: 0, target: preset.steps[0].target });
  // Mirrors unsaved.count for rendering (refs are not read during render).
  const [pending, setPending] = useState(0);

  const step = preset.steps[Math.min(stepIdx, preset.steps.length - 1)];
  const target = step.target;

  const flush = useCallback(() => {
    const u = unsaved.current;
    if (u.count > 0) void saveTasbeeh(u.id, u.count, u.target, today);
    unsaved.current = { ...u, count: 0 };
    setPending(0);
  }, [today]);

  useEffect(() => () => flush(), [flush]);

  const scale = useSharedValue(1);
  const ringStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const tap = () => {
    scale.set(withSequence(withTiming(0.95, { duration: 60 }), withSpring(1, { damping: 10 })));
    const next = count + 1;
    unsaved.current = { id: step.id, count: unsaved.current.id === step.id ? unsaved.current.count + 1 : 1, target };
    if (unsaved.current.count >= 33) flush();
    else setPending(unsaved.current.count);
    if (target > 0 && next >= target) {
      if (hapticsOn && Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      flush();
      if (stepIdx < preset.steps.length - 1) {
        setStepIdx(stepIdx + 1);
        setCount(0);
        return;
      }
      setRounds((r) => r + 1);
      setCount(0);
      setStepIdx(0);
      toast(t('tasbeeh.completed'), 'star-four-points');
      return;
    }
    if (hapticsOn && Platform.OS !== 'web') void Haptics.impactAsync(next % 10 === 0 ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
    setCount(next);
  };

  const choose = (id: string) => {
    flush();
    setPresetId(id);
    setStepIdx(0);
    setCount(0);
    setRounds(0);
    const p = presets.find((x) => x.id === id) ?? presets[0];
    unsaved.current = { id: p.steps[0].id, count: 0, target: p.steps[0].target };
  };

  const size = Math.min(width - 64, 300);
  const r = size / 2 - 14;
  const circ = 2 * Math.PI * r;
  const progress = target > 0 ? count / target : (count % 100) / 100;

  return (
    <Screen
      back
      title={t('features.tasbeeh')}
      subtitle={t('tasbeeh.todayTotal', { count: (todayTotal.data ?? 0) + pending })}
      actions={<IconButton icon={hapticsOn ? 'vibrate' : 'vibrate-off'} label={t('tasbeeh.haptics')} onPress={() => setSettings({ tasbeehHaptics: !hapticsOn })} />}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
        {presets.map((p) => (
          <Chip key={p.id} label={p.label} selected={p.id === presetId} onPress={() => choose(p.id)} />
        ))}
        <Chip
          icon="plus"
          label={t('tasbeeh.addCustom')}
          onPress={() => {
            setDraft({ id: `c-${Date.now()}`, ar: '', label: '', target: 33 });
            setEditor(true);
          }}
        />
      </ScrollView>

      <Card style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl }}>
        {preset.steps.length > 1 ? (
          <Row gap={6}>
            {preset.steps.map((s, i) => (
              <View key={i} style={{ width: i === stepIdx ? 26 : 8, height: 8, borderRadius: 4, backgroundColor: i <= stepIdx ? colors.gold : colors.surfaceContainerHighest }} />
            ))}
          </Row>
        ) : null}
        {step.ar ? <ArabicText center size={26}>{step.ar}</ArabicText> : null}
        {step.tr ? (
          <Text variant="bodySmall" color="onSurfaceVariant" script="latin" align="center">
            {step.tr}
          </Text>
        ) : null}

        <Pressable
          onPress={tap}
          accessibilityRole="button"
          accessibilityLabel={t('tasbeeh.tapA11y', { count, target: target || '∞' })}
          accessibilityHint={t('tasbeeh.tapHint')}
          style={{ marginVertical: spacing.md }}
        >
          <Animated.View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, ringStyle]}>
            <Svg width={size} height={size} style={{ position: 'absolute' }}>
              <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.surfaceContainerHighest} strokeWidth={14} fill={colors.primaryContainer} />
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                stroke={colors.gold}
                strokeWidth={14}
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${circ} ${circ}`}
                strokeDashoffset={circ * (1 - progress)}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
              />
              {Array.from({ length: 33 }).map((_, i) => {
                const a = (i / 33) * Math.PI * 2 - Math.PI / 2;
                const lit = target > 0 ? i < Math.round((count / target) * 33) : i < count % 33;
                return <Circle key={i} cx={size / 2 + (r - 26) * Math.cos(a)} cy={size / 2 + (r - 26) * Math.sin(a)} r={4} fill={lit ? colors.primary : colors.surface} opacity={lit ? 1 : 0.7} />;
              })}
            </Svg>
            <Text style={{ fontFamily: fonts.latin.heavy, fontSize: size * 0.27, lineHeight: size * 0.32, color: colors.onPrimaryContainer, textAlign: 'center' }}>{count}</Text>
            <Text variant="label" color="onPrimaryContainer" align="center">
              {target > 0 ? t('tasbeeh.ofTarget', { target }) : t('tasbeeh.unlimited')}
            </Text>
          </Animated.View>
        </Pressable>

        <Row gap={spacing.lg}>
          <IconButton icon="undo-variant" variant="tonal" label={t('tasbeeh.undo')} onPress={() => count > 0 && setCount(count - 1)} />
          <IconButton
            icon="restore"
            variant="tonal"
            label={t('tasbeeh.reset')}
            onPress={() => {
              flush();
              setCount(0);
              setStepIdx(0);
            }}
          />
          <View style={{ alignItems: 'center' }}>
            <Text variant="title" script="latin">
              {rounds}
            </Text>
            <Text variant="caption" color="onSurfaceVariant">
              {t('tasbeeh.rounds')}
            </Text>
          </View>
        </Row>
      </Card>

      <Row gap={spacing.sm}>
        <Card variant="filled" style={{ flex: 1 }}>
          <Text variant="caption" color="onSurfaceVariant">
            {t('tasbeeh.today')}
          </Text>
          <Text variant="title" script="latin">
            {(todayTotal.data ?? 0).toLocaleString('en-US')}
          </Text>
        </Card>
        <Card variant="filled" style={{ flex: 1 }}>
          <Text variant="caption" color="onSurfaceVariant">
            {t('tasbeeh.lifetime')}
          </Text>
          <Text variant="title" script="latin">
            {(lifetime.data ?? 0).toLocaleString('en-US')}
          </Text>
        </Card>
      </Row>
      {custom.data?.some((c) => c.id === presetId) ? (
        <Button
          label={t('tasbeeh.deleteCustom')}
          variant="text"
          icon="trash-can-outline"
          onPress={() => {
            void deleteCustomDhikr(presetId).then(() => {
              custom.reload();
              choose('after-prayer');
            });
          }}
        />
      ) : null}

      <Sheet visible={editor} onClose={() => setEditor(false)} title={t('tasbeeh.addCustom')}>
        <Text variant="label" color="onSurfaceVariant">
          {t('tasbeeh.customArabic')}
        </Text>
        <TextInput
          value={draft.ar}
          onChangeText={(v) => setDraft({ ...draft, ar: v })}
          placeholder="سُبْحَانَ اللَّهِ"
          placeholderTextColor={colors.onSurfaceVariant}
          style={{ marginTop: 6, minHeight: 52, borderRadius: radius.md, backgroundColor: colors.surfaceContainer, color: colors.onSurface, paddingHorizontal: spacing.lg, fontSize: 20, fontFamily: fonts.arabic.regular, textAlign: 'right' }}
        />
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.md }}>
          {t('tasbeeh.customLabel')}
        </Text>
        <TextInput
          value={draft.label}
          onChangeText={(v) => setDraft({ ...draft, label: v })}
          placeholder={t('tasbeeh.customLabelHint')}
          placeholderTextColor={colors.onSurfaceVariant}
          style={{ marginTop: 6, height: 48, borderRadius: radius.md, backgroundColor: colors.surfaceContainer, color: colors.onSurface, paddingHorizontal: spacing.lg, fontSize: 15, fontFamily: fonts.latin.regular }}
        />
        <Text variant="label" color="onSurfaceVariant" style={{ marginTop: spacing.md }}>
          {t('tasbeeh.target')}
        </Text>
        <Row gap={8} wrap style={{ marginTop: 6 }}>
          {[7, 10, 33, 99, 100, 500, 1000].map((n) => (
            <Chip key={n} label={String(n)} selected={draft.target === n} onPress={() => setDraft({ ...draft, target: n })} />
          ))}
        </Row>
        <Button
          label={t('common.save')}
          style={{ marginTop: spacing.xl }}
          disabled={!draft.ar.trim() && !draft.label.trim()}
          onPress={() => {
            const d = { ...draft, ar: draft.ar.trim(), label: draft.label.trim() || draft.ar.trim() };
            void saveCustomDhikr(d).then(() => {
              custom.reload();
              setEditor(false);
              setTimeout(() => choose(d.id), 50);
            });
          }}
        />
      </Sheet>
    </Screen>
  );
}
