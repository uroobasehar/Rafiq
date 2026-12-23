import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, ListItem, Row, SectionHeader, Segmented, Sheet, Stepper, SwitchRow, Text } from '@/components/ui';
import { countPlanDays, newGoalId, nthPlanDay, perDayRange, SURAH_GOAL_PRESETS, type SurahGoal } from '@/core/hifzGoals';
import { ramadanInfo } from '@/core/hijri';
import { formatReminder, parseReminder, type ReminderSpec } from '@/core/planner';
import { addDays, diffDays, formatGregorian, keyToUtcNoon, toDateKey } from '@/core/time';
import { getSurahs } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

const ANCHORS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** Create or edit a surah plan: which surah, how many verses a day (or finish by a date), and when. */
export default function SurahGoalEditor() {
  const { id, surah: surahParam } = useLocalSearchParams<{ id?: string; surah?: string }>();
  const { t, lang } = useT();
  const goals = useSettings((s) => s.hifzGoals);
  const set = useSettings((s) => s.set);
  const tz = useSettings((s) => s.location?.timeZone);
  const hijriAdj = useSettings((s) => s.hijriAdjustment);
  const today = toDateKey(new Date(), tz);
  const ramadan = useMemo(() => ramadanInfo(today, hijriAdj), [today, hijriAdj]);
  const existing = id ? goals.find((g) => g.id === id) : undefined;
  const surahs = useAsync(getSurahs, []);
  const [g, setG] = useState<SurahGoal>(
    () =>
      existing ?? {
        id: newGoalId(),
        surah: Number(surahParam) || 67,
        perDay: 1,
        start: today,
        end: null,
        days: '1111111',
        revise: true,
        reminder: '@isha+30',
        label: null,
        createdAt: Date.now(),
      },
  );
  const [pick, setPick] = useState(false);
  const patch = (x: Partial<SurahGoal>) => setG((cur) => ({ ...cur, ...x }));
  const surah = surahs.data?.[g.surah - 1];
  const total = surah?.ayahCount ?? 0;
  const mode: 'perDay' | 'byDate' = g.end ? 'byDate' : 'perDay';
  const reminder: ReminderSpec | null = parseReminder(g.reminder);
  const fmt = (k: string) => formatGregorian(keyToUtcNoon(k), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' });
  const weekdays = Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-01', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' }));
  const planDays = g.end ? countPlanDays(g.start, g.end, g.days) : 0;
  const durationDays = g.end ? diffDays(g.end, g.start) + 1 : 0;
  const finish = g.end ?? (total ? nthPlanDay(g.start, Math.ceil(total / Math.max(1, g.perDay)), g.days) : g.start);
  const range = perDayRange(total, planDays);
  const perDayShown = g.end ? (range.low === range.high ? String(range.low) : `${range.low}–${range.high}`) : String(g.perDay);
  const ramadanUsable = ramadan.inRamadan || ramadan.daysUntil <= 330;

  const applyPreset = (p: (typeof SURAH_GOAL_PRESETS)[number]) => {
    if (p.ramadan && ramadanUsable) {
      const start = ramadan.inRamadan ? today : ramadan.startKey;
      patch({ surah: p.surah, start, end: ramadan.endKey, label: 'ramadan', perDay: p.perDay });
    } else {
      patch({ surah: p.surah, perDay: p.perDay, end: null, label: null });
    }
  };

  const save = () => {
    const out: SurahGoal = { ...g, end: g.end && g.end < g.start ? g.start : g.end };
    set({ hifzGoals: [...goals.filter((x) => x.id !== out.id), out] });
    void rescheduleAll('hifz-goal').catch(() => undefined);
    toast(t('hifzGoal.saved'));
    if (router.canGoBack()) router.back();
    else router.replace('/hifz');
  };

  const remove = () =>
    Alert.alert(t('hifzGoal.delete'), t('hifzGoal.deleteConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          set({ hifzGoals: goals.filter((x) => x.id !== g.id) });
          void rescheduleAll('hifz-goal').catch(() => undefined);
          router.back();
        },
      },
    ]);

  return (
    <Screen back title={existing ? t('hifzGoal.editTitle') : t('hifzGoal.newTitle')} subtitle={t('hifzGoal.subtitle')}>
      {!existing ? (
        <>
          <SectionHeader title={t('hifzGoal.presets')} />
          <Row gap={6} wrap>
            {SURAH_GOAL_PRESETS.map((p) => (
              <Chip
                key={p.key}
                icon={p.ramadan ? 'moon-waxing-crescent' : 'book-open-variant'}
                label={t(`hifzGoal.preset.${p.key}` as 'hifzGoal.preset.yasin')}
                selected={g.surah === p.surah && (!p.ramadan || g.label === 'ramadan')}
                onPress={() => applyPreset(p)}
              />
            ))}
          </Row>
        </>
      ) : null}

      <SectionHeader title={t('hifzGoal.surah')} />
      <Card style={{ gap: spacing.md }}>
        <ListItem
          icon="book-open-page-variant-outline"
          title={surah ? (lang === 'en' ? `${surah.id}. ${surah.nameTranslit}` : `${surah.nameAr} (${surah.id})`) : String(g.surah)}
          subtitle={surah ? `${lang === 'en' ? surah.nameAr : surah.nameTranslit} · ${t('hifz.ayahCount', { count: total })}` : undefined}
          chevron
          onPress={() => setPick(true)}
        />
      </Card>

      <SectionHeader title={t('hifzGoal.pace')} />
      <Card style={{ gap: spacing.md }}>
        <Segmented
          value={mode}
          onChange={(m) => (m === 'perDay' ? patch({ end: null, label: g.label === 'ramadan' ? null : g.label }) : patch({ end: addDays(g.start, Math.max(0, Math.ceil(total / Math.max(1, g.perDay)) - 1)) }))}
          options={[
            { value: 'perDay', label: t('hifzGoal.modePerDay') },
            { value: 'byDate', label: t('hifzGoal.modeByDate') },
          ]}
        />
        {mode === 'perDay' ? (
          <Row justify="space-between">
            <Text variant="subtitle" style={{ flex: 1 }}>
              {t('hifzGoal.versesPerDay', { count: g.perDay })}
            </Text>
            <Stepper label={t('hifzGoal.versesPerDayLabel')} value={g.perDay} min={1} max={Math.max(1, Math.min(30, total || 30))} onChange={(v) => patch({ perDay: v })} />
          </Row>
        ) : (
          <>
            <Row justify="space-between">
              <Text variant="subtitle" style={{ flex: 1 }}>
                {t('hifzGoal.inDays', { count: durationDays })}
              </Text>
              <Stepper label={t('hifzGoal.inDaysLabel')} value={durationDays} min={1} max={365} onChange={(v) => patch({ end: addDays(g.start, v - 1), label: null })} />
            </Row>
            {ramadanUsable ? (
              <Chip
                icon="moon-waxing-crescent"
                label={t('hifzGoal.wholeRamadan')}
                selected={g.label === 'ramadan'}
                onPress={() => patch({ start: ramadan.inRamadan ? today : ramadan.startKey, end: ramadan.endKey, label: 'ramadan' })}
              />
            ) : null}
          </>
        )}
        <View style={{ backgroundColor: 'transparent', gap: 2 }}>
          <Text variant="body" weight="semibold">
            {t('hifzGoal.summary', { total, perDay: perDayShown, date: fmt(finish) })}
          </Text>
          {g.end ? (
            <Text variant="caption" color="onSurfaceVariant">
              {t('hifzGoal.adaptNote')}
            </Text>
          ) : null}
        </View>
      </Card>

      <SectionHeader title={t('hifzGoal.when')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="label" color="onSurfaceVariant">
          {t('hifzGoal.startOn')}
        </Text>
        <Row gap={6} wrap>
          <Chip label={t('common.today')} selected={g.start === today} onPress={() => patch({ start: today, end: g.end ? addDays(today, durationDays - 1) : null, label: g.label === 'ramadan' ? null : g.label })} />
          <Chip label={t('hifzGoal.tomorrow')} selected={g.start === addDays(today, 1)} onPress={() => patch({ start: addDays(today, 1), end: g.end ? addDays(today, durationDays) : null, label: g.label === 'ramadan' ? null : g.label })} />
          {ramadanUsable && !ramadan.inRamadan ? (
            <Chip
              icon="moon-waxing-crescent"
              label={t('hifzGoal.firstRamadan', { date: fmt(ramadan.startKey) })}
              selected={g.start === ramadan.startKey}
              onPress={() => patch({ start: ramadan.startKey, end: g.end ? (g.label === 'ramadan' ? ramadan.endKey : addDays(ramadan.startKey, durationDays - 1)) : null })}
            />
          ) : null}
        </Row>
        <Text variant="caption" color="onSurfaceVariant">
          {t('hifzGoal.startsLine', { date: fmt(g.start) })}
        </Text>
        <Text variant="label" color="onSurfaceVariant">
          {t('hifz.daysTitle')}
        </Text>
        <Row gap={6} wrap>
          {weekdays.map((w, i) => (
            <Chip
              key={i}
              label={w}
              selected={g.days[i] === '1'}
              onPress={() => {
                const days = g.days.split('').map((c, k) => (k === i ? (c === '1' ? '0' : '1') : c)).join('');
                if (days.includes('1')) patch({ days });
              }}
            />
          ))}
        </Row>
        <Text variant="label" color="onSurfaceVariant">
          {t('hifz.reminder')}
        </Text>
        <Row gap={6} wrap>
          <Chip label={t('planner.noReminderShort')} selected={!reminder} onPress={() => patch({ reminder: null })} />
          {ANCHORS.map((a) => (
            <Chip key={a} label={t(`planner.anchor.${a}`)} selected={reminder?.anchor === a} onPress={() => patch({ reminder: formatReminder({ anchor: a, offset: a === 'sunrise' ? 20 : 30 }) })} />
          ))}
        </Row>
        {reminder && reminder.anchor !== 'time' ? (
          <Row justify="space-between">
            <Text variant="body" style={{ flex: 1 }}>
              {t('planner.afterAnchor', { minutes: reminder.offset, anchor: t(`planner.anchor.${reminder.anchor}`) })}
            </Text>
            <Stepper label={t('planner.offset')} value={reminder.offset} min={0} max={180} step={5} onChange={(v) => patch({ reminder: formatReminder({ ...reminder, offset: v }) })} />
          </Row>
        ) : null}
      </Card>

      <Card padding={0}>
        <SwitchRow icon="history" title={t('hifzGoal.revise')} subtitle={t('hifzGoal.reviseHint')} value={g.revise} onValueChange={(v) => patch({ revise: v })} />
      </Card>

      <Button label={t('hifzGoal.save')} icon="check" disabled={!total} onPress={save} />
      {existing ? <Button label={t('hifzGoal.delete')} icon="trash-can-outline" variant="text" onPress={remove} /> : null}
      <View style={{ height: spacing.lg }} />

      <Sheet visible={pick} onClose={() => setPick(false)} title={t('hifz.chooseSurah')}>
        <View style={{ gap: 4 }}>
          {(surahs.data ?? []).map((s) => (
            <ListItem
              key={s.id}
              icon={g.surah === s.id ? 'radiobox-marked' : 'radiobox-blank'}
              iconBg="transparent"
              title={`${s.id}. ${s.nameTranslit}`}
              subtitle={`${s.nameAr} · ${t('hifz.ayahCount', { count: s.ayahCount })}`}
              onPress={() => {
                patch({ surah: s.id, perDay: Math.min(g.perDay, s.ayahCount) });
                setPick(false);
              }}
            />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
