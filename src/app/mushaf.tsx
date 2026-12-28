import * as Clipboard from 'expo-clipboard';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text as RNText, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AudioBar } from '@/components/AudioBar';
import { Cartouche, FRAME, MushafFrame, PAPER, SurahTitleCard } from '@/components/MushafFrame';
import { inkRoomStyle } from '@/components/ui/Text';
import { MushafTabs, type MushafTab } from '@/components/MushafTabs';
import { TajweedLegend, TajweedWord, useTajweed } from '@/components/Tajweed';
import { PdfMushafReader } from '@/components/PdfMushafReader';
import { ayahShareText, BISMILLAH, markerLabel, shareText, TranslationText } from '@/components/islamic';
import { ReaderPrefs } from '@/components/ReaderPrefs';
import { LangToggle } from '@/components/ScriptureCard';
import { toast } from '@/components/Toaster';
import { Button, Chip, IconButton, Row, Sheet, Text } from '@/components/ui';
import { toArabicIndic, toDateKey } from '@/core/time';
import { LAYOUT_LINES, LAYOUT_PAGES, lineFontSize, lineTokens, MIN_GAP_EM, pageWidthFontSize, type LayoutId } from '@/core/mushafLayout';
import { JUZ_QUARTER_NAME, juzQuarterAt, lineMarkers, markerStyleFor, PARA_NAMES, QUARTER_GLYPH, type Marker } from '@/core/mushafMarkers';
import { getJuzList, getJuzStartPage, getLayoutPage, getSurahs, pageIn, toggleBookmark, type Ayah, type LayoutPage, type Surah } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { activePdf, BUILTIN_PDF_ID, BUILTIN_PDF_VERSION, ensureBuiltinPdf, pdfSupported } from '@/services/pdfMushaf';
import { playSurah, useAudio } from '@/services/quranAudio';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { adaptQuranText, ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { recordPageRead } from '@/viewmodels/actions';
import { useAsync } from '@/viewmodels/common';

/** Height of the 15 / 16 / PDF tab bar under the header. */
const TABS_H = 50;

/** The printed margin signs for one line: small boxes sitting on the page border's side band, as in printed copies. */
function MarginMarks({ marks, height, width, color }: { marks: Marker[]; height: number; width: number; color: string }) {
  const { t } = useT();
  const { dark } = useTheme();
  const small = { fontFamily: fonts.arabic.medium, fontSize: 8.5, lineHeight: 10, color, textAlign: 'center' as const };
  const big = { fontFamily: fonts.arabic.bold, fontSize: 12, lineHeight: 13, color, textAlign: 'center' as const };
  const box = {
    alignItems: 'center' as const,
    minWidth: width - 2,
    paddingVertical: 2,
    paddingHorizontal: 1,
    borderRadius: 6,
    borderWidth: 0.8,
    borderColor: color,
    backgroundColor: dark ? PAPER.dark : PAPER.light,
  };
  return (
    <View style={{ width, height, justifyContent: 'center', alignItems: 'center', gap: 2, overflow: 'visible' }} accessible accessibilityLabel={marks.map((m) => markerLabel(m, t)).join(', ')}>
      {marks.map((m) => {
        const key = `${m.kind}-${m.ayahId}`;
        switch (m.kind) {
          case 'ruku':
            return (
              <View key={key} style={box}>
                <RNText allowFontScaling={false} style={small}>{toArabicIndic(m.no)}</RNText>
                <RNText allowFontScaling={false} style={big}>ع</RNText>
                <RNText allowFontScaling={false} style={small}>{toArabicIndic(m.len)}</RNText>
              </View>
            );
          case 'quarter':
            return (
              <View key={key} style={box}>
                <RNText allowFontScaling={false} style={big}>۞</RNText>
                <RNText allowFontScaling={false} style={small}>{QUARTER_GLYPH[m.quarter]}</RNText>
              </View>
            );
          case 'juzQuarter':
            return (
              <View key={key} style={[box, { paddingVertical: 3 }]}>
                <RNText allowFontScaling={false} style={{ ...small, fontFamily: fonts.arabic.bold, fontSize: 8, lineHeight: 10 }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
                  {JUZ_QUARTER_NAME[m.part]}
                </RNText>
              </View>
            );
          case 'juz':
            return (
              <View key={key} style={box}>
                <RNText allowFontScaling={false} style={small}>جزء</RNText>
                <RNText allowFontScaling={false} style={big}>{toArabicIndic(m.juz)}</RNText>
              </View>
            );
          case 'manzil':
            return (
              <View key={key} style={box}>
                <RNText allowFontScaling={false} style={small}>منزل</RNText>
                <RNText allowFontScaling={false} style={big}>{toArabicIndic(m.manzil)}</RNText>
              </View>
            );
          case 'sajda':
            return (
              <View key={key} style={box}>
                <RNText allowFontScaling={false} style={{ ...big, fontSize: 14, lineHeight: 15 }}>۩</RNText>
                <RNText allowFontScaling={false} style={small}>سجدة</RNText>
              </View>
            );
        }
      })}
    </View>
  );
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

const MushafPage = memo(function MushafPage({
  page,
  layout,
  width,
  height,
  surahs,
  selected,
  playing,
  onAyah,
}: {
  page: number;
  layout: LayoutId;
  width: number;
  height: number;
  surahs: Surah[];
  selected: number | null;
  playing: number | null;
  onAyah: (a: Ayah) => void;
}) {
  const { colors, dark } = useTheme();
  const { t } = useT();
  const font = useSettings((s) => s.quranFont);
  const maxSize = useSettings((s) => s.arabicSize);
  const showMarks = useSettings((s) => s.mushafMarkers);
  const [data, setData] = useState<LayoutPage | null>(null);
  useEffect(() => {
    let alive = true;
    void getLayoutPage(layout, page).then((r) => alive && setData(r));
    return () => {
      alive = false;
    };
  }, [page, layout]);

  const rows = useMemo(
    () => (data ? data.lines.map((l) => ({ line: l, tokens: lineTokens(l, data.verses), marks: showMarks ? lineMarkers(l, data.verses, markerStyleFor(layout)) : [] })) : []),
    [data, showMarks, layout],
  );
  const versesById = useMemo(() => new Map((data?.verses ?? []).map((v) => [v.id, v])), [data]);
  // The verse each para (2–30) opens with: its first word is set in bold, as in printed copies.
  const paraStarts = useAsync(async () => new Set((await getJuzList()).filter((j) => j.id > 1).map((j) => j.firstAyahId)), []);
  const first = data?.verses[0];
  const tajweed = useTajweed(first?.id, data?.verses[data.verses.length - 1]?.id);
  const fontFamily = font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri;
  const adapt = useCallback((s: string) => adaptQuranText(s, font), [font]);

  // One size for the page, from line widths measured with the real fonts at build time, so lines never clip;
  // all lines fit the screen height when possible. 3% is kept back for rendering differences between platforms.
  const pagePad = spacing.sm;
  const frameW = width - pagePad * 2;
  const side = showMarks ? FRAME.side : FRAME.sideNarrow;
  const textPad = 6;
  const innerW = (frameW - side * 2 - textPad * 2) * 0.97;
  // Margin signs go in the outer margin: the right side of odd (right-hand) pages, the left of even ones.
  const outerRight = page % 2 === 1;
  const quarter = first ? juzQuarterAt(first.rub) : 0;
  const lines = LAYOUT_LINES[layout];
  const ruled = layout === 16;
  const availH = Math.max(320, height - 92 - FRAME.top - FRAME.bottom - (tajweed ? 24 : 0));
  const byWidth = data ? pageWidthFontSize(data.lines, font, innerW) : 20;
  const byHeight = availH / (lines * (font === 'hafs' ? 1.95 : 2.1));
  const fs = Math.min(maxSize + 4, byWidth, Math.max(byHeight, 15));
  const lineH = Math.round(fs * (font === 'hafs' ? 1.95 : 2.1));
  const short = page <= 2;
  const rule = ruled ? { borderBottomWidth: StyleSheet.hairlineWidth * 1.5, borderBottomColor: colors.gold + '99' } : null;

  const sideBand = (marks: Marker[] | null) => (
    <View style={{ width: side, alignItems: 'center', justifyContent: 'center', overflow: 'visible' }}>
      {marks && marks.length ? <MarginMarks marks={marks} height={lineH} width={side} color={colors.secondary} /> : null}
    </View>
  );
  const row = (key: string, body: React.ReactNode, marks: Marker[] | null, opts?: { ruled?: boolean; height?: number }) => (
    <View key={key} style={{ flexDirection: 'row', alignItems: 'stretch', height: opts?.height }}>
      {sideBand(outerRight ? marks : null)}
      <View style={[{ flex: 1, paddingHorizontal: textPad, justifyContent: 'center' }, opts?.ruled ? rule : null]}>{body}</View>
      {sideBand(outerRight ? null : marks)}
    </View>
  );
  const para = first ? `${PARA_NAMES[first.juz - 1]} ${toArabicIndic(first.juz)}` : '';
  const surahLabel = first ? `${surahs[first.surah - 1]?.nameAr ?? ''} ${toArabicIndic(first.surah)}` : '';
  const quarterLabel = quarter && showMarks ? <Cartouche>{JUZ_QUARTER_NAME[quarter]}</Cartouche> : null;

  return (
    <View style={{ width, flex: 1, backgroundColor: dark ? PAPER.dark : PAPER.light, direction: 'rtl' }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: pagePad, paddingTop: spacing.xs, paddingBottom: 130, minHeight: '100%' }} showsVerticalScrollIndicator={false}>
        <MushafFrame
          id={`${layout}-${page}`}
          width={frameW}
          side={side}
          header={[first ? <Cartouche>{para}</Cartouche> : null, <Cartouche key="p" minWidth={40}>{toArabicIndic(page)}</Cartouche>, first ? <Cartouche>{surahLabel}</Cartouche> : null]}
          footer={[outerRight ? quarterLabel : null, first ? <Cartouche>{`منزل ${toArabicIndic(first.manzil)}`}</Cartouche> : null, outerRight ? null : quarterLabel]}
        >
          <View style={{ justifyContent: short ? 'center' : 'flex-start', minHeight: short ? availH * 0.8 : undefined }}>
          {rows.map(({ line, tokens, marks }, i) => {
            const isLast = i === rows.length - 1;
            if (line.type === 'surah') {
              const s = line.surah ?? 0;
              const info = surahs[s - 1];
              // As printed: where the Bismillah has a line of its own after the heading (al-Baqarah; most 15-line
              // surahs, whose Bismillah may open the next page), the band carries the name in its centre and the
              // Bismillah follows as a text line. Where the print puts both on one line, the Bismillah sits in the
              // band's centre. Al-Fatihah (Bismillah = verse 1) and at-Tawbah (none) carry the name.
              const ownLine = rows[i + 1]?.line.type === 'bismillah' || (layout === 15 && isLast && s !== 1 && s !== 9);
              const inBand = !ownLine && s !== 1 && s !== 9;
              const bandH = Math.round(Math.min(lineH * 0.96, 58));
              return row(
                `s${line.line}`,
                <View style={{ height: lineH, justifyContent: 'center' }}>
                  <SurahTitleCard
                    id={`${layout}-${page}-${s}`}
                    surah={s}
                    nameAr={info?.nameAr ?? ''}
                    ayahCount={info?.ayahCount ?? 0}
                    rukuCount={info?.rukuCount ?? 0}
                    revelation={info?.revelation ?? 'meccan'}
                    height={bandH}
                    bismillah={
                      inBand
                        ? (size: number, lh: number) => (
                            <RNText allowFontScaling={false} numberOfLines={1} style={{ fontFamily, fontSize: size, lineHeight: lh, color: colors.onSurface, textAlign: 'center', ...inkRoomStyle(font === 'hafs' ? 'hafs' : 'amiri', size, lh) }}>
                              {adaptQuranText(BISMILLAH, font)}
                            </RNText>
                          )
                        : null
                    }
                    // As large as the cartouche allows, close to the page's text size.
                    bismillahSize={Math.min(Math.round(fs * 1.05), Math.round((bandH - 6) * (font === 'hafs' ? 0.82 : 0.62)))}
                  />
                </View>,
                null,
                { ruled: ruled && !isLast },
              );
            }
            if (line.type === 'bismillah') {
              // Its own line, at the page's text size, as al-Baqarah's is printed.
              return row(
                `b${line.line}`,
                <RNText allowFontScaling={false} style={{ fontFamily, fontSize: fs, lineHeight: lineH, textAlign: 'center', color: colors.onSurface, ...inkRoomStyle(font === 'hafs' ? 'hafs' : 'amiri', fs, lineH) }}>{adaptQuranText(BISMILLAH, font)}</RNText>,
                null,
                { ruled: ruled && !isLast, height: lineH },
              );
            }
            const lfs = lineFontSize(line, font, innerW, fs);
            return row(
              `l${line.line}`,
              <View
                style={{ height: lineH, flexDirection: 'row', alignItems: 'center', justifyContent: line.centered || short ? 'center' : 'space-between', gap: line.centered || short ? lfs * MIN_GAP_EM.centered : lfs * MIN_GAP_EM.justified }}
              >
                {tokens.map((tk) => {
                  const hl = selected === tk.ayahId || playing === tk.ayahId;
                  const v = versesById.get(tk.ayahId);
                  const style = {
                    fontFamily,
                    fontSize: lfs,
                    lineHeight: lineH,
                    color: tk.text == null ? colors.gold : playing === tk.ayahId ? colors.primary : colors.onSurface,
                    backgroundColor: hl ? colors.ayahHighlight : 'transparent',
                    ...(tk.text != null && v && paraStarts.data?.has(v.id) && Number(tk.key) === v.wid ? { fontWeight: 'bold' as const } : null),
                    ...inkRoomStyle(font === 'hafs' ? 'hafs' : 'amiri', lfs, lineH),
                  };
                  if (tajweed && tk.text != null) {
                    // Coloured words are drawn whole with the colours laid over them, so the line keeps its width.
                    return <TajweedWord fixedSize key={tk.key} text={tk.text} offset={tk.start} ayahId={tk.ayahId} tajweed={tajweed} adapt={adapt} style={style} onPress={v ? () => onAyah(v) : undefined} />;
                  }
                  return (
                    <RNText allowFontScaling={false}
                      key={tk.key}
                      onPress={v ? () => onAyah(v) : undefined}
                      suppressHighlighting
                      accessibilityLabel={tk.text == null ? t('quran.ayahN', { n: tk.ayah }) : undefined}
                      style={style}
                    >
                      {tk.text == null ? ayahEndMarker(tk.ayah, font) : adapt(tk.text)}
                    </RNText>
                  );
                })}
              </View>,
              showMarks ? marks : null,
              { ruled: ruled && !isLast },
            );
          })}
          </View>
        </MushafFrame>
        {tajweed ? (
          <View style={{ marginTop: spacing.sm, direction: 'ltr' }}>
            <TajweedLegend scheme={tajweed.scheme} compact />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
});

type FirstVerse = Pick<Ayah, 'page' | 'page16'> | null;

/** A newer app ships a redesigned built-in PDF: copy it again (the reading position is kept), then show it. */
function BuiltinPdfUpdate() {
  const { colors } = useTheme();
  useEffect(() => {
    void ensureBuiltinPdf().catch(() => useSettings.getState().set({ mushafSource: 'text' }));
  }, []);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

/**
 * The Mushaf, with tabs for the 15-line pages, the 16-line pages and a PDF (Rafeeq's own 16-line PDF built into the
 * app, or a scan the reader added). Switching keeps the reader on the same verse.
 */
export default function MushafScreen() {
  const params = useLocalSearchParams<{ page?: string }>();
  const { t } = useT();
  const source = useSettings((s) => s.mushafSource);
  const list = useSettings((s) => s.pdfMushafs);
  const layout: LayoutId = useSettings((s) => s.mushafLayout) === 16 ? 16 : 15;
  const [start, setStart] = useState<{ page: number | null; nonce: number }>(() => ({ page: params.page ? Number(params.page) || null : null, nonce: 0 }));
  const [opening, setOpening] = useState(false);
  const pdf = activePdf(source, list);
  const tab: MushafTab = pdf ? 'pdf' : layout === 16 ? '16' : '15';

  const switchTab = async (next: MushafTab, first: FirstVerse) => {
    if (next === tab || opening) return;
    const s = useSettings.getState();
    if (next === 'pdf') {
      if (!pdfSupported()) {
        router.push('/settings/pdf-mushaf');
        return;
      }
      setOpening(true);
      try {
        const target = s.pdfMushafs.find((p) => p.id === s.lastPdfSource) ?? s.pdfMushafs.find((p) => p.id === BUILTIN_PDF_ID) ?? (await ensureBuiltinPdf());
        setStart((cur) => ({ page: first && target.layout ? pageIn(first, target.layout) : null, nonce: cur.nonce + 1 }));
        s.set({ mushafSource: target.id, lastPdfSource: target.id, ...(target.layout ? { mushafLayout: target.layout } : {}) });
      } catch {
        toast(t('pdf.error.notPdf'), 'alert-circle-outline');
      } finally {
        setOpening(false);
      }
      return;
    }
    const L: LayoutId = next === '16' ? 16 : 15;
    setStart((cur) => ({ page: first ? pageIn(first, L) : 1, nonce: cur.nonce + 1 }));
    s.set({ mushafSource: 'text', mushafLayout: L });
  };
  const tabs = (first: FirstVerse) => <MushafTabs value={tab} onChange={(n) => void switchTab(n, first)} />;

  if (pdf && pdf.id === BUILTIN_PDF_ID && pdf.version !== BUILTIN_PDF_VERSION) return <BuiltinPdfUpdate />;
  if (pdf) return <PdfMushafReader key={`${pdf.id}-${start.nonce}`} pdf={pdf} startPage={start.page} tabs={tabs} />;
  return <TextMushaf key={`${layout}-${start.nonce}`} layout={layout} startAt={start.page} tabs={tabs} />;
}

function TextMushaf({ layout, startAt, tabs }: { layout: LayoutId; startAt: number | null; tabs: (first: FirstVerse) => React.ReactNode }) {
  const totalPages = LAYOUT_PAGES[layout];
  const pages = useMemo(() => Array.from({ length: totalPages }, (_, i) => i + 1), [totalPages]);
  const startPage = Math.min(totalPages, Math.max(1, startAt ?? 1));
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { t, lang } = useT();
  const { colors, dark } = useTheme();
  const keepOn = useSettings((s) => s.keepScreenOn);
  const translation = effectiveTranslation(useSettings((s) => s.translation), lang);
  const [page, setPage] = useState(startPage);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [selected, setSelected] = useState<Ayah | null>(null);
  const [prefs, setPrefs] = useState(false);
  const [goto, setGoto] = useState(false);
  const [gotoText, setGotoText] = useState('');
  const listRef = useRef<FlatList<number>>(null);
  const audio = useAudio();
  const playingAyah = audio.surah ? audio.ayahs[audio.index] : undefined;

  useEffect(() => {
    void getSurahs().then(setSurahs);
  }, []);

  // Count the page as read after the reader stays on it for a few seconds.
  useEffect(() => {
    const id = setTimeout(async () => {
      const tz = useSettings.getState().location?.timeZone;
      await recordPageRead(page, toDateKey(new Date(), tz), layout);
      const first = (await getLayoutPage(layout, page)).verses[0];
      if (first) useSettings.getState().set({ lastRead: { surah: first.surah, ayah: first.ayah, page: first.page, at: Date.now() } });
    }, 6000);
    return () => clearTimeout(id);
  }, [page, layout]);

  // Turn the page with the recitation.
  useEffect(() => {
    const target = playingAyah ? pageIn(playingAyah, layout) : null;
    if (target && target !== page) {
      listRef.current?.scrollToIndex({ index: target - 1, animated: true });
      // Syncing the pager with the external audio player is exactly what this effect is for.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPage(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playingAyah?.id]);

  const onAyah = useCallback((a: Ayah) => setSelected(a), []);
  const surahName = selected ? (surahs[selected.surah - 1]?.nameTranslit ?? '') : '';
  const juzStarts = useAsync(async () => Promise.all([1, 5, 10, 15, 20, 25, 30].map(async (juz) => ({ juz, page: await getJuzStartPage(juz, layout) }))), [layout]);
  const [current, setCurrent] = useState<Surah | undefined>();
  const [firstVerse, setFirstVerse] = useState<FirstVerse>(null);
  useEffect(() => {
    let alive = true;
    void getLayoutPage(layout, page).then((r) => {
      const v = r.verses[r.verses.length - 1] ?? r.verses[0];
      if (alive && v) setCurrent(surahs[v.surah - 1]);
      if (alive) setFirstVerse(r.verses.find((x) => x.wid >= (r.lines.find((l) => l.type === 'ayah')?.firstWord ?? 0)) ?? r.verses[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, [page, layout, surahs]);

  const jump = (p: number) => {
    const n = Math.min(totalPages, Math.max(1, p));
    listRef.current?.scrollToIndex({ index: n - 1, animated: false });
    setPage(n);
  };

  return (
    <View style={{ flex: 1, backgroundColor: dark ? PAPER.dark : PAPER.light, paddingTop: insets.top }}>
      {keepOn ? <KeepAwake /> : null}
      <Row justify="space-between" style={{ paddingHorizontal: spacing.sm, minHeight: 52 }}>
        <IconButton icon="arrow-left" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/quran'))} />
        <Pressable style={{ flex: 1 }} onPress={() => setGoto(true)} accessibilityRole="button" accessibilityLabel={t('quran.goToPage')}>
          {/* Surah on top, page below: both stay whole on narrow phones. */}
          {current ? (
            <Text variant="subtitle" weight="semibold" align="center" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
              {lang === 'en' ? current.nameTranslit : current.nameAr}
            </Text>
          ) : null}
          <Text variant="caption" color="onSurfaceVariant" align="center" numberOfLines={1}>
            {t('quran.pageN', { n: page })}
          </Text>
        </Pressable>
        <IconButton icon="format-list-text" label={t('quran.listView')} onPress={() => current && router.replace(`/quran/${current.id}`)} />
        <IconButton icon="book-open-outline" label={t('tafsir.title')} onPress={() => current && router.push({ pathname: '/tafsir/[surah]', params: { surah: String(current.id) } })} />
        <IconButton icon="format-size" label={t('quran.displaySettings')} onPress={() => setPrefs(true)} />
      </Row>
      {tabs(firstVerse)}
      <View style={{ flex: 1, direction: 'ltr' }}>
        <FlatList
          ref={listRef}
          key={layout}
          data={pages}
          horizontal
          inverted
          pagingEnabled
          initialScrollIndex={startPage - 1}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          keyExtractor={(p) => String(p)}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const p = Math.round(e.nativeEvent.contentOffset.x / width) + 1;
            if (p !== page) setPage(p);
          }}
          renderItem={({ item }) => (
             <MushafPage page={item} layout={layout} width={width} height={height - insets.top - 52 - TABS_H} surahs={surahs} selected={selected?.id ?? null} playing={playingAyah?.id ?? null} onAyah={onAyah} />
          )}
        />
      </View>
      <AudioBar bottomInset={insets.bottom} />

      <Sheet visible={!!selected} onClose={() => setSelected(null)} title={selected ? `${surahName} ${selected.surah}:${selected.ayah}` : ''}>
        {selected ? (
          <View style={{ gap: spacing.md }}>
            <Row justify="space-between">
              <Text variant="label" color="onSurfaceVariant">
                {t('quran.translation')}
              </Text>
              <LangToggle value={translation === 'none' ? null : translation} onChange={(v) => useSettings.getState().set({ translation: v })} />
            </Row>
            {translation !== 'none' && (translation === 'ur' ? selected.ur : selected.en) ? <TranslationText lang={translation}>{translation === 'ur' ? selected.ur : selected.en}</TranslationText> : null}
            <Row gap={8} wrap>
              <Chip icon="play" label={t('audio.playFrom', { n: selected.ayah })} onPress={() => { void playSurah(selected.surah, selected.ayah); setSelected(null); }} />
              <Chip
                icon="bookmark-outline"
                label={t('quran.bookmark')}
                onPress={() => {
                  void toggleBookmark(selected.surah, selected.ayah, selected.page).then((added) => toast(added ? t('quran.bookmarked') : t('quran.unbookmarked')));
                }}
              />
              <Chip icon="image-outline" label={t('shareImage.chip')} onPress={() => { setSelected(null); router.push({ pathname: '/share-ayah', params: { surah: String(selected.surah), ayah: String(selected.ayah) } }); }} />
              <Chip icon="share-variant-outline" label={t('common.share')} onPress={() => void shareText(ayahShareText(selected.text, translation === 'none' ? null : translation === 'ur' ? selected.ur : selected.en, surahName, selected.surah, selected.ayah))} />
              <Chip
                icon="content-copy"
                label={t('common.copy')}
                onPress={() => {
                  void Clipboard.setStringAsync(ayahShareText(selected.text, null, surahName, selected.surah, selected.ayah));
                  toast(t('common.copied'), 'content-copy');
                }}
              />
              <Chip icon="book-open-outline" label={t('tafsir.open')} onPress={() => { setSelected(null); router.push({ pathname: '/tafsir/[surah]', params: { surah: String(selected.surah), ayah: String(selected.ayah) } }); }} />
              <Chip icon="format-list-text" label={t('quran.openInList')} onPress={() => { setSelected(null); router.push(`/quran/${selected.surah}?ayah=${selected.ayah}`); }} />
              <Chip
                icon="microphone-message"
                label={t('readCheck.chip')}
                onPress={() => {
                  const sel = selected;
                  setSelected(null);
                  void getLayoutPage(layout, page).then((r) => {
                    const last = r.verses[r.verses.length - 1];
                    router.push({ pathname: '/hifz/test', params: { kind: 'read', first: String(sel.id), last: String(Math.max(sel.id, last?.id ?? sel.id)) } });
                  });
                }}
              />
            </Row>
          </View>
        ) : null}
      </Sheet>

      <Sheet visible={goto} onClose={() => setGoto(false)} title={t('quran.goToPage')}>
        <TextInput
          value={gotoText}
          onChangeText={(v) => setGotoText(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={`1 – ${totalPages}`}
          placeholderTextColor={colors.onSurfaceVariant}
          style={{ height: 52, borderRadius: radius.md, backgroundColor: colors.surfaceContainer, color: colors.onSurface, paddingHorizontal: spacing.lg, fontSize: 18, fontFamily: fonts.latin.semibold }}
          accessibilityLabel={t('quran.goToPage')}
        />
        <Row gap={8} wrap style={{ marginTop: spacing.md }}>
          {(juzStarts.data ?? []).map(({ juz, page: p }) => (
            <Chip key={juz} label={`${t('quran.juzN', { n: juz })} · ${p}`} onPress={() => { jump(p); setGoto(false); }} />
          ))}
        </Row>
        <Button
          label={t('common.go')}
          style={{ marginTop: spacing.lg }}
          onPress={() => {
            const n = Number(gotoText);
            if (n >= 1 && n <= totalPages) {
              jump(n);
              setGoto(false);
            }
          }}
        />
      </Sheet>
      <ReaderPrefs visible={prefs} onClose={() => setPrefs(false)} />
    </View>
  );
}
