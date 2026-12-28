import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { CARD, INK_PAD, lockCardHeight, lockTurn, pickLockAyah } from '@/core/lockCard';
import type { WidgetModel } from './widgetData';

type Hex = `#${string}`;

const PALETTE = {
  light: { bgFrom: '#6B45A6' as Hex, bgTo: '#24123F' as Hex, text: '#FFFFFF' as Hex, muted: '#E2D6F3' as Hex, gold: '#F3D27A' as Hex, chip: '#FFFFFF22' as Hex, chipActive: '#F3D27A' as Hex, chipActiveText: '#2C1D00' as Hex },
  dark: { bgFrom: '#4C2E82' as Hex, bgTo: '#1A0F33' as Hex, text: '#FFFFFF' as Hex, muted: '#CBBDE0' as Hex, gold: '#F0C46A' as Hex, chip: '#FFFFFF1A' as Hex, chipActive: '#F0C46A' as Hex, chipActiveText: '#2C1D00' as Hex },
};

/** Palette for a widget, using the hero gradient of the user's colour scheme when the app has shared it. */
function pal(m: WidgetModel) {
  const base = m.dark ? PALETTE.dark : PALETTE.light;
  const g = m.snapshot?.colors?.[m.dark ? 'dark' : 'light'];
  return g ? { ...base, bgFrom: g[0] as Hex, bgTo: g[1] as Hex } : base;
}

const fontFor = (lang: string, bold = false) => (lang === 'en' ? (bold ? 'PlusJakartaSansBold' : 'PlusJakartaSans') : 'NotoNaskhArabic');

function Shell({ m, children, uri = 'rafeeq://' }: { m: WidgetModel; children: React.ReactNode; uri?: string }) {
  const c = pal(m);
  return (
    <FlexWidget
      clickAction="OPEN_URI"
      clickActionData={{ uri }}
      style={{
        height: 'match_parent',
        width: 'match_parent',
        borderRadius: 24,
        padding: 14,
        flexDirection: 'column',
        backgroundGradient: { from: c.bgFrom, to: c.bgTo, orientation: 'TL_BR' },
      }}
    >
      {children}
    </FlexWidget>
  );
}

function NotReady({ m }: { m: WidgetModel }) {
  const c = pal(m);
  return (
    <Shell m={m}>
      <FlexWidget style={{ flex: 1, justifyContent: 'center', alignItems: 'center', width: 'match_parent' }}>
        <TextWidget text="رفيق" style={{ fontSize: 22, color: c.gold, fontFamily: 'NotoNaskhArabic' }} />
        <TextWidget text={m.labels.setup} style={{ fontSize: 13, color: c.text, fontFamily: fontFor(m.lang), textAlign: 'center' }} />
      </FlexWidget>
    </Shell>
  );
}

export function PrayerTimesWidget({ m }: { m: WidgetModel }) {
  if (!m.ready) return <NotReady m={m} />;
  const c = pal(m);
  const items = m.rtl ? [...m.prayers].reverse() : m.prayers;
  return (
    <Shell m={m} uri="rafeeq://prayer">
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={m.city} maxLines={1} style={{ fontSize: 14, color: c.text, fontFamily: fontFor(m.lang, true) }} />
          <TextWidget text={m.hijri} maxLines={1} style={{ fontSize: 12, color: c.gold, fontFamily: fontFor(m.lang) }} />
        </FlexWidget>
        {m.next ? (
          <FlexWidget style={{ flexDirection: 'column', alignItems: 'flex-end' }}>
            <TextWidget text={`${m.labels.next} · ${m.next.name}`} maxLines={1} style={{ fontSize: 12, color: c.muted, fontFamily: fontFor(m.lang) }} />
            <TextWidget text={`${m.labels.in} ${m.next.remaining}`} maxLines={1} style={{ fontSize: 14, color: c.text, fontFamily: fontFor(m.lang, true) }} />
          </FlexWidget>
        ) : null}
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 10, flexGap: 6 }}>
        {items.map((p) => (
          <FlexWidget
            key={p.key}
            style={{
              flex: 1,
              flexDirection: 'column',
              alignItems: 'center',
              paddingVertical: 8,
              borderRadius: 14,
              backgroundColor: p.next ? c.chipActive : c.chip,
            }}
          >
            <TextWidget text={p.name} maxLines={1} style={{ fontSize: 11, color: p.next ? c.chipActiveText : c.muted, fontFamily: fontFor(m.lang) }} />
            <TextWidget text={p.time} maxLines={1} style={{ fontSize: 13, color: p.next ? c.chipActiveText : c.text, fontFamily: 'PlusJakartaSansBold' }} />
          </FlexWidget>
        ))}
      </FlexWidget>
    </Shell>
  );
}

