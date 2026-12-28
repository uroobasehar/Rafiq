import { Image } from 'expo-image';
import React, { useCallback, useState } from 'react';
import { Linking, Platform, Text as RNText, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Icon, Row, SectionHeader, Segmented, SwitchRow, Text, type IconName } from '@/components/ui';
import { localHourNumber } from '@/core/dailyContent';
import { CARD, INK_PAD, pickLockAyah, resolveLockLang, type LockAyah, type LockLang } from '@/core/lockCard';
import { useT } from '@/i18n';
import { buildLockPool } from '@/services/snapshot';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { readWidgetSnapshot } from '@/widgets/widgetData';

const WIDGETS: { key: 'lock' | 'prayer' | 'next' | 'ayah' | 'hourly' | 'goals'; icon: IconName; image: number }[] = [
  { key: 'lock', icon: 'cellphone-lock', image: require('../../assets/images/widget-lock-ayah.png') },
  { key: 'prayer', icon: 'mosque', image: require('../../assets/images/widget-prayer.png') },
  { key: 'next', icon: 'timer-sand', image: require('../../assets/images/widget-next.png') },
  { key: 'ayah', icon: 'book-open-variant', image: require('../../assets/images/widget-ayah.png') },
  { key: 'hourly', icon: 'clock-outline', image: require('../../assets/images/widget-ayah.png') },
  { key: 'goals', icon: 'check-circle-outline', image: require('../../assets/images/widget-goals.png') },
];

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
/** Size of the preview, as a four-wide widget on a phone's lock screen (dp). */
const PREVIEW_H = 170;

/**
 * The lock-screen Ayah card as the widget draws it (same verse, sizes and fonts), for the Widgets page. On Android
 * the widget itself is drawn as an image; this is its likeness in the app.
 */
function LockCardPreview({ pool, lang, width }: { pool: LockAyah[]; lang: LockLang; width: number }) {
  const { lang: appLang } = useT();
  const tz = useSettings((s) => s.location?.timeZone);
  const pick = pickLockAyah(pool, lang, width, PREVIEW_H, localHourNumber(new Date(), tz));
  if (!pick) return null;
  const { item, layout } = pick;
  const ur = lang === 'ur';
  const tr = ur ? item.ur : item.en;
  const ref = appLang === 'en' ? `${item.n} · ${item.s}:${item.a}` : `${item.na} · ${arNum(item.s)}:${arNum(item.a)}`;
  const small = { fontSize: 11, lineHeight: 15, fontFamily: appLang === 'en' ? fonts.latin.semibold : fonts.arabic.semibold };
  // As on the widget: the reference first in the app's reading direction.
  const refText = (
    <RNText allowFontScaling={false} numberOfLines={1} style={{ ...small, color: '#F3D27A' }}>
      {ref}
    </RNText>
  );
  const brand = (
    <RNText allowFontScaling={false} numberOfLines={1} style={{ ...small, color: '#CBBDE0' }}>
      {appLang === 'en' ? 'Rafeeq' : 'رفيق'}
    </RNText>
  );
  return (
    <View
      accessible
      accessibilityLabel={`${ref}. ${tr}`}
      style={{ width, height: PREVIEW_H, alignSelf: 'center', borderRadius: 22, padding: CARD.pad, backgroundColor: '#140C26', justifyContent: 'center', alignItems: 'center' }}
    >
      <View style={{ flexDirection: 'row', direction: 'ltr', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'stretch', height: CARD.header }}>
        {appLang === 'en' ? refText : brand}
        {appLang === 'en' ? brand : refText}
      </View>
      <RNText
        allowFontScaling={false}
        style={{
          alignSelf: 'stretch',
          marginTop: CARD.gap,
          fontFamily: fonts.quran.hafs,
          fontSize: layout.arSize,
          lineHeight: Math.round(layout.arSize * 1.76),
          paddingTop: Math.ceil(layout.arSize * INK_PAD.ar.top),
          paddingBottom: Math.ceil(layout.arSize * INK_PAD.ar.bottom),
          color: '#FFFFFF',
          textAlign: 'center',
          writingDirection: 'rtl',
        }}
      >
        {item.ar}
      </RNText>
      {tr ? (
        <RNText
          allowFontScaling={false}
          style={{
            alignSelf: 'stretch',
            marginTop: CARD.gap,
            fontFamily: ur ? fonts.urdu.regular : fonts.latin.regular,
            fontSize: layout.trSize,
            lineHeight: Math.round(layout.trSize * (ur ? 2.5 : 1.4)),
            ...(ur ? { paddingTop: Math.ceil(layout.trSize * INK_PAD.ur.top), paddingBottom: Math.ceil(layout.trSize * INK_PAD.ur.bottom) } : null),
            color: '#EFE7FB',
            textAlign: 'center',
            writingDirection: ur ? 'rtl' : 'ltr',
          }}
        >
          {tr}
        </RNText>
      ) : null}
    </View>
  );
}

