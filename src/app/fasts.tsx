import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, Icon, IconButton, ProgressBar, Row, SectionHeader, Segmented, Sheet, Stepper, SwitchRow, Text, type IconName } from '@/components/ui';
import { debtLeft, ramadanLeft, upcomingSpecialFasts, type FastDebt } from '@/core/fasting';
import { formatHijri, gregorianKeyToHijri } from '@/core/hijri';
import { formatGregorian, keyToUtcNoon, type DateKey } from '@/core/time';
import { getFastingTotals } from '@/data/repositories/activityRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { logFast } from '@/viewmodels/actions';
import { useAsync, useToday } from '@/viewmodels/common';

const KIND_ICON: Record<FastDebt['kind'], IconName> = { nadhr: 'hand-heart-outline', kaffarah: 'scale-balance', other: 'calendar-heart' };
const newId = () => Math.random().toString(36).slice(2, 10);

/**
 * My fasts: what is still owed — Ramadan days (from the Ramadan log, plus earlier ones added by hand), vows,
 * expiations and any other fast — each ticked off as it is kept, with reminders before the special Sunnah fasts.
 */
export default function FastsScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const fasts = useSettings((s) => s.fasts);
  const n = useSettings((s) => s.notifications);
  const adj = useSettings((s) => s.hijriAdjustment);
  const update = useSettings((s) => s.update);
  const totals = useAsync(getFastingTotals, []);
  const [editing, setEditing] = useState<FastDebt | null>(null);
  const [extraOpen, setExtraOpen] = useState(false);

  const ramadanOwed = ramadanLeft(totals.data?.missedRamadan ?? 0, fasts.extraQada, totals.data?.qadaDone ?? 0);
  const open = fasts.debts.filter((d) => d.waiting || debtLeft(d) > 0);
  const finished = fasts.debts.filter((d) => !d.waiting && debtLeft(d) === 0);
  const owed = ramadanOwed + open.reduce((s, d) => s + debtLeft(d), 0);
  const waiting = open.filter((d) => d.waiting).length;
  const upcoming = useMemo(() => upcomingSpecialFasts(today, adj, 400, 3), [today, adj]);
  const fmt = (d: DateKey) => formatGregorian(keyToUtcNoon(d), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' });

  const setNotif = (patch: Partial<typeof n>) => {
    useSettings.getState().set({ notifications: { ...n, ...patch } });
    void rescheduleAll('fasts');
  };
  const saveDebt = (d: FastDebt) => update('fasts', (f) => ({ ...f, debts: f.debts.some((x) => x.id === d.id) ? f.debts.map((x) => (x.id === d.id ? d : x)) : [...f.debts, d] }));
  const removeDebt = (id: string) => update('fasts', (f) => ({ ...f, debts: f.debts.filter((x) => x.id !== id) }));

  /** Kept one today: ticks it off and writes today's fast to the fasting log (shown on the calendar). */
  const keepOne = (d: FastDebt) => {
    if (d.done.includes(today)) {
      toast(t('fasts.alreadyToday'), 'information-outline');
      return;
    }
    saveDebt({ ...d, done: [...d.done, today] });
    void logFast(today, d.kind === 'other' ? 'voluntary' : d.kind, 'fasted', today);
    toast(t('fasts.keptToast'), 'check-circle-outline');
  };
  const undoOne = (d: FastDebt) => {
    const last = d.done[d.done.length - 1];
    if (!last) return;
    saveDebt({ ...d, done: d.done.slice(0, -1) });
    if (last === today) void logFast(today, d.kind === 'other' ? 'voluntary' : d.kind, null, today);
  };
  const keepRamadan = () => {
    void logFast(today, 'qada', 'fasted', today).then(() => totals.reload());
    toast(t('fasts.keptToast'), 'check-circle-outline');
  };

  return (
    <Screen back title={t('fasts.title')} subtitle={t('fasts.subtitle')}>
      {/* ── What is owed, at a glance */}
      <View style={{ borderRadius: radius.xl, padding: spacing.lg, gap: spacing.xs, backgroundColor: colors.primaryContainer }}>
        <Row gap={12}>
          <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="headline" weight="bold" color="primary">
              {String(owed)}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text variant="subtitle" color="onPrimaryContainer">
              {owed ? t('fasts.owed', { count: owed }) : t('fasts.noneOwed')}
            </Text>
            <Text variant="bodySmall" color="onPrimaryContainer" style={{ opacity: 0.85 }}>
              {waiting ? t('fasts.waitingCount', { count: waiting }) : t('fasts.owedHint')}
            </Text>
          </View>
        </Row>
      </View>

      {/* ── Ramadan make-up days */}
      <SectionHeader title={t('fasts.ramadanTitle')} icon="moon-waxing-crescent" />
      <Card style={{ gap: spacing.sm }}>
        <Row gap={12}>
          <Icon name="calendar-refresh" color="secondary" />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t('fasts.ramadanLeft', { count: ramadanOwed })}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {t('fasts.ramadanHint', { logged: totals.data?.missedRamadan ?? 0, extra: fasts.extraQada, kept: totals.data?.qadaDone ?? 0 })}
            </Text>
          </View>
        </Row>
        <Row gap={8} wrap>
          {ramadanOwed > 0 ? <Button label={t('fasts.keptToday')} icon="check" size="sm" onPress={keepRamadan} /> : null}
          <Button label={t('fasts.addEarlier')} icon="plus" size="sm" variant="tonal" onPress={() => setExtraOpen(true)} />
        </Row>
      </Card>

      {/* ── Vows, expiations and other fasts */}
      <SectionHeader
        title={t('fasts.listTitle')}
        icon="hand-heart-outline"
        action={t('fasts.add')}
        onAction={() => setEditing({ id: newId(), kind: 'nadhr', title: '', total: 1, done: [], createdAt: Date.now() })}
      />
      {open.length === 0 ? (
        <Card variant="filled" onPress={() => setEditing({ id: newId(), kind: 'nadhr', title: '', total: 1, done: [], createdAt: Date.now() })}>
          <Row gap={12}>
            <Icon name="plus-circle-outline" color="primary" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle">{t('fasts.emptyTitle')}</Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('fasts.emptyHint')}
              </Text>
            </View>
          </Row>
        </Card>
      ) : (
        open.map((d) => (
          <Card key={d.id} style={{ gap: spacing.sm }}>
            <Row gap={12}>
              <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={KIND_ICON[d.kind]} size={21} color="onSecondaryContainer" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subtitle" numberOfLines={2}>
                  {d.title || t(`fasts.kind.${d.kind}`)}
                </Text>
                <Text variant="caption" color="onSurfaceVariant">
                  {d.waiting ? t('fasts.waiting') : `${t(`fasts.kind.${d.kind}`)} · ${t('fasts.progress', { done: d.done.length, total: d.total })}`}
                </Text>
              </View>
              <IconButton icon="pencil-outline" size={36} label={t('common.edit')} onPress={() => setEditing(d)} />
            </Row>
            {d.waiting ? (
              <Button label={t('fasts.fulfilled')} icon="check-decagram-outline" size="sm" variant="tonal" onPress={() => saveDebt({ ...d, waiting: false })} />
            ) : (
              <>
                <ProgressBar progress={d.total ? d.done.length / d.total : 0} color={colors.primary} />
                <Row gap={8} wrap>
                  <Button label={t('fasts.keptToday')} icon="check" size="sm" onPress={() => keepOne(d)} />
                  {d.done.length ? <Button label={t('fasts.undo')} icon="undo" size="sm" variant="text" onPress={() => undoOne(d)} /> : null}
                </Row>
              </>
            )}
          </Card>
        ))
      )}
      {finished.length ? (
        <Card variant="filled" padding={0}>
          {finished.map((d) => (
            <Row key={d.id} gap={10} style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
              <Icon name="check-circle" size={20} color="success" />
              <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>
                {d.title || t(`fasts.kind.${d.kind}`)}
              </Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('fasts.progress', { done: d.done.length, total: d.total })}
              </Text>
              <IconButton icon="trash-can-outline" size={32} label={t('common.delete')} onPress={() => removeDebt(d.id)} />
            </Row>
          ))}
        </Card>
      ) : null}

      {/* ── Coming Sunnah fasts and reminders */}
      <SectionHeader title={t('fasts.upcomingTitle')} icon="star-crescent" />
      <Card padding={0}>
        {upcoming.map((u) => (
          <Row key={u.date} gap={12} style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md }}>
            <Icon name="calendar-star" size={20} color="secondary" />
            <View style={{ flex: 1 }}>
              <Text variant="subtitle">{t(`fasts.special.${u.kind}`)}</Text>
              <Text variant="caption" color="onSurfaceVariant">{`${fmt(u.date)} · ${formatHijri(gregorianKeyToHijri(u.date, adj), lang)}`}</Text>
            </View>
          </Row>
        ))}
        <SwitchRow icon="bell-ring-outline" title={t('fasts.remindSpecial')} subtitle={t('fasts.remindSpecialHint')} value={n.specialFasts} onValueChange={(v) => setNotif({ specialFasts: v })} />
        <SwitchRow icon="calendar-week" title={t('fasts.remindRoutine')} subtitle={t('fasts.remindRoutineHint')} value={n.sunnahFasts} onValueChange={(v) => setNotif({ sunnahFasts: v })} />
        <SwitchRow icon="hand-heart-outline" title={t('fasts.remindOwed')} subtitle={t('fasts.remindOwedHint')} value={n.owedFastNudge} onValueChange={(v) => setNotif({ owedFastNudge: v })} />
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('fasts.note')}
      </Text>

      <ExtraQadaSheet visible={extraOpen} value={fasts.extraQada} onClose={() => setExtraOpen(false)} onSave={(v) => update('fasts', (f) => ({ ...f, extraQada: v }))} />
      {editing ? (
        <DebtEditor
          key={editing.id}
          debt={editing}
          isNew={!fasts.debts.some((d) => d.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(d) => {
            saveDebt(d);
            setEditing(null);
          }}
          onDelete={() => {
            removeDebt(editing.id);
            setEditing(null);
          }}
        />
      ) : null}
    </Screen>
  );
}

