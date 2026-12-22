import React from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Button, Card, Divider, ListItem, Row, SectionHeader, Segmented, Stepper, Text } from '@/components/ui';
import { DEFAULT_PRAYER_SETTINGS, METHODS, recommendedForCountry, TIMINGS, type HighLatId, type MadhabId } from '@/core/prayer';
import { useT } from '@/i18n';
import { useSettings } from '@/stores/settingsStore';
import { spacing } from '@/theme/tokens';
import { usePrayerTimes } from '@/viewmodels/usePrayerTimes';

export default function PrayerSettings() {
  const { t } = useT();
  const prayer = useSettings((s) => s.prayer);
  const location = useSettings((s) => s.location);
  const set = useSettings((s) => s.set);
  const pt = usePrayerTimes(60_000);
  const update = (patch: Partial<typeof prayer>) => set({ prayer: { ...prayer, ...patch } });
  const rec = recommendedForCountry(location?.iso2);

  return (
    <Screen back title={t('settings.prayerCalc')} subtitle={location?.city}>
      <Card variant="tonal">
        <Row justify="space-between" wrap>
          {TIMINGS.map((n) => (
            <View key={n} style={{ alignItems: 'center', minWidth: 52 }}>
              <Text variant="caption" color="onPrimaryContainer">{t(`prayers.${n}`)}</Text>
              <Text variant="label" weight="bold" color="onPrimaryContainer">{pt.formatTime(pt.today[n])}</Text>
            </View>
          ))}
        </Row>
      </Card>

      <SectionHeader title={t('settings.method')} />
      <Card padding={0}>
        {METHODS.map((m, i) => (
          <View key={m.id}>
            {i > 0 ? <Divider inset={spacing.lg} /> : null}
            <ListItem
              icon={prayer.method === m.id ? 'radiobox-marked' : 'radiobox-blank'}
              iconBg="transparent"
              title={t(`methods.${m.id}`)}
              subtitle={`${m.detail}${rec.method === m.id ? ' · ' + t('settings.recommended') : ''}`}
              onPress={() => update({ method: m.id })}
            />
          </View>
        ))}
      </Card>

      {prayer.method === 'custom' ? (
        <Card style={{ gap: spacing.md }}>
          <Row justify="space-between">
            <Text variant="subtitle">{t('settings.fajrAngle')}</Text>
            <Stepper label={t('settings.fajrAngle')} value={prayer.customFajrAngle} min={8} max={22} step={0.5} format={(v) => `${v}°`} onChange={(v) => update({ customFajrAngle: v })} />
          </Row>
          <Row justify="space-between">
            <Text variant="subtitle">{t('settings.ishaAngle')}</Text>
            <Stepper label={t('settings.ishaAngle')} value={prayer.customIshaAngle} min={8} max={22} step={0.5} format={(v) => `${v}°`} onChange={(v) => update({ customIshaAngle: v })} />
          </Row>
        </Card>
      ) : null}

      <SectionHeader title={t('settings.asrMethod')} />
      <Segmented<MadhabId>
        value={prayer.madhab}
        onChange={(v) => update({ madhab: v })}
        options={[
          { value: 'shafi', label: t('madhab.shafi') },
          { value: 'hanafi', label: t('madhab.hanafi') },
        ]}
      />
      <Text variant="caption" color="onSurfaceVariant">{t('settings.asrHint')}</Text>

      <SectionHeader title={t('settings.highLat')} />
      <Card padding={0}>
        {(['auto', 'middle', 'seventh', 'angle'] as HighLatId[]).map((h) => (
          <ListItem key={h} icon={prayer.highLatitude === h ? 'radiobox-marked' : 'radiobox-blank'} iconBg="transparent" title={t(`highLat.${h}`)} subtitle={t(`highLat.${h}Hint`)} onPress={() => update({ highLatitude: h })} />
        ))}
      </Card>

      <SectionHeader title={t('settings.adjustments')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="caption" color="onSurfaceVariant">{t('settings.adjustmentsHint')}</Text>
        {TIMINGS.map((n) => (
          <Row key={n} justify="space-between">
            <Text variant="subtitle">{t(`prayers.${n}`)}</Text>
            <Stepper
              label={t(`prayers.${n}`)}
              value={prayer.adjustments[n]}
              min={-30}
              max={30}
              format={(v) => (v > 0 ? `+${v}` : String(v))}
              onChange={(v) => update({ adjustments: { ...prayer.adjustments, [n]: v } })}
            />
          </Row>
        ))}
        <Row justify="space-between">
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t('prayer.imsak')}</Text>
            <Text variant="caption" color="onSurfaceVariant">{t('settings.imsakHint')}</Text>
          </View>
          <Stepper label={t('prayer.imsak')} value={prayer.imsakMinutes} min={0} max={30} step={5} format={(v) => `${v}′`} onChange={(v) => update({ imsakMinutes: v })} />
        </Row>
      </Card>
      <Button label={t('settings.resetPrayer')} variant="outlined" icon="restore" onPress={() => set({ prayer: { ...DEFAULT_PRAYER_SETTINGS, method: rec.method, madhab: rec.madhab } })} />
    </Screen>
  );
}
