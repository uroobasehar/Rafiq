import * as Application from 'expo-application';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Card, ListItem, Row, SectionHeader, Segmented, Sheet, Stepper, SwitchRow, Text } from '@/components/ui';
import { resetUserData } from '@/data/db/database';
import { ensureDefaultGoals } from '@/data/repositories/plannerRepository';
import { LANGUAGES, useT } from '@/i18n';
import { ADS_BUILD_ENABLED, showPrivacyOptions } from '@/services/ads';
import { useSettings, type Language, type ThemePref } from '@/stores/settingsStore';
import { SCHEME_IDS, schemeSwatch } from '@/theme/schemes';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { bumpData } from '@/viewmodels/common';

export default function SettingsScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const s = useSettings();
  const [langSheet, setLangSheet] = useState(false);
  const current = LANGUAGES.find((l) => l.id === s.language);

  return (
    <Screen back title={t('settings.title')}>
      <SectionHeader title={t('settings.appearance')} />
      <Card padding={0}>
        <ListItem icon="translate" title={t('settings.language')} value={current?.native} chevron onPress={() => setLangSheet(true)} />
        <Row style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm }}>
          <Segmented<ThemePref>
            value={s.theme}
            onChange={(v) => s.set({ theme: v })}
            options={[
              { value: 'system', label: t('settings.themeSystem'), icon: 'theme-light-dark' },
              { value: 'light', label: t('settings.themeLight'), icon: 'white-balance-sunny' },
              { value: 'dark', label: t('settings.themeDark'), icon: 'weather-night' },
            ]}
          />
        </Row>
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md, gap: spacing.sm }}>
          <Text variant="label" color="onSurfaceVariant">
            {t('settings.colorScheme')}
          </Text>
          <Row gap={spacing.sm} wrap>
            {SCHEME_IDS.map((id) => {
              const [a, b] = schemeSwatch(id);
              const on = s.colorScheme === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={t(`themes.${id}` as 'themes.emerald')}
                  onPress={() => s.set({ colorScheme: id })}
                  style={{ alignItems: 'center', gap: 4, width: 74 }}
                >
                  <View
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 26,
                      overflow: 'hidden',
                      flexDirection: 'row',
                      borderWidth: on ? 3 : 1,
                      borderColor: on ? colors.onSurface : colors.outlineVariant,
                    }}
                  >
                    <View style={{ flex: 1, backgroundColor: a }} />
                    <View style={{ flex: 1, backgroundColor: b }} />
                  </View>
                  <Text variant="caption" align="center" numberOfLines={1} color={on ? 'onSurface' : 'onSurfaceVariant'}>
                    {t(`themes.${id}` as 'themes.emerald')}
                  </Text>
                </Pressable>
              );
            })}
          </Row>
        </View>
        <ListItem
          icon="format-size"
          title={t('settings.textSize')}
          subtitle={t('settings.textSizeHint')}
          trailing={<Stepper label={t('settings.textSize')} value={Math.round(s.uiScale * 100)} min={85} max={135} step={5} format={(v) => `${v}%`} onChange={(v) => s.set({ uiScale: v / 100 })} />}
        />
        <SwitchRow icon="clock-time-four-outline" title={t('settings.time24')} value={s.time24h} onValueChange={(v) => s.set({ time24h: v })} />
      </Card>

      <SectionHeader title={t('settings.prayerSection')} />
      <Card padding={0}>
        <ListItem icon="map-marker-outline" title={t('settings.location')} value={s.location?.city ?? t('settings.notSet')} chevron onPress={() => router.push('/settings/location')} />
        <ListItem icon="calculator-variant-outline" title={t('settings.prayerCalc')} subtitle={`${t(`methods.${s.prayer.method}`)} · ${t(`madhab.${s.prayer.madhab}`)}`} chevron onPress={() => router.push('/settings/prayer')} />
        <ListItem icon="bell-ring-outline" title={t('settings.notifications')} subtitle={t('settings.notificationsHint')} chevron onPress={() => router.push('/settings/notifications')} />
        <ListItem
          icon="calendar-sync-outline"
          title={t('settings.hijriAdjust')}
          subtitle={t('settings.hijriAdjustHint')}
          trailing={<Stepper label={t('settings.hijriAdjust')} value={s.hijriAdjustment} min={-2} max={2} format={(v) => (v > 0 ? `+${v}` : String(v))} onChange={(v) => s.set({ hijriAdjustment: v })} />}
        />
      </Card>

      <SectionHeader title={t('settings.quranSection')} />
      <Card padding={0}>
        <ListItem icon="book-cog-outline" title={t('settings.quran')} subtitle={t('settings.quranHint')} chevron onPress={() => router.push('/settings/quran')} />
        <ListItem icon="book-open-page-variant-outline" title={t('settings.openQuranIn')} />
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
          <Segmented
            value={s.mushafMode}
            onChange={(v) => s.set({ mushafMode: v })}
            options={[
              { value: 'page', label: t('quran.mushafView'), icon: 'book-open-page-variant-outline' },
              { value: 'list', label: t('quran.listView'), icon: 'format-list-text' },
            ]}
          />
        </View>
        {/* The language every ayah, hadith and dua card starts with; each card's own switch then changes only that card. */}
        <ListItem icon="translate-variant" title={t('settings.cardTranslation')} subtitle={t('settings.cardTranslationHint')} />
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.md }}>
          <Segmented
            value={s.homeTranslation}
            onChange={(v) => s.set({ homeTranslation: v, duaTranslation: v })}
            options={[
              { value: 'auto', label: t('settings.cardTranslationAuto') },
              { value: 'en', label: 'English' },
              { value: 'ur', label: 'اردو' },
            ]}
          />
        </View>
      </Card>

      {ADS_BUILD_ENABLED ? (
        <>
          <SectionHeader title={t('settings.support')} />
          <Card padding={0}>
            <SwitchRow icon="heart-outline" title={t('settings.showAds')} subtitle={t('settings.showAdsHint')} value={s.showAds} onValueChange={(v) => s.set({ showAds: v })} />
            <ListItem icon="shield-account-outline" title={t('settings.adPrivacy')} chevron onPress={() => void showPrivacyOptions()} />
          </Card>
        </>
      ) : null}

      <SectionHeader title={t('settings.data')} />
      <Card padding={0}>
        <ListItem icon="account-circle-outline" title={t('account.title')} subtitle={t('account.subtitle')} chevron onPress={() => router.push('/account')} />
        <ListItem icon="shield-lock-outline" title={t('about.privacyTitle')} chevron onPress={() => router.push('/privacy')} />
        <ListItem icon="information-outline" title={t('about.title')} subtitle={t('about.privacyShort')} chevron onPress={() => router.push('/about')} />
        <ListItem
          icon="delete-sweep-outline"
          iconColor="error"
          title={t('settings.reset')}
          subtitle={t('settings.resetHint')}
          onPress={() =>
            Alert.alert(t('settings.reset'), t('settings.resetConfirm'), [
              { text: t('common.cancel'), style: 'cancel' },
              {
                text: t('settings.resetAction'),
                style: 'destructive',
                onPress: async () => {
                  await resetUserData();
                  await ensureDefaultGoals();
                  bumpData();
                  toast(t('settings.resetDone'));
                },
              },
            ])
          }
        />
      </Card>
      <Text variant="caption" color="onSurfaceVariant" align="center" style={{ marginTop: spacing.md }}>
        {`Rafeeq ${Application.nativeApplicationVersion ?? '1.0.0'} (${Application.nativeBuildVersion ?? '1'})`}
      </Text>

      <Sheet visible={langSheet} onClose={() => setLangSheet(false)} title={t('settings.language')}>
        {LANGUAGES.map((l) => (
          <ListItem
            key={l.id}
            title={l.native}
            subtitle={l.label}
            icon={s.language === l.id ? 'radiobox-marked' : 'radiobox-blank'}
            onPress={() => {
              s.set({ language: l.id as Language });
              setLangSheet(false);
            }}
          />
        ))}
      </Sheet>
    </Screen>
  );
}