function ExtraQadaSheet({ visible, value, onClose, onSave }: { visible: boolean; value: number; onClose: () => void; onSave: (v: number) => void }) {
  const { t } = useT();
  const [v, setV] = useState(value);
  return (
    <Sheet visible={visible} onClose={onClose} title={t('fasts.addEarlier')}>
      <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('fasts.earlierHint')}
        </Text>
        <Row justify="center">
          <Stepper label={t('fasts.days')} value={v} min={0} max={400} onChange={setV} />
        </Row>
        <Button
          label={t('common.save')}
          icon="check"
          onPress={() => {
            onSave(v);
            onClose();
          }}
        />
      </View>
    </Sheet>
  );
}

function DebtEditor({ debt, isNew, onClose, onSave, onDelete }: { debt: FastDebt; isNew: boolean; onClose: () => void; onSave: (d: FastDebt) => void; onDelete: () => void }) {
  const { t } = useT();
  const { colors, isRTL } = useTheme();
  const [draft, setDraft] = useState(debt);
  const field = { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.outlineVariant, paddingHorizontal: spacing.md, color: colors.onSurface, fontFamily: fonts.latin.medium, fontSize: 15, textAlign: isRTL ? ('right' as const) : ('left' as const) };
  return (
    <Sheet visible onClose={onClose} title={isNew ? t('fasts.add') : t('fasts.edit')}>
      <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
        <Segmented
          value={draft.kind}
          onChange={(kind) => setDraft({ ...draft, kind })}
          options={[
            { value: 'nadhr', label: t('fasts.kind.nadhr') },
            { value: 'kaffarah', label: t('fasts.kind.kaffarah') },
            { value: 'other', label: t('fasts.kind.other') },
          ]}
        />
        <Text variant="caption" color="onSurfaceVariant">
          {t(`fasts.kindHint.${draft.kind}`)}
        </Text>
        <TextInput
          value={draft.title}
          onChangeText={(title) => setDraft({ ...draft, title })}
          placeholder={t(`fasts.placeholder.${draft.kind}`)}
          placeholderTextColor={colors.outline}
          style={field}
          accessibilityLabel={t('fasts.titleLabel')}
        />
        <Row justify="space-between">
          <Text variant="subtitle">{t('fasts.days')}</Text>
          <Stepper label={t('fasts.days')} value={draft.total} min={Math.max(1, draft.done.length)} max={365} onChange={(total) => setDraft({ ...draft, total })} />
        </Row>
        {draft.kind === 'nadhr' ? (
          <SwitchRow icon="timer-sand" title={t('fasts.waitingSwitch')} subtitle={t('fasts.waitingSwitchHint')} value={!!draft.waiting} onValueChange={(waiting) => setDraft({ ...draft, waiting })} />
        ) : null}
        <Row gap={8} wrap>
          {!isNew ? <Chip icon="trash-can-outline" label={t('common.delete')} onPress={onDelete} /> : null}
          <View style={{ flex: 1 }} />
          <Button label={t('common.save')} icon="check" onPress={() => onSave({ ...draft, title: draft.title.trim(), waiting: draft.kind === 'nadhr' ? draft.waiting : false })} />
        </Row>
      </View>
    </Sheet>
  );
}
