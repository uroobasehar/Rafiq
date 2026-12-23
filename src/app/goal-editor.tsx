import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, TextInput, View } from 'react-native';
import { goalTitle, reminderLabel, YearHeatmap } from '@/components/planner';
import { Screen } from '@/components/Screen';
import { Button, Card, Chip, Icon, ListItem, Row, Segmented, Sheet, Stepper, Switch, Text, type IconName } from '@/components/ui';
import { formatReminder, GOAL_PERIODS, parseReminder, REMINDER_ANCHORS, type GoalPeriod, type ReminderAnchor, type ReminderSpec } from '@/core/planner';
import { addDays, formatGregorian, keyToUtcNoon } from '@/core/time';
import {
  computeGoalStreaks,
  consistency,
  deleteGoal,
  GOAL_COLORS,
  getGoalHistory,
  listGoals,
  saveGoal,
  SETTINGS_REMINDER,
  type Goal,
  type GoalKind,
  type GoalProgress,
  type NaflPrayer,
} from '@/data/repositories/plannerRepository';
import { getSurahPages, getSurahs } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { GOAL_TINTS, radius, spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

const KINDS: GoalKind[] = ['custom', 'surah', 'surahPlan', 'nafl', 'quran', 'dhikr', 'adhkar', 'charity', 'fasting'];
const UNITS: Record<GoalKind, string> = {
  custom: 'times',
  quran: 'pages',
  khatm: 'pages',
  surah: 'times',
  surahPlan: 'pages',
  nafl: 'times',
  dhikr: 'times',
  charity: 'times',
  fasting: 'fast',
  adhkar: 'sessions',
  salah: 'prayers',
  khatms: 'khatm',
};
const ICONS: IconName[] = ['star-four-points', 'book-open-variant', 'hands-pray', 'heart-outline', 'leaf', 'water-outline', 'run', 'bed', 'food-apple-outline', 'account-group', 'bookshelf', 'brain', 'hand-heart', 'weather-night', 'white-balance-sunny', 'mosque'];
const NAFL: NaflPrayer[] = ['tahajjud', 'ishraq', 'duha', 'awwabin', 'witr'];
const ADHKAR_CATS = ['morning', 'evening', 'afterPrayer', 'sleep', 'waking'];
const NAFL_REMINDER: Record<NaflPrayer, string | null> = { tahajjud: '@lastThird', ishraq: '@sunrise+20', duha: '@duha', awwabin: '@maghrib+15', witr: '@isha+30' };

function newGoal(period: GoalPeriod = 'daily'): Goal {
  return {
    id: `goal-${Date.now()}`,
    kind: 'custom',
    title: '',
    target: 1,
    unit: 'times',
    icon: 'star-four-points',
    color: 'emerald',
    days: '1111111',
    reminder: null,
    sort: 99,
    active: true,
    builtin: null,
    period,
    meta: {},
  };
}

export default function GoalEditorRoute() {
  const { id, period } = useLocalSearchParams<{ id?: string; period?: string }>();
  const goals = useAsync(() => listGoals(true), []);
  if (id && goals.data === undefined) return <Screen back title="">{null}</Screen>;
  const existing = goals.data?.find((x) => x.id === id);
  const p = GOAL_PERIODS.includes(period as GoalPeriod) ? (period as GoalPeriod) : 'daily';
  return <GoalEditor key={existing?.id ?? 'new'} existing={existing} count={goals.data?.length ?? 0} period={p} />;
}

function ReminderEditor({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const { t, lang } = useT();
  const time24h = useSettings((s) => s.time24h);
  const spec = parseReminder(value);
  const set = (s: ReminderSpec | null) => onChange(formatReminder(s));
  const mode: 'none' | 'prayer' | 'time' = !spec ? 'none' : spec.anchor === 'time' ? 'time' : 'prayer';
  const [h, m] = (spec?.anchor === 'time' ? spec.time ?? '06:00' : '06:00').split(':').map(Number);
  const hhmm = (hh: number, mm: number) => `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return (
    <View style={{ gap: spacing.md }}>
      <Segmented
        value={mode}
        onChange={(v) => set(v === 'none' ? null : v === 'time' ? { anchor: 'time', time: '06:00', offset: 0 } : { anchor: 'fajr', offset: 20 })}
        options={[
          { value: 'none', label: t('goals.noReminder') },
          { value: 'prayer', label: t('planner.byPrayer') },
          { value: 'time', label: t('planner.atTime') },
        ]}
      />
      {spec && spec.anchor !== 'time' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {REMINDER_ANCHORS.filter((a) => a !== 'time').map((a) => (
              <Chip key={a} label={t(`planner.anchor.${a}` as 'planner.anchor.fajr')} selected={spec.anchor === a} onPress={() => set({ ...spec, anchor: a as ReminderAnchor })} />
            ))}
          </ScrollView>
          <Row justify="space-between">
            <Text variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
              {t('planner.offset')}
            </Text>
            <Stepper
              label={t('planner.offset')}
              value={spec.offset}
              min={-180}
              max={240}
              step={5}
              onChange={(v) => set({ ...spec, offset: v })}
              format={(v) => (v === 0 ? '0' : `${v > 0 ? '+' : '−'}${Math.abs(v)}′`)}
            />
          </Row>
        </>
      ) : null}
      {spec?.anchor === 'time' ? (
        <Row justify="space-between" wrap gap={spacing.sm}>
          <Stepper label={t('planner.hour')} value={h} min={0} max={23} onChange={(v) => set({ anchor: 'time', time: hhmm(v, m), offset: 0 })} format={(v) => String(v).padStart(2, '0')} />
          <Stepper label={t('planner.minute')} value={m} min={0} max={55} step={5} onChange={(v) => set({ anchor: 'time', time: hhmm(h, v), offset: 0 })} format={(v) => String(v).padStart(2, '0')} />
        </Row>
      ) : null}
      {spec ? (
        <Text variant="caption" color="primary">
          {`⏰ ${reminderLabel(spec, t, lang, time24h)}`}
        </Text>
      ) : null}
    </View>
  );
}

/** For Morning/Evening adhkar and Tahajjud the reminder is the notification setting itself. */
function SettingsReminder({ which }: { which: 'morningAdhkar' | 'eveningAdhkar' | 'lastThird' }) {
  const { t } = useT();
  const n = useSettings((s) => s.notifications);
  const set = useSettings((s) => s.set);
  const update = (patch: Partial<typeof n>) => {
    set({ notifications: { ...n, ...patch } });
  };
  if (which === 'lastThird') {
    return (
      <Row justify="space-between">
        <Text variant="body" style={{ flex: 1 }}>
          {t('notifSettings.tahajjud')}
        </Text>
        <Switch value={n.lastThird} onValueChange={(v) => update({ lastThird: v })} label={t('notifSettings.tahajjud')} />
      </Row>
    );
  }
  const morning = which === 'morningAdhkar';
  const cfg = morning ? n.morningAdhkar : n.eveningAdhkar;
  const minutes = morning ? n.morningAdhkar.minutesAfterFajr : n.eveningAdhkar.minutesAfterAsr;
  return (
    <View style={{ gap: spacing.sm }}>
      <Row justify="space-between">
        <Text variant="body" style={{ flex: 1 }}>
          {morning ? t('notifSettings.afterFajr', { minutes }) : t('notifSettings.afterAsr', { minutes })}
        </Text>
        <Switch
          value={cfg.enabled}
          onValueChange={(v) => update(morning ? { morningAdhkar: { ...n.morningAdhkar, enabled: v } } : { eveningAdhkar: { ...n.eveningAdhkar, enabled: v } })}
          label={t('goals.reminder')}
        />
      </Row>
      {cfg.enabled ? (
        <Stepper
          label={t('planner.offset')}
          value={minutes}
          min={0}
          max={180}
          step={5}
          onChange={(v) => update(morning ? { morningAdhkar: { ...n.morningAdhkar, minutesAfterFajr: v } } : { eveningAdhkar: { ...n.eveningAdhkar, minutesAfterAsr: v } })}
          format={(v) => `+${v}′`}
        />
      ) : null}
    </View>
  );
}

function GoalEditor({ existing, count, period }: { existing?: Goal; count: number; period: GoalPeriod }) {
  const { t, lang } = useT();
  const { colors, dark, font } = useTheme();
  const layout = useSettings((s) => s.mushafLayout);
  const pt = usePrayerTimes(60_000);
  const today = pt.todayKey;
  const [g, setG] = useState<Goal>(() => existing ?? newGoal(period));
  const [surahSheet, setSurahSheet] = useState(false);
  const surahs = useAsync(getSurahs, []);
  const surahPages = useAsync(async () => (g.kind === 'surahPlan' && g.meta.surah ? getSurahPages(g.meta.surah, layout) : []), [g.kind, g.meta.surah, layout]);
  const history = useAsync(async (): Promise<Record<string, GoalProgress>> => (existing ? getGoalHistory(existing.id, addDays(today, -363), today) : {}), [existing?.id, today]);

  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-01', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' })),
    [lang],
  );
  const surah = surahs.data?.find((x) => x.id === g.meta.surah);
  const settingsReminder = g.builtin ? SETTINGS_REMINDER[g.builtin] : undefined;
  const isBuiltin = !!g.builtin;
  const needsName = g.kind === 'custom' || (!isBuiltin && !['surah', 'surahPlan', 'nafl', 'adhkar'].includes(g.kind));
  const canSave = needsName ? g.title.trim().length > 0 : (g.kind !== 'surah' && g.kind !== 'surahPlan') || !!g.meta.surah;
  const tint = GOAL_TINTS[g.color]?.[dark ? 'dark' : 'light'] ?? colors.primary;

  const autoTitle = (x: Goal): string => {
    if (!needsName && !isBuiltin) {
      if ((x.kind === 'surah' || x.kind === 'surahPlan') && surahs.data) {
        const s = surahs.data.find((y) => y.id === x.meta.surah);
        if (s) return t(x.kind === 'surah' ? 'planner.readSurahTitle' : 'planner.surahPlanTitle', { surah: s.nameTranslit, days: x.meta.days ?? 7 });
      }
      if (x.kind === 'nafl') return t(`planner.nafl.${x.meta.prayer ?? 'tahajjud'}` as 'planner.nafl.tahajjud');
      if (x.kind === 'adhkar') return t(`adhkar.${x.meta.category ?? 'morning'}` as 'adhkar.morning');
    }
    return x.title;
  };

  const save = async () => {
    const meta = { ...g.meta };
    if (g.kind === 'surahPlan' && !meta.start) meta.start = today;
    const out: Goal = { ...g, title: autoTitle(g), meta, sort: existing?.sort ?? count };
    await saveGoal(out);
    bumpData();
    void rescheduleAll('goal-editor').catch(() => undefined);
    router.back();
  };

  const setKind = (k: GoalKind) => {
    const meta = k === 'nafl' ? { prayer: 'tahajjud' as NaflPrayer, slot: 'night' as const } : k === 'adhkar' ? { category: 'morning' } : k === 'surahPlan' ? { days: 7 } : {};
    setG({ ...g, kind: k, unit: UNITS[k], meta, target: 1, reminder: k === 'nafl' ? NAFL_REMINDER.tahajjud : g.reminder });
  };

  const hist = history.data ?? {};
  const heat = Object.entries(hist)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([date, p]) => ({ date, level: !p.scheduled ? 0 : p.target ? Math.min(1, p.value / p.target) : 0 }));
  const streak = existing ? computeGoalStreaks(Object.fromEntries(Object.entries(hist).map(([d, p]) => [d, [p]])), today)[existing.id] : undefined;
  const last30 = Object.fromEntries(Object.entries(hist).filter(([d]) => d > addDays(today, -30)));
  const score = consistency(last30, today);
  const perDay = g.kind === 'surahPlan' ? Math.ceil((surahPages.data?.length ?? 0) / Math.max(1, g.meta.days ?? 7)) : 0;

  return (
    <Screen
      back
      title={existing ? goalTitle(existing, t) : t('goals.new')}
      footer={
        <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, backgroundColor: colors.background }}>
          <Button label={t('common.save')} icon="check" disabled={!canSave} onPress={() => void save()} full />
        </View>
      }
    >
      {existing ? (
        <Card style={{ gap: spacing.md }}>
          <Row gap={spacing.lg} justify="space-around">
            <View style={{ alignItems: 'center' }}>
              <Text variant="title" script="latin">{String(streak?.current ?? 0)}</Text>
              <Text variant="caption" color="onSurfaceVariant">{t('planner.currentStreak')}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text variant="title" script="latin">{String(streak?.best ?? 0)}</Text>
              <Text variant="caption" color="onSurfaceVariant">{t('planner.bestStreak')}</Text>
            </View>
            <View style={{ alignItems: 'center' }}>
              <Text variant="title" script="latin">{`${Math.round(score * 100)}%`}</Text>
              <Text variant="caption" color="onSurfaceVariant">{t('planner.consistency')}</Text>
            </View>
          </Row>
          {heat.length ? (
            <>
              <Text variant="label" color="onSurfaceVariant">{t('planner.lastYear')}</Text>
              <YearHeatmap days={heat} color={tint} />
            </>
          ) : null}
        </Card>
      ) : null}

      {isBuiltin ? (
        <Card variant="tonal">
          <Row gap={12}>
            <Icon name={g.icon as IconName} color="onPrimaryContainer" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle" color="onPrimaryContainer">{goalTitle(g, t)}</Text>
              <Text variant="caption" color="onPrimaryContainer">{t('planner.builtinHint')}</Text>
            </View>
          </Row>
        </Card>
      ) : (
        <Card style={{ gap: spacing.md }}>
          <Text variant="label" color="onSurfaceVariant">{t('goals.type')}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {KINDS.map((k) => (
              <Chip key={k} label={t(`goals.kinds.${k}` as 'goals.kinds.custom')} selected={g.kind === k} onPress={() => setKind(k)} />
            ))}
          </ScrollView>
          <Text variant="caption" color="onSurfaceVariant">{t(`planner.kindHint.${g.kind}` as 'planner.kindHint.custom')}</Text>
          {needsName ? (
            <>
              <Text variant="label" color="onSurfaceVariant">{t('goals.name')}</Text>
              <TextInput
                value={g.title}
                onChangeText={(v) => setG({ ...g, title: v })}
                placeholder={t('goals.namePlaceholder')}
                placeholderTextColor={colors.onSurfaceVariant}
                maxLength={80}
                accessibilityLabel={t('goals.name')}
                style={{ height: 50, borderRadius: radius.md, backgroundColor: colors.surfaceContainer, paddingHorizontal: spacing.lg, color: colors.onSurface, fontFamily: font('medium'), fontSize: 16, textAlign: lang === 'en' ? 'left' : 'right' }}
              />
            </>
          ) : null}
        </Card>
      )}

      {g.kind === 'surah' || g.kind === 'surahPlan' ? (
        <Card style={{ gap: spacing.md }}>
          <ListItem
            icon="book-open-variant"
            title={t('planner.surah')}
            value={surah ? `${surah.id}. ${surah.nameTranslit}` : t('planner.chooseSurah')}
            chevron
            onPress={isBuiltin && g.kind === 'surah' ? undefined : () => setSurahSheet(true)}
          />
          {g.kind === 'surahPlan' ? (
            <>
              <Text variant="label" color="onSurfaceVariant">{t('planner.completeEvery')}</Text>
              <Row gap={8} wrap>
                {[1, 3, 5, 7, 10, 14, 30].map((d) => (
                  <Chip key={d} label={t('planner.nDays', { count: d })} selected={(g.meta.days ?? 7) === d} onPress={() => setG({ ...g, meta: { ...g.meta, days: d, start: today } })} />
                ))}
              </Row>
              {surahPages.data?.length ? (
                <Card variant="filled" padding={spacing.md}>
                  <Text variant="bodySmall">
                    {t('planner.surahPlanMath', { pages: surahPages.data.length, perDay, days: g.meta.days ?? 7, lines: layout })}
                  </Text>
                </Card>
              ) : null}
            </>
          ) : null}
        </Card>
      ) : null}

      {g.kind === 'nafl' && !isBuiltin ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="label" color="onSurfaceVariant">{t('planner.whichPrayer')}</Text>
          <Row gap={8} wrap>
            {NAFL.map((n) => (
              <Chip key={n} label={t(`planner.nafl.${n}` as 'planner.nafl.tahajjud')} selected={g.meta.prayer === n} onPress={() => setG({ ...g, meta: { ...g.meta, prayer: n }, reminder: NAFL_REMINDER[n] })} />
            ))}
          </Row>
        </Card>
      ) : null}

      {g.kind === 'adhkar' && !isBuiltin ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="label" color="onSurfaceVariant">{t('planner.whichAdhkar')}</Text>
          <Row gap={8} wrap>
            {ADHKAR_CATS.map((c) => (
              <Chip key={c} label={t(`adhkar.${c}` as 'adhkar.morning')} selected={g.meta.category === c} onPress={() => setG({ ...g, meta: { ...g.meta, category: c } })} />
            ))}
          </Row>
        </Card>
      ) : null}

      <Card style={{ gap: spacing.md }}>
        {g.kind !== 'surahPlan' && g.kind !== 'salah' ? (
          <>
            <Text variant="label" color="onSurfaceVariant">{t('planner.howOften')}</Text>
            <Segmented
              value={g.period}
              onChange={(v: GoalPeriod) => setG({ ...g, period: v })}
              options={GOAL_PERIODS.map((p) => ({ value: p, label: t(`planner.period.${p}` as 'planner.period.daily') }))}
            />
          </>
        ) : null}
        {!['surah', 'nafl', 'surahPlan', 'salah'].includes(g.kind) && !(g.kind === 'adhkar' && g.meta.category) ? (
          <Row justify="space-between">
            <Text variant="subtitle" style={{ flex: 1 }}>
              {t(`planner.targetPer.${g.period}` as 'planner.targetPer.daily')}
            </Text>
            <Stepper
              label={t('goals.dailyTarget')}
              value={g.target}
              min={1}
              max={g.kind === 'dhikr' ? 10000 : 1000}
              step={g.kind === 'dhikr' ? 33 : 1}
              onChange={(v) => setG({ ...g, target: v })}
              format={(v) => `${v}`}
            />
          </Row>
        ) : null}
        {g.kind === 'custom' ? (
          <Row gap={8} wrap>
            {['times', 'pages', 'minutes'].map((u) => (
              <Chip key={u} label={t(`goals.units.${u}` as 'goals.units.times')} selected={g.unit === u} onPress={() => setG({ ...g, unit: u })} compact />
            ))}
          </Row>
        ) : null}
        {g.period === 'daily' ? (
          <>
            <Text variant="label" color="onSurfaceVariant">{t('goals.days')}</Text>
            <Row gap={6} justify="space-between">
              {weekdays.map((w, i) => {
                const on = g.days[i] === '1';
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={w}
                    onPress={() => {
                      const arr = g.days.split('');
                      arr[i] = on ? '0' : '1';
                      if (arr.includes('1')) setG({ ...g, days: arr.join('') });
                    }}
                    style={{ flex: 1, height: 40, borderRadius: 12, backgroundColor: on ? colors.primary : colors.surfaceContainer, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Text variant="caption" weight="bold" color={on ? colors.onPrimary : colors.onSurfaceVariant} align="center" numberOfLines={1}>
                      {w}
                    </Text>
                  </Pressable>
                );
              })}
            </Row>
          </>
        ) : null}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="label" color="onSurfaceVariant">{t('goals.reminder')}</Text>
        {settingsReminder ? <SettingsReminder which={settingsReminder} /> : <ReminderEditor value={g.reminder} onChange={(v) => setG({ ...g, reminder: v })} />}
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="label" color="onSurfaceVariant">{t('goals.appearance')}</Text>
        <Row gap={8} wrap>
          {GOAL_COLORS.map((c) => {
            const tc = GOAL_TINTS[c][dark ? 'dark' : 'light'];
            return (
              <Pressable
                key={c}
                accessibilityRole="radio"
                accessibilityState={{ selected: g.color === c }}
                accessibilityLabel={c}
                onPress={() => setG({ ...g, color: c })}
                style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: tc, borderWidth: g.color === c ? 3 : 0, borderColor: colors.onSurface }}
              />
            );
          })}
        </Row>
        {!isBuiltin ? (
          <Row gap={8} wrap>
            {ICONS.map((ic) => (
              <Pressable
                key={ic}
                accessibilityRole="radio"
                accessibilityState={{ selected: g.icon === ic }}
                accessibilityLabel={ic}
                onPress={() => setG({ ...g, icon: ic })}
                style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: g.icon === ic ? colors.secondaryContainer : colors.surfaceContainer }}
              >
                <Icon name={ic} size={22} color={g.icon === ic ? 'onSecondaryContainer' : 'onSurfaceVariant'} />
              </Pressable>
            ))}
          </Row>
        ) : null}
        <Row justify="space-between">
          <Text variant="subtitle">{t('goals.active')}</Text>
          <Switch value={g.active} onValueChange={(v) => setG({ ...g, active: v })} label={t('goals.active')} />
        </Row>
      </Card>

      {existing && !existing.builtin ? (
        <Button
          label={t('goals.delete')}
          variant="text"
          icon="trash-can-outline"
          onPress={() =>
            Alert.alert(t('goals.delete'), t('goals.deleteConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('common.delete'),
                style: 'destructive',
                onPress: () => {
                  void deleteGoal(existing.id).then(() => {
                    bumpData();
                    router.back();
                  });
                },
              },
            ])
          }
        />
      ) : null}

      <Sheet visible={surahSheet} onClose={() => setSurahSheet(false)} title={t('planner.chooseSurah')} scroll={false}>
        <FlatList
          data={surahs.data ?? []}
          keyExtractor={(s) => String(s.id)}
          style={{ maxHeight: 480 }}
          renderItem={({ item }) => (
            <ListItem
              title={`${item.id}. ${item.nameTranslit}`}
              subtitle={`${item.nameAr} · ${t('quran.ayahCount', { count: item.ayahCount })}`}
              onPress={() => {
                setG({ ...g, meta: { ...g.meta, surah: item.id, start: today } });
                setSurahSheet(false);
              }}
            />
          )}
        />
      </Sheet>
    </Screen>
  );
}
