import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, EmptyState, ListItem, ProgressBar, Row, SectionHeader, Text } from '@/components/ui';
import { useT } from '@/i18n';
import { BUILTIN_PDF_ID, configuredSources, deletePdf, downloadPdf, ensureBuiltinPdf, importPdf, PdfMushafError, pdfSupported } from '@/services/pdfMushaf';
import { useSettings, type PdfMushaf } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

const mb = (bytes: number) => Math.max(0.1, Math.round(bytes / 1e5) / 10);

/** Choose which Mushaf to read, and add or remove scanned PDF copies. */
export default function PdfMushafSettings() {
  const { t } = useT();
  const { colors } = useTheme();
  const s = useSettings();
  const [url, setUrl] = useState('');
  const [name, setName] = useState('');
  const [progress, setProgress] = useState<number | null>(null);
  const [importing, setImporting] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const sources = configuredSources();

  const [opening, setOpening] = useState(false);
  const hasBuiltin = s.pdfMushafs.some((p) => p.id === BUILTIN_PDF_ID);

  const choose = (id: string) => {
    const pdf = s.pdfMushafs.find((p) => p.id === id);
    s.set({ mushafSource: id, lastPdfSource: id, ...(pdf?.layout ? { mushafLayout: pdf.layout } : {}) });
  };

  const openBuiltin = async () => {
    setOpening(true);
    try {
      const m = await ensureBuiltinPdf();
      choose(m.id);
    } catch (e) {
      fail(e);
    } finally {
      setOpening(false);
    }
  };

  const added = (m: PdfMushaf) => {
    toast(t('pdf.added', { name: m.name }));
    router.push({ pathname: '/pdf-calibrate', params: { id: m.id } });
  };

  const fail = (e: unknown) => {
    const code = e instanceof PdfMushafError ? e.code : 'download';
    if (code !== 'cancelled') toast(t(`pdf.error.${code}`), 'alert-circle-outline');
  };

  const download = async (link: string, label: string) => {
    abort.current = new AbortController();
    setProgress(0);
    try {
      added(await downloadPdf(link, label, (p) => setProgress(p), abort.current.signal));
      setUrl('');
      setName('');
    } catch (e) {
      fail(e);
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  if (!pdfSupported()) {
    return (
      <Screen back title={t('pdf.title')}>
        <EmptyState icon="cellphone" title={t('pdf.unsupported')} message={t('pdf.unsupportedHint')} />
      </Screen>
    );
  }

  const inputStyle = {
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceContainer,
    color: colors.onSurface,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    fontFamily: fonts.latin.regular,
  };

  return (
    <Screen back title={t('pdf.title')} subtitle={t('pdf.subtitle')}>
      <SectionHeader title={t('pdf.readFrom')} />
      <Card padding={0}>
        <ListItem
          icon={s.mushafSource === 'text' ? 'radiobox-marked' : 'radiobox-blank'}
          iconBg="transparent"
          title={t('pdf.builtIn')}
          subtitle={t(s.mushafLayout === 16 ? 'settings.layout16' : 'settings.layout15')}
          onPress={() => s.set({ mushafSource: 'text' })}
        />
        {hasBuiltin ? null : (
          <ListItem
            icon="radiobox-blank"
            iconBg="transparent"
            title={t('pdf.builtinTitle')}
            subtitle={opening ? t('pdf.preparing') : t('pdf.builtinHint')}
            onPress={() => void openBuiltin()}
          />
        )}
        {s.pdfMushafs.map((m) => (
          <ListItem
            key={m.id}
            icon={s.mushafSource === m.id ? 'radiobox-marked' : 'radiobox-blank'}
            iconBg="transparent"
            title={m.id === BUILTIN_PDF_ID ? t('pdf.builtinTitle') : m.name}
            subtitle={m.id === BUILTIN_PDF_ID ? t('pdf.builtinHint') : `${t('pdf.pages', { count: m.pageCount })} · ${mb(m.sizeBytes)} MB · ${m.layout ? t(m.layout === 16 ? 'settings.layout16' : 'settings.layout15') : t('pdf.layoutOther')}`}
            onPress={() => choose(m.id)}
            trailing={
              <Row gap={4}>
                {m.id === BUILTIN_PDF_ID ? null : <Chip compact icon="tune-variant" label={t('pdf.calibrate')} onPress={() => router.push({ pathname: '/pdf-calibrate', params: { id: m.id } })} />}
                <Chip
                  compact
                  icon="trash-can-outline"
                  label={t('common.delete')}
                  onPress={() =>
                    Alert.alert(t('pdf.deleteTitle'), t('pdf.deleteConfirm', { name: m.name }), [
                      { text: t('common.cancel'), style: 'cancel' },
                      { text: t('common.delete'), style: 'destructive', onPress: () => void deletePdf(m.id) },
                    ])
                  }
                />
              </Row>
            }
          />
        ))}
      </Card>

      <SectionHeader title={t('pdf.add')} />
      <Card style={{ gap: spacing.md }}>
        <Text variant="body">{t('pdf.importHint')}</Text>
        <Button
          label={t('pdf.import')}
          icon="folder-open-outline"
          loading={importing}
          onPress={async () => {
            setImporting(true);
            try {
              const m = await importPdf();
              if (m) added(m);
            } catch (e) {
              fail(e);
            } finally {
              setImporting(false);
            }
          }}
        />
        <View style={{ height: 1, backgroundColor: colors.outlineVariant }} />
        <Text variant="label" color="onSurfaceVariant">
          {t('pdf.fromLink')}
        </Text>
        <TextInput value={name} onChangeText={setName} placeholder={t('pdf.namePlaceholder')} placeholderTextColor={colors.onSurfaceVariant} style={inputStyle} accessibilityLabel={t('pdf.namePlaceholder')} />
        <TextInput
          value={url}
          onChangeText={setUrl}
          placeholder="https://…/mushaf.pdf"
          placeholderTextColor={colors.onSurfaceVariant}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={inputStyle}
          accessibilityLabel={t('pdf.linkLabel')}
        />
        {progress != null ? (
          <View style={{ gap: spacing.xs }}>
            <ProgressBar progress={progress < 0 ? 0.05 : progress} />
            <Row justify="space-between">
              <Text variant="caption" color="onSurfaceVariant">
                {progress < 0 ? t('pdf.downloading') : t('pdf.downloadingPct', { pct: Math.round(progress * 100) })}
              </Text>
              <Chip compact icon="close" label={t('common.cancel')} onPress={() => abort.current?.abort()} />
            </Row>
          </View>
        ) : (
          <Button label={t('pdf.download')} icon="download" variant="tonal" disabled={!/^https:\/\/\S+$/i.test(url.trim())} onPress={() => void download(url, name || t('pdf.defaultName'))} />
        )}
        {sources.length ? (
          <View style={{ gap: spacing.sm }}>
            <Text variant="label" color="onSurfaceVariant">
              {t('pdf.suggested')}
            </Text>
            <Row gap={8} wrap>
              {sources.map((src) => (
                <Chip key={src.url} icon="download" label={src.name} onPress={() => progress == null && void download(src.url, src.name)} />
              ))}
            </Row>
          </View>
        ) : null}
      </Card>
      <Text variant="caption" color="onSurfaceVariant">
        {t('pdf.rightsNote')}
      </Text>
    </Screen>
  );
}
