import React, { useEffect, useState } from 'react';
import { TextInput, View } from 'react-native';
import { PRAYER_ICONS } from '@/components/islamic';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, haptic, Icon, IconButton, ProgressBar, Row, SectionHeader, Segmented, Sheet, SwitchRow, Text, type IconName } from '@/components/ui';
import { addMissedDays, daysToFinish, doneOn, offerOne, periodDays, prayersFor, qazaOwed, totalDone, totalOwed, undoOne, type QazaPrayer, type QazaSettings } from '@/core/qaza';
import { formatGregorian, keyToUtcNoon } from '@/core/time';
import { getMissedCounts } from '@/data/repositories/prayerRepository';
import { intlLocale, useT } from '@/i18n';
import { rescheduleAll } from '@/services/notifications';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { useAsync, useToday } from '@/viewmodels/common';

const ICON: Record<QazaPrayer, IconName> = { ...(PRAYER_ICONS as Record<Exclude<QazaPrayer, 'witr'>, IconName>), witr: 'star-crescent' };
const PER_DAY = [1, 2, 5, 6, 10];

/**
 * Qaza prayers: what is still owed for each prayer — from the prayer log (prayers marked Missed) and from earlier
 * years added by hand — ticked off one by one as each is made up, with an estimate of when it will be done.
 */
