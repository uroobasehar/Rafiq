import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Icon, ListItem, Row, SectionHeader, Text } from '@/components/ui';
import { useT } from '@/i18n';
import { cityToLocation, detectLocation, LocationError, searchCities, type City } from '@/services/location';
import { useSettings } from '@/stores/settingsStore';
import { useApplyLocation } from '@/viewmodels/useApplyLocation';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export default function LocationSettings() {
  const { t, lang } = useT();
  const { colors, font } = useTheme();
  const location = useSettings((s) => s.location);
  const apply = useApplyLocation();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const results = useMemo(() => (q.trim().length >= 2 ? searchCities(q, 30) : []), [q]);

  const locateWithGps = async () => {
    setBusy(true);
    try {
      const loc = await detectLocation();
      apply(loc);
      toast(t('location.updated', { city: loc.city }), 'map-marker-check');
    } catch (e) {
      const code = e instanceof LocationError ? e.code : 'unavailable';
      toast(t(`location.error.${code}`), 'map-marker-alert');
    } finally {
      setBusy(false);
    }
  };

  const pick = (c: City) => {
    apply(cityToLocation(c));
    setQ('');
    toast(t('location.updated', { city: c.name }), 'map-marker-check');
  };

  return (
    <Screen back title={t('settings.location')}>
      <Card variant="tonal">
        <Row gap={12}>
          <Icon name={location?.mode === 'gps' ? 'crosshairs-gps' : 'map-marker'} color="onPrimaryContainer" size={28} />
          <View style={{ flex: 1 }}>
            <Text variant="title" color="onPrimaryContainer">{location?.city ?? t('settings.notSet')}</Text>
            {location ? (
              <Text variant="caption" color="onPrimaryContainer">
                {`${location.country} · ${location.latitude.toFixed(3)}, ${location.longitude.toFixed(3)} · ${location.timeZone}`}
              </Text>
            ) : null}
          </View>
        </Row>
      </Card>
      <Button label={t('location.useGps')} icon="crosshairs-gps" loading={busy} onPress={() => void locateWithGps()} />
      <Text variant="caption" color="onSurfaceVariant" align="center">{t('location.privacy')}</Text>

      <SectionHeader title={t('location.chooseCity')} />
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceContainer, borderRadius: radius.pill, paddingHorizontal: spacing.lg, height: 48, gap: 8 }}>
        <Icon name="magnify" />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={t('location.searchPlaceholder')}
          placeholderTextColor={colors.onSurfaceVariant}
          accessibilityLabel={t('location.searchPlaceholder')}
          autoCorrect={false}
          style={{ flex: 1, color: colors.onSurface, fontFamily: font('regular'), fontSize: 15, textAlign: lang === 'en' ? 'left' : 'right' }}
        />
      </View>
      {results.length ? (
        <Card padding={0}>
          {results.map((c) => (
            <ListItem key={`${c.name}-${c.iso2}-${c.latitude}`} icon="city-variant-outline" title={c.name} subtitle={`${c.province ? c.province + ', ' : ''}${c.country}`} onPress={() => pick(c)} />
          ))}
        </Card>
      ) : q.trim().length >= 2 ? (
        <Text variant="body" color="onSurfaceVariant" align="center">{t('location.noResults')}</Text>
      ) : null}
    </Screen>
  );
}
