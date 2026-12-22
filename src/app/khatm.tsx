import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { KhatmCard } from '@/components/planner';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Badge, Button, Card, Chip, Icon, Row, SectionHeader, Stepper, Text } from '@/components/ui';
import { ramadanInfo, hijriMonthLength } from '@/core/hijri';
import { LAYOUT_PAGES } from '@/core/mushafLayout';
import { addDays, diffDays, formatGregorian, keyToUtcNoon, type DateKey } from '@/core/time';
import { getDayProgress, listGoals, saveGoal, setGoalActive, type Goal } from '@/data/repositories/plannerRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { spacing } from '@/theme/tokens';
import { addGoalProgress } from '@/viewmodels/actions';
import { bumpData, useAsync } from '@/viewmodels/common';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

const KHATM_ID = 'g-khatm';

function PlanForm({ today, existing, onDone }: { today: DateKey; existing?: Goal; onDone: () => void }) {
  const { t, lang } = useT();
  const layoutSetting = useSettings((s) => s.mushafLayout);
  const hijriAdj = useSettings((s) => s.hijriAdjustment);
  const lastRead = useSettings((s) => s.lastRead);
  const layout = existing?.meta.layout ?? layoutSetting;
  const total = LAYOUT_PAGES[layout];
  const initialDays = existing?.meta.end ? Math.max(1, diffDays(existing.meta.end, today) + 1) : 30;
  const [days, setDays] = useState(initialDays);
  const [startPage, setStartPage] = useState(existing ? 0 : 0);
  const end = addDays(today, days - 1);
  const remaining = total - startPage;
  const perDay = Math.ceil(remaining / days);
  const r = ramadanInfo(today, hijriAdj);
  const ramadanEnd = r.startKey ? addDays(r.startKey, (r.length || hijriMonthLength(r.hijriYear, 9)) - 1) : null;
  const presets: { label: string; days: number }[] = [
    { label: t('khatm.preset.days', { count: 7 }), days: 7 },
    { label: t('khatm.preset.days', { count: 30 }), days: 30 },
    { label: t('khatm.preset.months', { count: 2 }), days: 60 },
    { label: t('khatm.preset.months', { count: 3 }), days: 90 },
    { label: t('khatm.preset.months', { count: 6 }), days: 182 },
    { label: t('khatm.preset.year'), days: 365 },
  ];
  if (ramadanEnd && ramadanEnd > today) presets.push({ label: t('khatm.preset.ramadan'), days: diffDays(ramadanEnd, today) + 1 });
  const fmt = (d: DateKey) => formatGregorian(keyToUtcNoon(d), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' });
  const lastReadPage = lastRead ? (layout === 16 ? null : lastRead.page) : null;

  const save = async () => {
    const goal: Goal = {
      id: KHATM_ID,
      kind: 'khatm',
      title: 'Quran khatm plan',
      target: perDay,
      unit: 'pages',
      icon: 'calendar-check-outline',
      color: 'gold',
      days: '1111111',
      reminder: existing?.reminder ?? '@isha+30',
      sort: -1,
      active: true,
      builtin: 'khatm',
      period: 'daily',
      meta: { start: today, end, startPage, layout, slot: 'anytime' },
    };
    await saveGoal(goal);
    bumpData();
    void rescheduleAll('khatm').catch(() => undefined);
    toast(t('khatm.saved'), 'check');
    onDone();
  };

  return (
    <>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subtitle">{t('khatm.finishBy')}</Text>
        <Row gap={8} wrap>
          {presets.map((p) => (
            <Chip key={p.label} label={p.label} selected={days === p.days} onPress={() => setDays(p.days)} />
          ))}
        </Row>
        <Row justify="space-between">
          <Text variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
            {t('khatm.customDays')}
          </Text>
          <Stepper label={t('khatm.customDays')} value={days} min={1} max={1095} onChange={setDays} />
        </Row>
        <Badge label={t('khatm.endDate', { date: fmt(end) })} icon="calendar" tone="emerald" />
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="subtitle">{t('khatm.startFrom')}</Text>
        <Row justify="space-between">
          <Text variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1 }}>
            {startPage === 0 ? t('khatm.fromBeginning') : t('khatm.pagesDone', { count: startPage })}
          </Text>
          <Stepper label={t('khatm.startFrom')} value={startPage} min={0} max={total - 1} onChange={setStartPage} />
        </Row>
        {lastReadPage && lastReadPage > 1 ? <Chip label={t('khatm.continueFrom', { page: lastReadPage })} icon="bookmark-outline" onPress={() => setStartPage(lastReadPage - 1)} /> : null}
        <Text variant="caption" color="onSurfaceVariant">
          {t('khatm.layoutNote', { lines: layout, pages: total })}
        </Text>
      </Card>

      <Card variant="tonal" style={{ gap: 4 }}>
        <Text variant="title" color="onPrimaryContainer">
          {t('khatm.perDay', { count: perDay })}
        </Text>
        <Text variant="bodySmall" color="onPrimaryContainer">
          {t('khatm.perDayHint', { pages: remaining, days, juz: (perDay / (total / 30)).toFixed(1) })}
        </Text>
      </Card>
      <Button label={existing ? t('khatm.update') : t('khatm.start')} icon="check" onPress={() => void save()} full />
    </>
  );
}

