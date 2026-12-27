import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import React, { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, IslamicPattern, ListItem, Row, Segmented, Text } from '@/components/ui';
import { METHODS, type MadhabId, type MethodId } from '@/core/prayer';
import { LANGUAGES, useT } from '@/i18n';
import { cityToLocation, detectLocation, LocationError, searchCities, type City } from '@/services/location';
import { requestExactAlarms, requestNotificationPermission } from '@/services/notifications';
import { useSettings, type Language } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { useApplyLocation } from '@/viewmodels/useApplyLocation';

const STEPS = 5;

export default function Onboarding() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const s = useSettings();
  const apply = useApplyLocation();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const results = useMemo(() => (q.trim().length >= 2 ? searchCities(q, 8) : []), [q]);

  const finish = () => {
    s.set({ onboarded: true });
    router.replace('/');
  };

  const gps = async () => {
    setBusy(true);
    setError(null);
    try {
      apply(await detectLocation(), true);
      setStep(3);
    } catch (e) {
      setError(t(`location.error.${e instanceof LocationError ? e.code : 'unavailable'}`));
    } finally {
      setBusy(false);
    }
  };

  const pick = (c: City) => {
    apply(cityToLocation(c), true);
    setQ('');
    setStep(3);
  };

  const enableNotifications = async () => {
    setBusy(true);
    const ok = await requestNotificationPermission();
    if (ok && Platform.OS === 'android') await requestExactAlarms();
    s.set({ notifications: { ...s.notifications, enabled: ok } });
    setBusy(false);
    finish();
  };

  const field = { height: 52, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.14)', color: '#FFFFFF', paddingHorizontal: spacing.lg, fontSize: 16, fontFamily: fonts.latin.medium } as const;

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient colors={[colors.heroStart, colors.heroMid, colors.heroEnd]} style={{ position: 'absolute', width, height }} />
      <IslamicPattern width={width} height={height} opacity={0.06} cell={64} />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + spacing.xl, paddingBottom: insets.bottom + spacing.xl, paddingHorizontal: spacing.xl, gap: spacing.lg }} keyboardShouldPersistTaps="handled">
        <Row gap={6} justify="center">
          {Array.from({ length: STEPS }).map((_, i) => (
            <View key={i} style={{ width: i === step ? 28 : 8, height: 8, borderRadius: 4, backgroundColor: i <= step ? colors.goldSoft : 'rgba(255,255,255,0.25)' }} />
          ))}
        </Row>

        {step === 0 ? (
          <Animated.View entering={FadeInDown.duration(500)} style={{ flex: 1, justifyContent: 'center', gap: spacing.lg }}>
            <Image source={require('../../assets/images/logo-mark.png')} style={{ width: 132, height: 132, alignSelf: 'center' }} contentFit="contain" accessibilityLabel="Rafeeq — رفیق" />
            <Text variant="headline" color="onHero" align="center">
              {t('onboarding.welcome')}
            </Text>
            <Text variant="body" color="onHeroMuted" align="center">
              {t('onboarding.welcomeText')}
            </Text>
            <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
              {LANGUAGES.map((l) => (
                <Pressable
                  key={l.id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: s.language === l.id }}
                  onPress={() => s.set({ language: l.id as Language })}
                  style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, height: 58, borderRadius: radius.lg, backgroundColor: s.language === l.id ? colors.goldSoft : 'rgba(255,255,255,0.12)' }}
                >
                  <Text variant="subtitle" script={l.id === 'en' ? 'latin' : l.id === 'ar' ? 'arabic' : 'urdu'} color={s.language === l.id ? '#2C1D00' : '#FFFFFF'}>
                    {l.native}
                  </Text>
                  {s.language === l.id ? <Icon name="check-circle" color="#2C1D00" /> : null}
                </Pressable>
              ))}
            </View>
            <Button label={t('common.continue')} variant="gold" size="lg" icon="arrow-right" onPress={() => setStep(1)} style={{ marginTop: spacing.lg }} />
          </Animated.View>
        ) : null}

        {step === 1 ? (
          <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1, justifyContent: 'center', gap: spacing.lg }}>
            <Icon name="account-heart-outline" size={54} color={colors.goldSoft} style={{ alignSelf: 'center' }} />
            <Text variant="headline" color="onHero" align="center">
              {t('onboarding.aboutTitle')}
            </Text>
            <Text variant="body" color="onHeroMuted" align="center">
              {t('onboarding.aboutText')}
            </Text>
            <TextInput
              value={s.profile.name}
              onChangeText={(name) => s.update('profile', (p) => ({ ...p, name }))}
              placeholder={t('account.namePlaceholder')}
              placeholderTextColor="rgba(255,255,255,0.6)"
              style={[field, { textAlign: lang === 'en' ? 'left' : 'right', fontFamily: lang === 'en' ? fonts.latin.medium : fonts.arabic.medium }]}
              accessibilityLabel={t('account.name')}
            />
            <Row gap={spacing.sm}>
              {(['male', 'female'] as const).map((g) => {
                const on = s.profile.gender === g;
                return (
                  <Pressable
                    key={g}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => s.update('profile', (p) => ({ ...p, gender: g, asked: true }))}
                    style={{ flex: 1, alignItems: 'center', gap: 6, paddingVertical: spacing.lg, borderRadius: radius.lg, backgroundColor: on ? colors.goldSoft : 'rgba(255,255,255,0.12)' }}
                  >
                    <Icon name={g === 'male' ? 'account-tie-outline' : 'account-tie-woman'} size={30} color={on ? '#2C1D00' : '#FFFFFF'} />
                    <Text variant="subtitle" color={on ? '#2C1D00' : '#FFFFFF'}>
                      {g === 'male' ? t('account.brother') : t('account.sister')}
                    </Text>
                  </Pressable>
                );
              })}
            </Row>
            <Text variant="caption" color="onHeroMuted" align="center">
              {t('onboarding.aboutPrivacy')}
            </Text>
            <Button
              label={t('common.continue')}
              variant="gold"
              size="lg"
              icon="arrow-right"
              onPress={() => {
                s.update('profile', (p) => ({ ...p, name: p.name.trim(), asked: true }));
                setStep(2);
              }}
            />
            <Button
              label={t('onboarding.skip')}
              variant="onHero"
              onPress={() => {
                s.update('profile', (p) => ({ ...p, asked: true }));
                setStep(2);
              }}
              style={{ alignSelf: 'center' }}
            />
          </Animated.View>
        ) : null}

        {step === 2 ? (
          <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1, gap: spacing.lg }}>
            <Icon name="map-marker-radius" size={54} color={colors.goldSoft} style={{ alignSelf: 'center' }} />
            <Text variant="headline" color="onHero" align="center">
              {t('onboarding.locationTitle')}
            </Text>
            <Text variant="body" color="onHeroMuted" align="center">
              {t('onboarding.locationText')}
            </Text>
            <Button label={t('location.useGps')} variant="gold" size="lg" icon="crosshairs-gps" loading={busy} onPress={() => void gps()} />
            {error ? (
              <Text variant="bodySmall" color={colors.goldSoft} align="center">
                {error}
              </Text>
            ) : null}
            <Text variant="label" color="onHeroMuted" align="center">
              {t('onboarding.orSearch')}
            </Text>
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder={t('location.searchPlaceholder')}
              placeholderTextColor="rgba(255,255,255,0.6)"
              style={[field, { textAlign: lang === 'en' ? 'left' : 'right' }]}
              accessibilityLabel={t('location.searchPlaceholder')}
              autoCorrect={false}
            />
            <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: results.length ? colors.surface : 'transparent' }}>
              {results.map((c) => (
                <ListItem key={`${c.name}-${c.iso2}-${c.latitude}`} icon="city-variant-outline" title={c.name} subtitle={`${c.province ? c.province + ', ' : ''}${c.country}`} onPress={() => pick(c)} />
              ))}
            </View>
          </Animated.View>
        ) : null}

        {step === 3 ? (
          <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1, gap: spacing.lg }}>
            <Icon name="calculator-variant-outline" size={50} color={colors.goldSoft} style={{ alignSelf: 'center' }} />
            <Text variant="headline" color="onHero" align="center">
              {t('onboarding.methodTitle')}
            </Text>
            <Text variant="body" color="onHeroMuted" align="center">
              {t('onboarding.methodText', { city: s.location?.city ?? '' })}
            </Text>
            <View style={{ borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface, maxHeight: 330 }}>
              <ScrollView nestedScrollEnabled>
                {METHODS.filter((m) => m.id !== 'custom').map((m) => (
                  <ListItem key={m.id} icon={s.prayer.method === m.id ? 'radiobox-marked' : 'radiobox-blank'} iconBg="transparent" title={t(`methods.${m.id}`)} subtitle={m.detail} onPress={() => s.set({ prayer: { ...s.prayer, method: m.id as MethodId } })} />
                ))}
              </ScrollView>
            </View>
            <Text variant="label" color="onHeroMuted">
              {t('settings.asrMethod')}
            </Text>
            <Segmented<MadhabId>
              value={s.prayer.madhab}
              onChange={(v) => s.set({ prayer: { ...s.prayer, madhab: v } })}
              options={[
                { value: 'shafi', label: t('madhab.shafi') },
                { value: 'hanafi', label: t('madhab.hanafi') },
              ]}
            />
            <Button label={t('common.continue')} variant="gold" size="lg" icon="arrow-right" onPress={() => setStep(4)} />
          </Animated.View>
        ) : null}

        {step === 4 ? (
          <Animated.View entering={FadeIn.duration(400)} style={{ flex: 1, justifyContent: 'center', gap: spacing.lg }}>
            <Icon name="bell-ring-outline" size={56} color={colors.goldSoft} style={{ alignSelf: 'center' }} />
            <Text variant="headline" color="onHero" align="center">
              {t('onboarding.notifTitle')}
            </Text>
            <Text variant="body" color="onHeroMuted" align="center">
              {t('onboarding.notifText')}
            </Text>
            <Button label={t('onboarding.enableAzan')} variant="gold" size="lg" icon="bell-check" loading={busy} onPress={() => void enableNotifications()} />
            <Button label={t('onboarding.later')} variant="onHero" onPress={finish} style={{ alignSelf: 'center' }} />
            <Text variant="caption" color="onHeroMuted" align="center">
              {t('onboarding.privacy')}
            </Text>
          </Animated.View>
        ) : null}

        {step > 0 ? <Button label={t('common.back')} variant="onHero" icon="arrow-left" onPress={() => setStep(step - 1)} style={{ alignSelf: 'center' }} /> : null}
      </ScrollView>
    </View>
  );
}