export default function QazaScreen() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const today = useToday();
  const q = useSettings((s) => s.qaza);
  const update = useSettings((s) => s.update);
  const missed = useAsync(getMissedCounts, []);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [countsOpen, setCountsOpen] = useState(false);

  const owed = qazaOwed(missed.data ?? {}, q);
  const list = prayersFor(q);
  const total = totalOwed(owed, q);
  const done = totalDone(q);
  const todayCount = doneOn(q, today);
  const name = (p: QazaPrayer) => (p === 'witr' ? t('qaza.witrName') : t(`prayers.${p}`));
  const set = (fn: (x: QazaSettings) => QazaSettings) => update('qaza', fn);

  // Keep the evening reminder's count current.
  useEffect(() => {
    if (q.reminder) void rescheduleAll('qaza');
  }, [q.reminder, total]);

  const finishIn = (() => {
    const days = daysToFinish(total, q.perDay);
    if (days >= 354 * 2) return t('qaza.years', { count: Math.round(days / 354) });
    if (days >= 60) return t('qaza.months', { count: Math.round(days / 30) });
    return t('qaza.days', { count: days });
  })();

  const offer = (p: QazaPrayer) => {
    haptic('success');
    set((x) => offerOne(x, p, today));
    toast(t('qaza.offeredToast', { prayer: name(p) }), 'check-circle-outline');
  };

  return (
    <Screen back title={t('qaza.title')} subtitle={t('qaza.subtitle')}>
      {/* ── What is owed, at a glance */}
      <View style={{ borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, backgroundColor: colors.primaryContainer }}>
        <Row gap={14}>
          <View style={{ minWidth: 64, height: 64, paddingHorizontal: 10, borderRadius: 32, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="headline" weight="bold" color="primary" script="latin" numberOfLines={1} adjustsFontSizeToFit>
              {String(total)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="subtitle" color="onPrimaryContainer">
              {total ? t('qaza.owed', { count: total }) : t('qaza.noneOwed')}
            </Text>
            <Text variant="bodySmall" color="onPrimaryContainer" style={{ opacity: 0.85 }}>
              {[done ? t('qaza.madeUp', { count: done }) : null, todayCount ? t('qaza.todayDone', { count: todayCount }) : null].filter(Boolean).join(' · ') || t('qaza.earlierHint')}
            </Text>
          </View>
        </Row>
        {total + done > 0 ? <ProgressBar progress={done / (done + total)} color={colors.primary} track={colors.surface} /> : null}
        {total ? (
          <>
            <Text variant="bodySmall" color="onPrimaryContainer">
              {t('qaza.finish', { perDay: q.perDay, time: finishIn })}
            </Text>
            <Row gap={6} wrap>
              <Text variant="caption" color="onPrimaryContainer" style={{ marginEnd: 2 }}>
                {t('qaza.perDayLabel')}
              </Text>
              {PER_DAY.map((n) => (
                <Chip key={n} compact label={String(n)} selected={q.perDay === n} onPress={() => set((x) => ({ ...x, perDay: n }))} />
              ))}
            </Row>
          </>
        ) : null}
      </View>

      {/* ── Each prayer: owed, and a tick for each one made up */}
      <SectionHeader title={t('qaza.listTitle')} icon="history" />
      <Card padding={0}>
        {list.map((p, i) => {
          const logged = p === 'witr' ? (missed.data?.isha ?? 0) : (missed.data?.[p] ?? 0);
          const earlier = q.extra[p] ?? 0;
          return (
            <Row
              key={p}
              gap={12}
              style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: i ? 1 : 0, borderTopColor: colors.outlineVariant }}
            >
              <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: colors.secondaryContainer, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ICON[p]} size={21} color="onSecondaryContainer" />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="subtitle">{name(p)}</Text>
                <Text variant="caption" color="onSurfaceVariant" numberOfLines={2}>
                  {t('qaza.fromLog', { log: logged, extra: earlier })}
                </Text>
              </View>
              <Text variant="title" weight="bold" script="latin" color={owed[p] ? 'primary' : 'onSurfaceVariant'} style={{ minWidth: 36, textAlign: 'center' }}>
                {String(owed[p])}
              </Text>
              {q.done[p] ? <IconButton icon="undo-variant" size={34} label={t('qaza.undo', { prayer: name(p) })} onPress={() => set((x) => undoOne(x, p))} /> : null}
              <IconButton
                icon="check-bold"
                size={42}
                variant={owed[p] ? 'filled' : 'tonal'}
                disabled={!owed[p]}
                label={t('qaza.offered', { prayer: name(p) })}
                onPress={() => offer(p)}
              />
            </Row>
          );
        })}
      </Card>

      {/* ── Earlier missed prayers */}
      <SectionHeader title={t('qaza.earlierTitle')} icon="calendar-clock" />
      <Card style={{ gap: spacing.sm }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('qaza.earlierHint')}
        </Text>
        <Row gap={8} wrap>
          <Button label={t('qaza.addPeriod')} icon="plus" size="sm" onPress={() => setPeriodOpen(true)} />
          <Button label={t('qaza.editCounts')} icon="pencil-outline" size="sm" variant="tonal" onPress={() => setCountsOpen(true)} />
        </Row>
      </Card>

      {/* ── History */}
      {q.history.length ? (
        <>
          <SectionHeader title={t('qaza.history')} icon="check-all" />
          <Card padding={0}>
            {q.history
              .slice(-6)
              .reverse()
              .map((h, i) => (
                <Row key={`${h.d}-${i}`} gap={10} style={{ paddingHorizontal: spacing.lg, paddingVertical: 10 }}>
                  <Icon name="check-circle" size={18} color="success" />
                  <Text variant="body" style={{ flex: 1 }}>
                    {name(h.p)}
                  </Text>
                  <Text variant="caption" color="onSurfaceVariant">
                    {formatGregorian(keyToUtcNoon(h.d), { locale: intlLocale(lang), style: 'medium', timeZone: 'UTC' })}
                  </Text>
                </Row>
              ))}
          </Card>
        </>
      ) : null}

      {/* ── Settings */}
      <SectionHeader title={t('qaza.settingsTitle')} icon="cog-outline" />
      <Card padding={0}>
        <SwitchRow icon="star-crescent" title={t('qaza.witr')} subtitle={t('qaza.witrHint')} value={q.witr} onValueChange={(v) => set((x) => ({ ...x, witr: v }))} />
        <SwitchRow
          icon="bell-ring-outline"
          title={t('qaza.reminder')}
          subtitle={t('qaza.reminderHint')}
          value={q.reminder}
          onValueChange={(v) => {
            set((x) => ({ ...x, reminder: v }));
            void rescheduleAll('qaza');
          }}
        />
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('qaza.note')}
      </Text>

      <PeriodSheet visible={periodOpen} onClose={() => setPeriodOpen(false)} onAdd={(days) => set((x) => addMissedDays(x, days))} />
      {countsOpen ? (
        <CountsSheet
          list={list}
          value={q.extra}
          name={name}
          onClose={() => setCountsOpen(false)}
          onSave={(extra) => set((x) => ({ ...x, extra }))}
        />
      ) : null}
    </Screen>
  );
}

