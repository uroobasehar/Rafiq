import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, PixelRatio, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, EmptyState, Row, Stepper, Text } from '@/components/ui';
import { LAYOUT_PAGES, type LayoutId } from '@/core/mushafLayout';
import { mappingFits, pdfIndexForPage } from '@/core/pdfMushaf';
import { getJuzStartPage } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { renderPdfPage, updatePdf } from '@/services/pdfMushaf';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

/** A small rendered PDF page for checking the page numbering. */
function Thumb({ id, file, index, ratio, width, caption }: { id: string; file: string; index: number; ratio: number; width: number; caption: string }) {
  const { colors } = useTheme();
  const [uri, setUri] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    // Clear the old picture while the new page renders.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUri(null);
    renderPdfPage({ id, file }, index, Math.round(width * PixelRatio.get()))
      .then((u) => alive && setUri(u))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [id, file, index, width]);
  return (
    <View style={{ width, gap: 6 }}>
      <View style={{ width, height: width * ratio, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.outlineVariant, justifyContent: 'center' }}>
        {uri ? <Image source={{ uri }} style={{ width, height: width * ratio }} contentFit="contain" /> : <ActivityIndicator color={colors.primary} />}
      </View>
      <Text variant="caption" color="onSurfaceVariant" align="center">
        {caption}
      </Text>
    </View>
  );
}

/** Match the PDF's page numbers to the printed Mushaf so surah/juz navigation and progress work. */
export default function PdfCalibrate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useT();
  const s = useSettings();
  const pdf = s.pdfMushafs.find((p) => p.id === id);
  const [layout, setLayout] = useState<LayoutId | null>(pdf?.layout ?? null);
  const [offset, setOffset] = useState(pdf?.offset ?? 0);
  const juz30 = useAsync(async () => (layout ? getJuzStartPage(30, layout) : null), [layout]);
  const juz2 = useAsync(async () => (layout ? getJuzStartPage(2, layout) : null), [layout]);

  if (!pdf) {
    return (
      <Screen back title={t('pdf.calibrate')}>
        <EmptyState icon="file-question-outline" title={t('pdf.notFound')} />
      </Screen>
    );
  }
  const m = { pageCount: pdf.pageCount, offset, layout };
  const fits = mappingFits(m);
  const thumbW = 150;

  const save = (use: boolean) => {
    updatePdf(pdf.id, { offset, layout });
    if (use) s.set({ mushafSource: pdf.id, ...(layout ? { mushafLayout: layout } : {}) });
    else if (s.mushafSource === pdf.id && layout) s.set({ mushafLayout: layout });
    toast(t('pdf.saved'));
    router.back();
  };

  return (
    <Screen back title={t('pdf.calibrate')} subtitle={pdf.name}>
      <Card style={{ gap: spacing.md }}>
        <Text variant="subtitle">{t('pdf.whichLayout')}</Text>
        <Row gap={8} wrap>
          <Chip label={`${t('settings.layout16')} · 548`} selected={layout === 16} onPress={() => setLayout(16)} />
          <Chip label={`${t('settings.layout15')} · 604`} selected={layout === 15} onPress={() => setLayout(15)} />
          <Chip label={t('pdf.layoutOther')} selected={layout == null} onPress={() => setLayout(null)} />
        </Row>
        <Text variant="caption" color="onSurfaceVariant">
          {layout ? t('pdf.layoutHint', { pages: LAYOUT_PAGES[layout], count: pdf.pageCount }) : t('pdf.noLayoutHint')}
        </Text>
      </Card>

      <Card style={{ gap: spacing.md }}>
        <Text variant="subtitle">{t('pdf.firstPage')}</Text>
        <Text variant="body" color="onSurfaceVariant">
          {t('pdf.firstPageHint')}
        </Text>
        <Row justify="space-between">
          <Text variant="body">{t('pdf.pdfPageN', { n: offset + 1 })}</Text>
          <Stepper label={t('pdf.firstPage')} value={offset + 1} min={1} max={pdf.pageCount} onChange={(v) => setOffset(v - 1)} />
        </Row>
        <Row gap={spacing.md} justify="center" wrap>
          <Thumb id={pdf.id} file={pdf.file} ratio={pdf.pageRatio} index={offset} width={thumbW} caption={t('pdf.shouldShowFatiha')} />
          {layout && juz2.data ? (
            <Thumb id={pdf.id} file={pdf.file} ratio={pdf.pageRatio} index={pdfIndexForPage(juz2.data, m)} width={thumbW} caption={t('pdf.shouldShowJuz', { n: 2, page: juz2.data })} />
          ) : null}
          {layout && juz30.data ? (
            <Thumb id={pdf.id} file={pdf.file} ratio={pdf.pageRatio} index={pdfIndexForPage(juz30.data, m)} width={thumbW} caption={t('pdf.shouldShowJuz', { n: 30, page: juz30.data })} />
          ) : null}
        </Row>
        {!fits ? (
          <Text variant="caption" color="error">
            {t('pdf.doesNotFit')}
          </Text>
        ) : null}
      </Card>

      <Button label={t('pdf.saveAndUse')} icon="check" onPress={() => save(true)} />
      <Button label={t('common.save')} variant="outlined" onPress={() => save(false)} />
    </Screen>
  );
}