export function NextPrayerWidget({ m }: { m: WidgetModel }) {
  if (!m.ready || !m.next) return <NotReady m={m} />;
  const c = pal(m);
  return (
    <Shell m={m} uri="rafeeq://prayer">
      <FlexWidget style={{ flex: 1, flexDirection: 'column', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text={m.labels.next} style={{ fontSize: 12, color: c.muted, fontFamily: fontFor(m.lang) }} />
        <FlexWidget style={{ flexDirection: 'column' }}>
          <TextWidget text={m.next.name} maxLines={1} style={{ fontSize: 22, color: c.gold, fontFamily: fontFor(m.lang, true) }} />
          <TextWidget text={m.next.time} maxLines={1} style={{ fontSize: 26, color: c.text, fontFamily: 'PlusJakartaSansBold' }} />
        </FlexWidget>
        <TextWidget text={`${m.labels.in} ${m.next.remaining}`} maxLines={1} style={{ fontSize: 12, color: c.text, fontFamily: fontFor(m.lang) }} />
        <TextWidget text={m.city} maxLines={1} style={{ fontSize: 11, color: c.muted, fontFamily: fontFor(m.lang) }} />
      </FlexWidget>
    </Shell>
  );
}

export function DailyAyahWidget({ m }: { m: WidgetModel }) {
  const c = pal(m);
  const a = m.snapshot?.ayah;
  if (!a) return <NotReady m={m} />;
  return (
    <Shell m={m} uri={`rafeeq://quran/${a.surah}?ayah=${a.ayah}`}>
      <TextWidget text={`${a.surahName} · ${a.surah}:${a.ayah}`} maxLines={1} style={{ fontSize: 12, color: c.gold, fontFamily: fontFor(m.lang, true) }} />
      <TextWidget text={a.ar} maxLines={3} truncate="END" style={{ fontSize: 19, color: c.text, fontFamily: 'NotoNaskhArabic', textAlign: 'right', marginTop: 6 }} />
      {a.tr ? (
        <TextWidget text={a.tr} maxLines={3} truncate="END" style={{ fontSize: 12, color: c.muted, fontFamily: fontFor(m.lang), marginTop: 6, textAlign: m.rtl ? 'right' : 'left' }} />
      ) : null}
    </Shell>
  );
}

export function HourlyAyahWidget({ m }: { m: WidgetModel }) {
  const c = pal(m);
  const a = m.hourAyah ?? m.snapshot?.ayah;
  if (!a) return <NotReady m={m} />;
  return (
    <Shell m={m} uri={`rafeeq://quran/${a.surah}?ayah=${a.ayah}`}>
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text={m.labels.hourly} maxLines={1} style={{ fontSize: 11, color: c.muted, fontFamily: fontFor(m.lang) }} />
        <TextWidget text={`${a.surahName} ${a.surah}:${a.ayah}`} maxLines={1} style={{ fontSize: 12, color: c.gold, fontFamily: fontFor(m.lang, true) }} />
      </FlexWidget>
      <TextWidget text={a.ar} maxLines={3} truncate="END" style={{ fontSize: 19, color: c.text, fontFamily: 'NotoNaskhArabic', textAlign: 'right', marginTop: 6 }} />
      {a.tr ? (
        <TextWidget text={a.tr} maxLines={3} truncate="END" style={{ fontSize: 12, color: c.muted, fontFamily: fontFor(m.lang), marginTop: 6, textAlign: m.rtl ? 'right' : 'left' }} />
      ) : null}
    </Shell>
  );
}

const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const arNum = (n: number) => String(n).replace(/\d/g, (d) => AR_DIGITS[Number(d)]);

/**
 * The Ayah card for the lock screen (or home screen): a verse in the Mushaf's Hafs font with its translation in the
 * language chosen on the Widgets page (Urdu in Nastaliq), on a dark glass card that reads over any wallpaper. The
 * verse changes every hour and is always one that fits the card whole at the card's size.
 */
export function LockAyahWidget({ m, width = 340, height = 170 }: { m: WidgetModel; width?: number; height?: number }) {
  const pool = m.snapshot?.lock ?? [];
  // The card spans the widget's whole width; its height is the one chosen in its setup (never taller than the widget).
  const cardH = lockCardHeight(m.lockHeight, height);
  const pick = pickLockAyah(pool, m.lockLang, width, cardH, lockTurn(m.hour, m.lockEvery));
  const frame = { height: 'match_parent' as const, width: 'match_parent' as const, justifyContent: 'center' as const };
  const card = {
    height: cardH,
    width: 'match_parent' as const,
    borderRadius: 22,
    padding: CARD.pad,
    flexDirection: 'column' as const,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    backgroundColor: '#140C26D9' as Hex,
  };
  if (!pick) {
    return (
      <FlexWidget style={frame}>
        <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: 'rafeeq://widgets' }} style={card}>
          <TextWidget allowFontScaling={false} text="رفيق" style={{ fontSize: 20, color: '#F3D27A', fontFamily: 'NotoNaskhArabic' }} />
          <TextWidget allowFontScaling={false} text={m.labels.setupCard} style={{ fontSize: 12, color: '#FFFFFF', fontFamily: fontFor(m.lang), textAlign: 'center', marginTop: 4 }} />
        </FlexWidget>
      </FlexWidget>
    );
  }
  const { item, layout } = pick;
  const ur = m.lockLang === 'ur';
  const tr = ur ? item.ur : item.en;
  const ref = m.lang === 'en' ? `${item.n} · ${item.s}:${item.a}` : `${item.na} · ${arNum(item.s)}:${arNum(item.a)}`;
  const refText = <TextWidget allowFontScaling={false} text={ref} maxLines={1} style={{ fontSize: 11, color: '#F3D27A', fontFamily: fontFor(m.lang, true) }} />;
  const brand = <TextWidget allowFontScaling={false} text={m.lang === 'en' ? 'Rafeeq' : 'رفيق'} maxLines={1} style={{ fontSize: 11, color: '#CBBDE0', fontFamily: fontFor(m.lang) }} />;
  return (
    <FlexWidget style={frame}>
      <FlexWidget clickAction="OPEN_URI" clickActionData={{ uri: `rafeeq://quran/${item.s}?ayah=${item.a}` }} style={card}>
        <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: 'match_parent', height: CARD.header }}>
          {/* Read in the app's direction: the reference first (on the right in Arabic and Urdu). */}
          {m.lang === 'en' ? refText : brand}
          {m.lang === 'en' ? brand : refText}
        </FlexWidget>
        <TextWidget allowFontScaling={false}
          text={item.ar}
          maxLines={layout.arLines + 1}
          style={{
            width: 'match_parent',
            fontSize: layout.arSize,
            color: '#FFFFFF',
            fontFamily: 'UthmanicHafs',
            textAlign: 'center',
            marginTop: CARD.gap,
            paddingTop: Math.ceil(layout.arSize * INK_PAD.ar.top),
            paddingBottom: Math.ceil(layout.arSize * INK_PAD.ar.bottom),
          }}
        />
        {tr ? (
          <TextWidget allowFontScaling={false}
            text={tr}
            maxLines={layout.trLines + 1}
            style={{
              width: 'match_parent',
              fontSize: layout.trSize,
              color: '#EFE7FB',
              fontFamily: ur ? 'NotoNastaliqUrdu_400Regular' : 'PlusJakartaSans',
              textAlign: 'center',
              marginTop: CARD.gap,
              ...(ur ? { paddingTop: Math.ceil(layout.trSize * INK_PAD.ur.top), paddingBottom: Math.ceil(layout.trSize * INK_PAD.ur.bottom) } : { lineHeight: Math.round(layout.trSize * 1.4) }),
            }}
          />
        ) : null}
      </FlexWidget>
    </FlexWidget>
  );
}