export default function KhatmScreen() {
  const { t } = useT();
  const pt = usePrayerTimes(60_000);
  const today = pt.todayKey;
  const goals = useAsync(() => listGoals(true), []);
  const progress = useAsync(() => getDayProgress(today), [today]);
  const plan = (goals.data ?? []).find((g) => g.id === KHATM_ID && g.active);
  const p = (progress.data ?? []).find((x) => x.goal.id === KHATM_ID);
  const [editing, setEditing] = useState(false);
  const [pageInput, setPageInput] = useState<number | null>(null);

  if (goals.data === undefined) return <Screen back title={t('khatm.title')}>{null}</Screen>;

  if (!plan || editing) {
    return (
      <Screen back title={plan ? t('khatm.edit') : t('khatm.setUp')} subtitle={t('khatm.setUpHint')}>
        <PlanForm today={today} existing={plan} onDone={() => setEditing(false)} />
      </Screen>
    );
  }

  const k = p?.khatm;
  const position = pageInput ?? k?.position ?? 0;
  const applyPosition = async () => {
    if (!k || pageInput == null) return;
    const delta = pageInput - k.position;
    if (delta !== 0) await addGoalProgress(plan, today, delta, today);
    setPageInput(null);
    toast(t('khatm.updated'), 'check');
  };

  return (
    <Screen back title={t('khatm.title')} subtitle={k ? t('khatm.endsIn', { count: k.daysLeft }) : undefined}>
      {p ? <KhatmCard p={p} /> : null}

      <SectionHeader title={t('khatm.logPhysical')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('khatm.physicalHint')}
        </Text>
        <Row justify="space-between">
          <Text variant="subtitle" style={{ flex: 1 }}>
            {t('khatm.pagesToday')}
          </Text>
          <Row gap={0}>
            <Button label="−1" variant="text" size="sm" disabled={!p || p.manualToday <= 0} onPress={() => p && void addGoalProgress(plan, today, -1, today)} />
            <Button label="+1" variant="tonal" size="sm" onPress={() => void addGoalProgress(plan, today, 1, today)} />
            <Button label="+5" variant="tonal" size="sm" onPress={() => void addGoalProgress(plan, today, 5, today)} />
          </Row>
        </Row>
        <Row justify="space-between">
          <Text variant="subtitle" style={{ flex: 1 }}>
            {t('khatm.iAmOnPage')}
          </Text>
          <Stepper label={t('khatm.iAmOnPage')} value={position} min={0} max={k?.totalPages ?? 604} onChange={setPageInput} />
        </Row>
        {pageInput != null ? <Button label={t('khatm.setPosition', { page: pageInput })} icon="check" onPress={() => void applyPosition()} /> : null}
      </Card>

      <Card variant="filled" style={{ gap: spacing.sm }}>
        <Row gap={10}>
          <Icon name="information-outline" color="primary" />
          <Text variant="bodySmall" style={{ flex: 1 }}>
            {t('khatm.autoHint')}
          </Text>
        </Row>
      </Card>

      <Row gap={spacing.sm}>
        <Button label={t('khatm.edit')} icon="pencil" variant="tonal" style={{ flex: 1 }} onPress={() => setEditing(true)} />
        <Button
          label={t('khatm.end')}
          icon="close"
          variant="text"
          style={{ flex: 1 }}
          onPress={() =>
            Alert.alert(t('khatm.end'), t('khatm.endConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('khatm.end'),
                style: 'destructive',
                onPress: () =>
                  void setGoalActive(KHATM_ID, false).then(() => {
                    bumpData();
                    router.back();
                  }),
              },
            ])
          }
        />
      </Row>
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}