function NumberField({ value, onChange, label, width = 120 }: { value: number; onChange: (v: number) => void; label: string; width?: number }) {
  const { colors } = useTheme();
  return (
    <TextInput
      accessibilityLabel={label}
      keyboardType="number-pad"
      value={value ? String(value) : ''}
      placeholder="0"
      placeholderTextColor={colors.onSurfaceVariant}
      onChangeText={(s) => onChange(Math.min(99999, Number(s.replace(/[^0-9]/g, '')) || 0))}
      style={{
        width,
        height: 48,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.outlineVariant,
        paddingHorizontal: spacing.md,
        color: colors.onSurface,
        fontFamily: fonts.latin.semibold,
        fontSize: 18,
        textAlign: 'center',
      }}
    />
  );
}

function PeriodSheet({ visible, onClose, onAdd }: { visible: boolean; onClose: () => void; onAdd: (days: number) => void }) {
  const { t } = useT();
  const [n, setN] = useState(0);
  const [unit, setUnit] = useState<'day' | 'month' | 'year'>('year');
  const days = periodDays(n, unit);
  const close = () => {
    setN(0);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={close} title={t('qaza.periodTitle')}>
      <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
        <Text variant="label" color="onSurfaceVariant">
          {t('qaza.periodHow')}
        </Text>
        <NumberField value={n} onChange={setN} label={t('qaza.periodHow')} width={140} />
        <Segmented
          value={unit}
          onChange={setUnit}
          options={[
            { value: 'day', label: t('qaza.unitDay') },
            { value: 'month', label: t('qaza.unitMonth') },
            { value: 'year', label: t('qaza.unitYear') },
          ]}
        />
        {days ? (
          <Text variant="bodySmall" color="onSurfaceVariant">
            {t('qaza.periodAdds', { count: days })}
          </Text>
        ) : null}
        <Button
          label={t('qaza.add')}
          icon="plus"
          disabled={!days}
          onPress={() => {
            onAdd(days);
            close();
          }}
        />
      </View>
    </Sheet>
  );
}

function CountsSheet({
  list,
  value,
  name,
  onClose,
  onSave,
}: {
  list: readonly QazaPrayer[];
  value: QazaSettings['extra'];
  name: (p: QazaPrayer) => string;
  onClose: () => void;
  onSave: (v: QazaSettings['extra']) => void;
}) {
  const { t } = useT();
  const [draft, setDraft] = useState(value);
  return (
    <Sheet visible onClose={onClose} title={t('qaza.countsTitle')}>
      <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
        {list.map((p) => (
          <Row key={p} gap={spacing.md}>
            <Icon name={ICON[p]} size={20} color="secondary" />
            <Text variant="subtitle" style={{ flex: 1 }}>
              {name(p)}
            </Text>
            <NumberField value={draft[p] ?? 0} onChange={(v) => setDraft({ ...draft, [p]: v })} label={name(p)} />
          </Row>
        ))}
        <Button
          label={t('qaza.save')}
          icon="check"
          onPress={() => {
            onSave(draft);
            onClose();
          }}
        />
      </View>
    </Sheet>
  );
}
