import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { goalTitle, reminderLabel, useGoalTint } from '@/components/planner';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Icon, IconButton, Row, SectionHeader, Switch, Text, type IconName } from '@/components/ui';
import { parseReminder } from '@/core/planner';
import { formatGregorian, keyToUtcNoon } from '@/core/time';
import {
  GOAL_TEMPLATES,
  listGoals,
  saveGoal,
  setGoalActive,
  SETTINGS_REMINDER,
  type Goal,
  type GoalTemplate,
} from '@/data/repositories/plannerRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

/** Unique id for a goal added from a template (called from event handlers only). */
function newGoalId(key: string) {
  return `goal-${key}-${Date.now()}`;
}

function RoutineItem({ goal }: { goal: Goal }) {
  const { t, lang } = useT();
  const tint = useGoalTint(goal);
  const time24h = useSettings((s) => s.time24h);
  const notif = useSettings((s) => s.notifications);
  const fromSettings = goal.builtin ? SETTINGS_REMINDER[goal.builtin] : undefined;
  const reminder = fromSettings
    ? notif[fromSettings] && (typeof notif[fromSettings] === 'boolean' ? notif[fromSettings] : (notif[fromSettings] as { enabled: boolean }).enabled)
      ? t('planner.reminderOn')
      : null
    : reminderLabel(parseReminder(goal.reminder), t, lang, time24h);
  const period = goal.period !== 'daily' ? t(`planner.period.${goal.period}` as 'planner.period.weekly') : null;
  const toggle = async (v: boolean) => {
    await setGoalActive(goal.id, v);
    bumpData();
    void rescheduleAll('routine').catch(() => undefined);
  };
  return (
    <Card padding={spacing.md} onPress={() => router.push({ pathname: '/goal-editor', params: { id: goal.id } })}>
      <Row gap={12}>
        <View style={{ width: 40, height: 40, borderRadius: 13, backgroundColor: tint + '22', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={goal.icon as IconName} size={21} color={tint} />
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="subtitle" numberOfLines={1}>
            {goalTitle(goal, t)}
          </Text>
          <Text variant="caption" color="onSurfaceVariant" numberOfLines={1}>
            {[period, reminder ? `⏰ ${reminder}` : null].filter(Boolean).join('  ·  ') || t('planner.noReminderShort')}
          </Text>
        </View>
        <Switch value={goal.active} onValueChange={(v) => void toggle(v)} label={goalTitle(goal, t)} />
      </Row>
    </Card>
  );
}

export default function RoutineScreen() {
  const { t, lang } = useT();
  const goals = useAsync(() => listGoals(true), []);
  const all = (goals.data ?? []).filter((g) => g.kind !== 'khatm' && g.id !== 'g-adhkar');
  const daily = all.filter((g) => g.period === 'daily');
  const longer = all.filter((g) => g.period !== 'daily');
  const khatm = (goals.data ?? []).find((g) => g.kind === 'khatm' && g.active);
  const titles = new Set(all.map((g) => g.title));

  const addTemplate = async (tp: GoalTemplate) => {
    const title = t(`goals.templates.${tp.key}` as 'goals.templates.witr');
    await saveGoal({ ...tp.goal, id: newGoalId(tp.key), title, sort: all.length + 1, active: true, builtin: null });
    bumpData();
    toast(t('planner.added', { goal: title }), 'check');
    void rescheduleAll('routine').catch(() => undefined);
  };

  return (
    <Screen back title={t('planner.routineTitle')} subtitle={t('planner.routineSubtitle')}>
      <Card variant="filled" onPress={() => router.push('/khatm')}>
        <Row gap={12}>
          <Icon name="calendar-check-outline" color="primary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{khatm ? t('khatm.title') : t('khatm.setUp')}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {khatm?.meta.end
                ? t('khatm.endDate', { date: formatGregorian(keyToUtcNoon(khatm.meta.end), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' }) })
                : t('khatm.setUpHint')}
            </Text>
          </View>
          <Icon name="chevron-right" />
        </Row>
      </Card>

      <SectionHeader title={t('planner.dailyRoutine')} />
      {daily.map((g) => (
        <RoutineItem key={g.id} goal={g} />
      ))}

      {longer.length ? <SectionHeader title={t('planner.longerGoals')} /> : null}
      {longer.map((g) => (
        <RoutineItem key={g.id} goal={g} />
      ))}

      <Button label={t('planner.customHabit')} icon="plus" onPress={() => router.push('/goal-editor')} />

      <SectionHeader title={t('planner.suggestions')} />
      <Text variant="bodySmall" color="onSurfaceVariant">
        {t('planner.suggestionsHint')}
      </Text>
      {GOAL_TEMPLATES.map((tp) => {
        const title = t(`goals.templates.${tp.key}` as 'goals.templates.witr');
        const added = titles.has(title);
        return (
          <Card key={tp.key} variant="filled" padding={spacing.md}>
            <Row gap={12}>
              <Icon name={tp.goal.icon as IconName} color="secondary" />
              <View style={{ flex: 1 }}>
                <Text variant="subtitle">{title}</Text>
                <Text variant="caption" color="onSurfaceVariant" numberOfLines={2}>
                  {t(`goals.templateHints.${tp.key}` as 'goals.templateHints.witr')}
                </Text>
              </View>
              <IconButton icon={added ? 'check' : 'plus'} variant={added ? 'standard' : 'tonal'} disabled={added} label={t('planner.addThis', { goal: title })} onPress={() => void addTemplate(tp)} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