export function DailyGoalsWidget({ m }: { m: WidgetModel }) {
  const c = pal(m);
  const goals = (m.snapshot?.goals ?? []).slice(0, 4);
  return (
    <Shell m={m} uri="rafeeq://progress">
      <FlexWidget style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent' }}>
        <TextWidget text={m.labels.goals} style={{ fontSize: 15, color: c.text, fontFamily: fontFor(m.lang, true) }} />
        <TextWidget text={`${m.labels.prayers} ${m.snapshot?.prayersDone ?? 0}/5`} style={{ fontSize: 12, color: c.gold, fontFamily: fontFor(m.lang) }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'column', width: 'match_parent', marginTop: 8, flexGap: 6 }}>
        {goals.length === 0 ? (
          <TextWidget text={m.labels.setup} style={{ fontSize: 12, color: c.muted, fontFamily: fontFor(m.lang) }} />
        ) : (
          goals.map((g, i) => (
            <FlexWidget key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', width: 'match_parent', backgroundColor: c.chip, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 }}>
              <TextWidget text={`${g.done ? '✓ ' : ''}${g.title}`} maxLines={1} style={{ fontSize: 12, color: g.done ? c.gold : c.text, fontFamily: fontFor(m.lang) }} />
              <TextWidget text={`${g.value}/${g.target}`} style={{ fontSize: 12, color: c.text, fontFamily: 'PlusJakartaSansBold' }} />
            </FlexWidget>
          ))
        )}
      </FlexWidget>
    </Shell>
  );
}