/** The lock-screen Ayah card: preview, its translation, and how to put it on the lock screen. */
function LockCardSection() {
  const { t, lang: appLang } = useT();
  const { colors } = useTheme();
  const own = useSettings((s) => s.lockCardLang);
  const cards = useSettings((s) => s.homeTranslation);
  const setLang = useSettings((s) => s.set);
  const lang = resolveLockLang(own, cards, appLang);
  const pool = useAsync(async () => readWidgetSnapshot()?.lock ?? (await buildLockPool()) ?? [], []);
  const [w, setW] = useState(0);
  const onLayout = useCallback((e: { nativeEvent: { layout: { width: number } } }) => setW(Math.round(e.nativeEvent.layout.width)), []);
  const steps = [t('widgetsPage.lockSamsung1'), t('widgetsPage.lockSamsung2'), t('widgetsPage.lockSamsung3'), t('widgetsPage.lockSamsung4')];
  const openGoodLock = async () => {
    for (const url of ['samsungapps://ProductDetail/com.samsung.android.goodlock', 'market://details?id=com.samsung.android.goodlock']) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // try the next store
      }
    }
    void Linking.openURL('https://play.google.com/store/apps/details?id=com.samsung.android.goodlock').catch(() => undefined);
  };
  const addHome = async () => {
    let ok = false;
    try {
      const { requestPinWidget } = await import('react-native-android-widget');
      ok = await requestPinWidget({ widgetName: 'LockAyah' });
    } catch {
      ok = false;
    }
    if (!ok) toast(t('widgetsPage.addHomeFail'), 'widgets-outline');
  };
  return (
    <>
      <SectionHeader title={t('widgetsPage.lockCard')} icon="cellphone-lock" />
      <Card style={{ gap: spacing.md }}>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('widgetsPage.lockCardHint')}
        </Text>
        <View onLayout={onLayout}>{w > 0 && pool.data?.length ? <LockCardPreview pool={pool.data} lang={lang} width={Math.min(w, 380)} /> : <View style={{ height: PREVIEW_H }} />}</View>
        <Text variant="label" color="onSurfaceVariant">
          {t('widgetsPage.lockCardLang')}
        </Text>
        <Segmented<LockLang>
          value={lang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ur', label: 'اردو' },
          ]}
          onChange={(v) => setLang({ lockCardLang: v })}
        />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="subtitle">{t('widgetsPage.lockSamsungTitle')}</Text>
        {steps.map((st, i) => (
          <Row key={i} gap={10} align="flex-start">
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" weight="bold" script="latin" color={colors.onPrimary}>
                {i + 1}
              </Text>
            </View>
            <Text variant="bodySmall" style={{ flex: 1 }}>
              {st}
            </Text>
          </Row>
        ))}
        {Platform.OS === 'android' ? (
          <Row gap={spacing.sm} wrap style={{ marginTop: spacing.xs }}>
            <Button label={t('widgetsPage.getGoodLock')} icon="download" size="sm" variant="tonal" onPress={() => void openGoodLock()} />
            <Button label={t('widgetsPage.addHome')} icon="plus" size="sm" variant="outlined" onPress={() => void addHome()} />
          </Row>
        ) : null}
        <Text variant="subtitle" style={{ marginTop: spacing.sm }}>
          {t('widgetsPage.lockOtherTitle')}
        </Text>
        <Text variant="bodySmall" color="onSurfaceVariant">
          {t('widgetsPage.lockOther')}
        </Text>
      </Card>
    </>
  );
}

