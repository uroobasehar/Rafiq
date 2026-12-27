import { router } from 'expo-router';
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, ListItem, Row, SectionHeader, Segmented, Sheet, Stepper, SwitchRow, Text } from '@/components/ui';
import type { HifzPlan } from '@/core/hifz';
import { parseReminder, formatReminder, type ReminderSpec } from '@/core/planner';
import { getSurahs } from '@/data/repositories/quranRepository';
import { intlLocale, useT } from '@/i18n';
import { downloadOfflineArabic, explainOfflineArabic, offlineArabicInstalled, speechSupport } from '@/services/speech';
import { useSettings } from '@/stores/settingsStore';
import { spacing } from '@/theme/tokens';
import { formatGregorian, keyToUtcNoon, addDays } from '@/core/time';
import { useAsync } from '@/viewmodels/common';

const ANCHORS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;

/** The hifz plan: where to start, how much new each day, and how much to revise. */
export default function HifzPlanScreen() {
  const { t, lang } = useT();
  const saved = useSettings((s) => s.hifz);
  const set = useSettings((s) => s.set);
  const [p, setP] = useState<HifzPlan>({ ...saved, enabled: true });
  const [pick, setPick] = useState(false);
  const surahs = useAsync(getSurahs, []);
  const support = speechSupport();
  const offline = useAsync(offlineArabicInstalled, []);
  const patch = (x: Partial<HifzPlan>) => setP((cur) => ({ ...cur, ...x }));
  const reminder: ReminderSpec | null = parseReminder(p.reminder);

  const weekdays = Array.from({ length: 7 }, (_, i) => formatGregorian(keyToUtcNoon(addDays('2023-01-01', i)), { locale: intlLocale(lang), style: 'weekday', timeZone: 'UTC' }));
  const name = (n: number) => surahs.data?.[n - 1]?.nameTranslit ?? String(n);

  return (
    <Screen back title={t('hifz.planTitle')} subtitle={t('hifz.planSubtitle')}>
      <SectionHeader title={t('hifz.orderTitle')} />
      <Card style={{ gap: spacing.md }}>
        <Segmented
          value={p.order}
          onChange={(order) =>
            // The natural starting surah follows the order: an-Nas going backwards, al-Fatihah going forwards.
            patch({ order, startSurah: order === 'forward' && p.startSurah === 114 ? 1 : order === 'reverse' && p.startSurah === 1 ? 114 : p.startSurah })
          }
          options={[
            { value: 'reverse', label: t('hifz.orderReverse') },
            { value: 'forward', label: t('hifz.orderForward') },
          ]}
        />
        <Text variant="caption" color="onSurfaceVariant">
          {p.order === 'reverse' ? t('hifz.orderReverseHint') : t('hifz.orderForwardHint')}
        </Text>
        <ListItem icon="book-arrow-right-outline" title={t('hifz.startAt')} subtitle={`${p.startSurah}. ${name(p.startSurah)}`} chevron onPress={() => setPick(true)} />
      </Card>

      <SectionHeader title={t('hifz.sabaq')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="caption" color="onSurfaceVariant">
          {t('hifz.sabaqHint')}
        </Text>
        <Segmented
          value={p.sabaqUnit}
          onChange={(sabaqUnit) => patch({ sabaqUnit, sabaqAmount: sabaqUnit === 'pages' ? 1 : sabaqUnit === 'ayahs' ? 3 : 5 })}
          options={[
            { value: 'lines', label: t('hifz.unit.lines') },
            { value: 'ayahs', label: t('hifz.unit.ayahs') },
            { value: 'pages', label: t('hifz.unit.pages') },
          ]}
        />
        <Row justify="space-between">
          <Text variant="subtitle">{t(`hifz.perDay.${p.sabaqUnit}`, { count: p.sabaqAmount })}</Text>
          <Stepper label={t('hifz.sabaq')} value={p.sabaqAmount} min={1} max={p.sabaqUnit === 'pages' ? 5 : 40} onChange={(v) => patch({ sabaqAmount: v })} />
        </Row>
      </Card>

      <SectionHeader title={t('hifz.sabqi')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="caption" color="onSurfaceVariant">
          {t('hifz.sabqiHint')}
        </Text>
        <Row justify="space-between">
          <Text variant="body" style={{ flex: 1 }}>
            {t('hifz.sabqiWindow', { count: p.sabqiWindow })}
          </Text>
          <Stepper label={t('hifz.sabqiWindowLabel')} value={p.sabqiWindow} min={2} max={60} step={2} onChange={(v) => patch({ sabqiWindow: v })} />
        </Row>
        <Row justify="space-between">
          <Text variant="body" style={{ flex: 1 }}>
            {t('hifz.pagesPerDay', { count: p.sabqiPerDay })}
          </Text>
          <Stepper label={t('hifz.sabqi')} value={p.sabqiPerDay} min={1} max={20} onChange={(v) => patch({ sabqiPerDay: v })} />
        </Row>
      </Card>

      <SectionHeader title={t('hifz.manzil')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="caption" color="onSurfaceVariant">
          {t('hifz.manzilHint')}
        </Text>
        <Row gap={8} wrap>
          {[5, 10, 20, 40].map((n) => (
            <Chip key={n} label={n === 20 ? t('hifz.oneJuz') : n === 40 ? t('hifz.twoJuz') : n === 10 ? t('hifz.halfJuz') : t('hifz.quarterJuz')} selected={p.manzilPerDay === n} onPress={() => patch({ manzilPerDay: n })} />
          ))}
        </Row>
        <Row justify="space-between">
          <Text variant="body" style={{ flex: 1 }}>
            {t('hifz.pagesPerDay', { count: p.manzilPerDay })}
          </Text>
          <Stepper label={t('hifz.manzil')} value={p.manzilPerDay} min={1} max={60} onChange={(v) => patch({ manzilPerDay: v })} />
        </Row>
      </Card>

      <SectionHeader title={t('hifz.daysTitle')} />
      <Card style={{ gap: spacing.md }}>
        <Row gap={6} wrap>
          {weekdays.map((w, i) => (
            <Chip key={i} label={w} selected={p.days[i] !== '0'} onPress={() => patch({ days: p.days.split('').map((c, k) => (k === i ? (c === '0' ? '1' : '0') : c)).join('') })} />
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

      <SectionHeader title={t('hifz.voiceTitle')} />
      <Card padding={0}>
        <SwitchRow icon="eye-off-outline" title={t('hifz.hideTextSetting')} subtitle={t('hifz.hideTextHint')} value={p.hideText} onValueChange={(v) => patch({ hideText: v })} />
        <SwitchRow
          icon="cellphone-lock"
          title={t('hifz.onDeviceOnly')}
          subtitle={support.onDevice ? t('hifz.onDeviceOnlyHint') : t('hifz.onDeviceUnavailable')}
          value={p.onDeviceOnly && support.onDevice}
          onValueChange={(v) => patch({ onDeviceOnly: v })}
        />
        {Platform.OS === 'android' ? (
          <ListItem
            icon="download-outline"
            title={t('hifz.offlineModel')}
            subtitle={offline.data === true ? t('hifz.offlineInstalled') : offline.data === false ? t('hifz.offlineMissing') : t('hifz.offlineUnknown')}
            trailing={
              offline.data === true ? undefined : (
                <Chip
                  compact
                  icon="download"
                  label={t('hifz.download')}
                  onPress={async () => {
                    const r = await downloadOfflineArabic();
                    if (r === 'failed') explainOfflineArabic();
                    else toast(r === 'done' ? t('hifz.offlineInstalled') : t('hifz.offlineStarted'));
                    offline.reload();
                  }}
                />
              )
            }
          />
        ) : null}
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {support.available ? t('hifz.privacyNote') : t('hifz.noSpeech')}
      </Text>

      <Button
        label={t('hifz.savePlan')}
        icon="check"
        onPress={() => {
          set({ hifz: p });
          toast(t('hifz.planSaved'));
          if (router.canGoBack()) router.back();
          else router.replace('/hifz');
        }}
      />
      {saved.enabled ? (
        <Button
          label={t('hifz.pausePlan')}
          variant="text"
          onPress={() => {
            set({ hifz: { ...saved, enabled: false } });
            router.back();
          }}
        />
      ) : null}
      <View style={{ height: spacing.lg }} />

      <Sheet visible={pick} onClose={() => setPick(false)} title={t('hifz.startAt')}>
        <View style={{ gap: 4 }}>
          {(surahs.data ?? []).map((s) => (
            <ListItem
              key={s.id}
              icon={p.startSurah === s.id ? 'radiobox-marked' : 'radiobox-blank'}
              iconBg="transparent"
              title={`${s.id}. ${s.nameTranslit}`}
              subtitle={s.nameAr}
              onPress={() => {
                patch({ startSurah: s.id });
                setPick(false);
              }}
            />
          ))}
        </View>
      </Sheet>
    </Screen>
  );
}
