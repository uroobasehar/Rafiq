import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, PixelRatio, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AudioBar } from '@/components/AudioBar';
import { Button, Chip, EmptyState, IconButton, Row, Sheet, Text } from '@/components/ui';
import { LAYOUT_PAGES } from '@/core/mushafLayout';
import { pageForPdfIndex, pdfIndexForPage } from '@/core/pdfMushaf';
import { toDateKey } from '@/core/time';
import { getJuzStartPage, getLayoutPage } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { importPdf, PdfMushafError, renderPdfPage, updatePdf } from '@/services/pdfMushaf';
import { toast } from '@/components/Toaster';
import { useSettings, type PdfMushaf } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { recordPageRead } from '@/viewmodels/actions';
import { useAsync } from '@/viewmodels/common';

function KeepAwake() {
  useKeepAwake();
  return null;
}

const ZOOMS = [1, 1.5, 2] as const;

/** One PDF page, rendered natively to an image at the screen's pixel density (and zoom), then cached. */
const PdfPage = memo(function PdfPage({ id, file, ratio, index, width, height, zoom, dim }: { id: string; file: string; ratio: number; index: number; width: number; height: number; zoom: number; dim: boolean }) {
  const { colors } = useTheme();
  const { t } = useT();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Fit the page inside the screen, then scale by the zoom.
  const fitW = Math.min(width, height / ratio);
  const w = fitW * zoom;
  const h = w * ratio;
  const px = Math.round(w * Math.min(PixelRatio.get(), 3));

  useEffect(() => {
    let alive = true;
    renderPdfPage({ id, file }, index, px)
      .then((u) => alive && setUri(u))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [id, file, index, px, attempt]);

  const page = (
    <View style={{ width: w, height: h, backgroundColor: '#FFFFFF' }}>
      {uri ? <Image source={{ uri }} style={{ width: w, height: h }} contentFit="contain" transition={120} accessibilityIgnoresInvertColors /> : null}
      {!uri && !failed ? <ActivityIndicator style={{ position: 'absolute', top: h / 2 - 12, left: w / 2 - 12 }} color={colors.primary} /> : null}
      {dim ? <View pointerEvents="none" style={{ position: 'absolute', inset: 0, backgroundColor: '#000000', opacity: 0.28 }} /> : null}
    </View>
  );

  if (failed) {
    return (
      <View style={{ width, height, justifyContent: 'center' }}>
        <EmptyState icon="file-alert-outline" title={t('pdf.pageFailed')} action={t('errors.retry')} onAction={() => { setFailed(false); setAttempt((a) => a + 1); }} />
      </View>
    );
  }
  if (zoom === 1) {
    return <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>{page}</View>;
  }
  return (
    <ScrollView style={{ width, height }} contentContainerStyle={{ alignItems: 'center' }} showsVerticalScrollIndicator={false}>
      <ScrollView horizontal contentContainerStyle={{ alignItems: 'center' }} showsHorizontalScrollIndicator={false}>
        {page}
      </ScrollView>
    </ScrollView>
  );
});

/** Reads a scanned Mushaf PDF page by page, right to left, with tracking when the scan matches a known layout. */
export function PdfMushafReader({
  pdf,
  startPage,
  tabs,
}: {
  pdf: PdfMushaf;
  startPage: number | null;
  /** The 15 / 16 / PDF tab bar, given the first verse on the page shown. */
  tabs?: (first: { page: number; page16: number } | null) => React.ReactNode;
}) {
  const { t } = useT();
  const { colors, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const keepOn = useSettings((s) => s.keepScreenOn);
  const startIndex = startPage && pdf.layout ? pdfIndexForPage(startPage, pdf) : Math.min(pdf.lastIndex, pdf.pageCount - 1);
  const [index, setIndex] = useState(startIndex);
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]>(1);
  const [goto, setGoto] = useState(false);
  const [gotoText, setGotoText] = useState('');
  const [dim, setDim] = useState(dark);
  const listRef = useRef<FlatList<number>>(null);
  const indexes = useMemo(() => Array.from({ length: pdf.pageCount }, (_, i) => i), [pdf.pageCount]);
  const page = pageForPdfIndex(index, pdf);
  const pageH = height - insets.top - 52 - (tabs ? 50 : 0) - insets.bottom - 8;
  const [firstVerse, setFirstVerse] = useState<{ page: number; page16: number } | null>(null);
  useEffect(() => {
    let alive = true;
    if (pdf.layout && page != null) void getLayoutPage(pdf.layout, page).then((r) => alive && setFirstVerse(r.verses[0] ?? null));
    return () => {
      alive = false;
    };
  }, [pdf.layout, page]);

  // Remember the place, and count the page as read after a few seconds on it.
  useEffect(() => {
    const id = setTimeout(async () => {
      updatePdf(pdf.id, { lastIndex: index });
      if (!pdf.layout || page == null) return;
      const tz = useSettings.getState().location?.timeZone;
      await recordPageRead(page, toDateKey(new Date(), tz), pdf.layout);
      const first = (await getLayoutPage(pdf.layout, page)).verses[0];
      if (first) useSettings.getState().set({ lastRead: { surah: first.surah, ayah: first.ayah, page: first.page, at: Date.now() } });
    }, 6000);
    return () => clearTimeout(id);
  }, [index, page, pdf.id, pdf.layout]);

  const juzStarts = useAsync(
    async () => (pdf.layout ? Promise.all([1, 5, 10, 15, 20, 25, 30].map(async (juz) => ({ juz, page: await getJuzStartPage(juz, pdf.layout!) }))) : []),
    [pdf.layout],
  );

  const jumpToIndex = (i: number) => {
    const n = Math.min(pdf.pageCount - 1, Math.max(0, i));
    listRef.current?.scrollToIndex({ index: n, animated: false });
    setIndex(n);
  };
  const title = page != null ? t('quran.pageN', { n: page }) : t('pdf.pdfPageN', { n: index + 1 });
  const maxPage = pdf.layout ? LAYOUT_PAGES[pdf.layout] : pdf.pageCount;

  return (
    <View style={{ flex: 1, backgroundColor: dark ? '#0E1613' : '#ECE7DA', paddingTop: insets.top }}>
      {keepOn ? <KeepAwake /> : null}
      <Row justify="space-between" style={{ paddingHorizontal: spacing.sm, height: 52 }}>
        <IconButton icon="arrow-left" label={t('common.back')} onPress={() => (router.canGoBack() ? router.back() : router.replace('/quran'))} />
        <Pressable style={{ flex: 1 }} onPress={() => setGoto(true)} accessibilityRole="button" accessibilityLabel={t('quran.goToPage')}>
          <Text variant="subtitle" align="center" numberOfLines={1}>
            {`${pdf.name} · ${title}`}
          </Text>
        </Pressable>
        <IconButton icon={zoom === 1 ? 'magnify-plus-outline' : zoom === 2 ? 'magnify-minus-outline' : 'magnify-plus-outline'} label={t('pdf.zoom', { n: zoom })} onPress={() => setZoom(ZOOMS[(ZOOMS.indexOf(zoom) + 1) % ZOOMS.length])} />
        <IconButton icon={dim ? 'brightness-4' : 'brightness-5'} label={t('pdf.dim')} onPress={() => setDim(!dim)} />
        <IconButton
          icon="file-document-plus-outline"
          label={t('pdf.import')}
          onPress={() =>
            void importPdf()
              .then((m) => {
                if (!m) return;
                toast(t('pdf.added', { name: m.name }));
                router.push({ pathname: '/pdf-calibrate', params: { id: m.id } });
              })
              .catch((e: unknown) => {
                const code = e instanceof PdfMushafError ? e.code : 'notPdf';
                if (code !== 'cancelled') toast(t(`pdf.error.${code}`), 'alert-circle-outline');
              })
          }
        />
        <IconButton icon="cog-outline" label={t('pdf.manage')} onPress={() => router.push('/settings/pdf-mushaf')} />
      </Row>
      {tabs ? tabs(firstVerse) : null}
      <View style={{ flex: 1, direction: 'ltr' }}>
        <FlatList
          ref={listRef}
          data={indexes}
          horizontal
          inverted
          pagingEnabled
          scrollEnabled={zoom === 1}
          initialScrollIndex={startIndex}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          keyExtractor={(i) => String(i)}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            if (i !== index) setIndex(i);
          }}
          renderItem={({ item }) => <PdfPage id={pdf.id} file={pdf.file} ratio={pdf.pageRatio} index={item} width={width} height={pageH} zoom={item === index ? zoom : 1} dim={dim} />}
        />
      </View>
      <AudioBar bottomInset={insets.bottom} />

      <Sheet visible={goto} onClose={() => setGoto(false)} title={t('quran.goToPage')}>
        <TextInput
          value={gotoText}
          onChangeText={(v) => setGotoText(v.replace(/[^0-9]/g, ''))}
          keyboardType="number-pad"
          placeholder={`1 – ${maxPage}`}
          placeholderTextColor={colors.onSurfaceVariant}
          style={{ height: 52, borderRadius: radius.md, backgroundColor: colors.surfaceContainer, color: colors.onSurface, paddingHorizontal: spacing.lg, fontSize: 18, fontFamily: fonts.latin.semibold }}
          accessibilityLabel={t('quran.goToPage')}
        />
        {pdf.layout ? null : (
          <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: spacing.sm }}>
            {t('pdf.noLayoutHint')}
          </Text>
        )}
        <Row gap={8} wrap style={{ marginTop: spacing.md }}>
          {(juzStarts.data ?? []).map(({ juz, page: p }) => (
            <Chip key={juz} label={`${t('quran.juzN', { n: juz })} · ${p}`} onPress={() => { jumpToIndex(pdfIndexForPage(p, pdf)); setGoto(false); }} />
          ))}
        </Row>
        <Button
          label={t('common.go')}
          style={{ marginTop: spacing.lg }}
          onPress={() => {
            const n = Number(gotoText);
            if (n >= 1 && n <= maxPage) {
              jumpToIndex(pdf.layout ? pdfIndexForPage(n, pdf) : n - 1);
              setGoto(false);
            }
          }}
        />
      </Sheet>
    </View>
  );
}
