/**
 * The lock-screen Ayah card's settings — translation, how often the verse changes and the card's height — with a
 * preview of the card as the widget draws it (same verse, sizes and fonts). Used on the Widgets page and in the
 * setup screen Android opens when the widget is added.
 */
import React, { useCallback, useState } from 'react';
import { Text as RNText, View } from 'react-native';
import { localHourNumber } from '@/core/dailyContent';
import { CARD, INK_PAD, LOCK_HEIGHTS, lockCardHeight, lockTurn, pickLockAyah, resolveLockLang, type LockAyah, type LockLang } from '@/core/lockCard';
import { useT } from '@/i18n';
import { buildLockPool } from '@/services/snapshot';
import { useSettings } from '@/stores/settingsStore';
import { fonts, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';
import { readWidgetSnapshot } from '@/widgets/widgetData';
import { Chip, Row, Segmented, Text } from './ui';

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);
/** Height of the preview when the card fills the widget (a four-wide, two-high widget on a phone). */
const FILL_PREVIEW_H = 190;

export function LockCardPreview({ pool, lang, every, width, height }: { pool: LockAyah[]; lang: LockLang; every: 'hour' | 'day'; width: number; height: number }) {
  const { lang: appLang } = useT();
  const tz = useSettings((s) => s.location?.timeZone);
  const pick = pickLockAyah(pool, lang, width, height, lockTurn(localHourNumber(new Date(), tz), every));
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
      style={{ width, height, alignSelf: 'center', borderRadius: 22, padding: CARD.pad, backgroundColor: '#140C26', justifyContent: 'center', alignItems: 'center' }}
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

/** The card's options and its preview; changes are saved as they are made. */
export function LockCardOptions({ onChange }: { onChange?: () => void }) {
  const { t, lang: appLang } = useT();
  const own = useSettings((s) => s.lockCardLang);
  const cards = useSettings((s) => s.homeTranslation);
  const every = useSettings((s) => s.lockCardEvery) ?? 'hour';
  const chosenH = useSettings((s) => s.lockCardHeight) ?? 0;
  const set = useSettings((s) => s.set);
  const lang = resolveLockLang(own, cards, appLang);
  const pool = useAsync(async () => readWidgetSnapshot()?.lock ?? (await buildLockPool()) ?? [], []);
  const [w, setW] = useState(0);
  const onLayout = useCallback((e: { nativeEvent: { layout: { width: number } } }) => setW(Math.round(e.nativeEvent.layout.width)), []);
  const previewH = lockCardHeight(chosenH, chosenH > 0 ? chosenH : FILL_PREVIEW_H);
  const update = (patch: Parameters<typeof set>[0]) => {
    set(patch);
    onChange?.();
  };
  const heightLabel = (h: number) =>
    h === 0 ? t('widgetsPage.heightFill') : t(`widgetsPage.height${LOCK_HEIGHTS.indexOf(h as (typeof LOCK_HEIGHTS)[number])}` as 'widgetsPage.height1');
  return (
    <View style={{ gap: spacing.md }}>
      {/* The card spans the full width, as on the lock screen. */}
      <View onLayout={onLayout}>
        {w > 0 && pool.data?.length ? <LockCardPreview pool={pool.data} lang={lang} every={every} width={w} height={previewH} /> : <View style={{ height: previewH }} />}
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="label" color="onSurfaceVariant">
          {t('widgetsPage.lockCardLang')}
        </Text>
        <Segmented<LockLang>
          value={lang}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ur', label: 'اردو' },
          ]}
          onChange={(v) => update({ lockCardLang: v })}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="label" color="onSurfaceVariant">
          {t('widgetsPage.lockEvery')}
        </Text>
        <Segmented<'hour' | 'day'>
          value={every}
          options={[
            { value: 'hour', label: t('widgetsPage.everyHour') },
            { value: 'day', label: t('widgetsPage.everyDay') },
          ]}
          onChange={(v) => update({ lockCardEvery: v })}
        />
      </View>
      <View style={{ gap: 6 }}>
        <Text variant="label" color="onSurfaceVariant">
          {t('widgetsPage.lockHeight')}
        </Text>
        <Row gap={spacing.sm} wrap>
          {LOCK_HEIGHTS.map((h) => (
            <Chip key={h} label={heightLabel(h)} selected={chosenH === h} onPress={() => update({ lockCardHeight: h })} />
          ))}
        </Row>
        <Text variant="caption" color="onSurfaceVariant">
          {t('widgetsPage.lockHeightHint')}
        </Text>
      </View>
    </View>
  );
}