/** How to add Rafeeq's home-screen widgets, what each shows, and the lock-screen cards that work on every phone. */
export default function WidgetsScreen() {
  const { t } = useT();
  const { colors } = useTheme();
  const n = useSettings((s) => s.notifications);
  const update = useSettings((s) => s.update);
  const set = (patch: Partial<typeof n>) => update('notifications', (v) => ({ ...v, ...patch }));
  return (
    <Screen back title={t('widgetsPage.title')} subtitle={t('widgetsPage.subtitle')}>
      {Platform.OS !== 'ios' ? <LockCardSection /> : null}
      <Card variant="tonal" style={{ gap: spacing.sm }}>
        <Text variant="subtitle" color="onPrimaryContainer">
          {t('widgetsPage.howTitle')}
        </Text>
        {[t('widgetsPage.step1'), t('widgetsPage.step2'), t('widgetsPage.step3')].map((s, i) => (
          <Row key={i} gap={10} align="flex-start">
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
              <Text variant="caption" weight="bold" script="latin" color={colors.onPrimary}>
                {i + 1}
              </Text>
            </View>
            <Text variant="bodySmall" color="onPrimaryContainer" style={{ flex: 1 }}>
              {s}
            </Text>
          </Row>
        ))}
        {Platform.OS !== 'android' ? (
          <Text variant="caption" color="onPrimaryContainer">
            {t('widgetsPage.androidOnly')}
          </Text>
        ) : null}
      </Card>

      <SectionHeader title={t('widgetsPage.list')} icon="widgets-outline" />
      {WIDGETS.map((w) => (
        <Card key={w.key} padding={spacing.md}>
          <Row gap={spacing.md}>
            <Image source={w.image} style={{ width: 96, height: w.key === 'next' ? 96 : 48, borderRadius: radius.md }} contentFit="cover" accessibilityIgnoresInvertColors />
            <View style={{ flex: 1, gap: 2 }}>
              <Row gap={6}>
                <Icon name={w.icon} size={16} color="primary" />
                <Text variant="subtitle" style={{ flex: 1 }}>
                  {t(`widgetsPage.${w.key}`)}
                </Text>
              </Row>
              <Text variant="caption" color="onSurfaceVariant">
                {t(`widgetsPage.${w.key}Hint`)}
              </Text>
            </View>
          </Row>
        </Card>
      ))}

      <SectionHeader title={t('widgetsPage.lockTitle')} icon="cellphone-lock" />
      <Card padding={0}>
        <SwitchRow icon="mosque" title={t('lockPrayers.setting')} subtitle={t('lockPrayers.settingHint')} value={n.lockPrayers} onValueChange={(v) => set({ lockPrayers: v })} />
        <SwitchRow icon="cellphone-lock" title={t('notifSettings.hourlyAyah')} subtitle={t('notifSettings.hourlyAyahHint')} value={n.hourlyAyah} onValueChange={(v) => set({ hourlyAyah: v })} />
        {Platform.OS === 'android' ? (
          <SwitchRow icon="wallpaper" title={t('notifSettings.lockWallpaper')} subtitle={t('notifSettings.lockWallpaperHint')} value={n.lockWallpaper} onValueChange={(v) => set({ lockWallpaper: v })} />
        ) : null}
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('notifSettings.lockWidgetHint')}
      </Text>
    </Screen>
  );
}
