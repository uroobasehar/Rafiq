import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuranText, StarNumber } from '@/components/islamic';
import { Header } from '@/components/Screen';
import { Button, Card, Chip, EmptyState, IconButton, ProgressBar, Row, Segmented, Text } from '@/components/ui';
import { getAyahsBySurah, getSurah, type Ayah } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { loadSurahIntro, loadSurahTafsir, TafsirError, type TafsirAyah, type TafsirLang } from '@/services/tafsir';
import { effectiveTafsirLang, useSettings } from '@/stores/settingsStore';
import { ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

type Row_ = { arabic: Ayah; tafsir?: TafsirAyah };

export default function TafsirScreen() {
  const params = useLocalSearchParams<{ surah: string; ayah?: string }>();
  const surahNo = Math.min(114, Math.max(1, Number(params.surah) || 1));
  const startAyah = Number(params.ayah) || 0;
  const { t, lang: uiLang } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pref = useSettings((s) => s.tafsirLang);
  const quranFont = useSettings((s) => s.quranFont);
  const [lang, setLang] = useState<TafsirLang>(effectiveTafsirLang(pref, uiLang));
  const [nonce, setNonce] = useState(0);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [showIntro, setShowIntro] = useState(startAyah === 0);
  const listRef = useRef<FlatList<Row_>>(null);

  const surah = useAsync(() => getSurah(surahNo), [surahNo]);
  const arabic = useAsync(() => getAyahsBySurah(surahNo), [surahNo]);
  const tafsir = useAsync(
    async () => {
      const s = await getSurah(surahNo);
      return loadSurahTafsir(lang, surahNo, s?.ayahCount ?? 1, (done, total) => setProgress({ done, total }));
    },
    [lang, surahNo, nonce],
  );
  const intro = useAsync(() => loadSurahIntro(lang, surahNo).catch(() => ''), [lang, surahNo, nonce]);

  const byAyah = new Map((tafsir.data ?? []).map((a) => [a.ayah, a]));
  const rows: Row_[] = (arabic.data ?? []).map((a) => ({ arabic: a, tafsir: byAyah.get(a.ayah) }));
  const rtl = lang === 'ur';
  const errorCode = tafsir.error instanceof TafsirError ? tafsir.error.code : tafsir.error ? 'server' : null;

  useEffect(() => {
    if (!startAyah || !tafsir.data || !arabic.data) return;
    const idx = arabic.data.findIndex((a) => a.ayah === startAyah);
    if (idx > 0) setTimeout(() => listRef.current?.scrollToIndex({ index: idx, animated: false, viewPosition: 0 }), 300);
  }, [startAyah, tafsir.data, arabic.data]);

  const textStyle = {
    writingDirection: rtl ? ('rtl' as const) : ('ltr' as const),
    textAlign: rtl ? ('right' as const) : ('left' as const),
  };

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <Segmented
        value={lang}
        onChange={(v: TafsirLang) => setLang(v)}
        options={[
          { value: 'ur', label: t('tafsir.urdu') },
          { value: 'en', label: t('tafsir.english') },
        ]}
      />
      <Card variant="filled" style={{ gap: spacing.sm }}>
        <Row justify="space-between">
          <Text variant="subtitle" style={{ flex: 1 }}>
            {t('tafsir.introTitle')}
          </Text>
          <IconButton icon={showIntro ? 'chevron-up' : 'chevron-down'} label={t('tafsir.introTitle')} onPress={() => setShowIntro(!showIntro)} />
        </Row>
        {showIntro ? (
          intro.data ? (
            <Text script={rtl ? 'urdu' : 'latin'} size={rtl ? 16 : 15} style={textStyle}>
              {intro.data}
            </Text>
          ) : intro.loading ? (
            <Text variant="bodySmall" color="onSurfaceVariant">
              {t('common.searching')}
            </Text>
          ) : (
            <Text variant="bodySmall" color="onSurfaceVariant">
              {t('tafsir.introUnavailable')}
            </Text>
          )
        ) : null}
      </Card>
      {tafsir.loading && progress && progress.total > 0 ? (
        <Card style={{ gap: spacing.sm }}>
          <Text variant="bodySmall">{t('tafsir.downloading', { done: progress.done, total: progress.total })}</Text>
          <ProgressBar progress={progress.done / progress.total} />
        </Card>
      ) : null}
      {errorCode ? (
        <EmptyState
          icon="wifi-off"
          title={errorCode === 'offline' ? t('tafsir.offlineTitle') : t('tafsir.serverTitle')}
          message={t('tafsir.errorHint')}
          action={t('errors.retry')}
          onAction={() => setNonce((n) => n + 1)}
        />
      ) : null}
      {errorCode ? (
        <Button variant="tonal" icon="download" label={t('offlineAudio.tafsirDownload')} onPress={() => router.push('/settings/audio-downloads')} style={{ alignSelf: 'center' }} />
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <Header
        back
        title={t('tafsir.title')}
        subtitle={surah.data ? `${surah.data.nameTranslit} · ${t('tafsir.byMaududi')}` : undefined}
        actions={<IconButton icon="format-list-text" label={t('quran.listView')} onPress={() => router.replace(`/quran/${surahNo}`)} />}
      />
      <FlatList
        ref={listRef}
        data={tafsir.data ? rows : []}
        keyExtractor={(r) => String(r.arabic.id)}
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + 40 }}
        onScrollToIndexFailed={(info) => setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: false }), 250)}
        initialNumToRender={6}
        windowSize={7}
        renderItem={({ item }) => (
          <Card style={{ marginBottom: spacing.md, gap: spacing.sm }}>
            <Row justify="space-between">
              <StarNumber n={item.arabic.ayah} size={32} />
              <Chip icon="play-outline" compact label={t('quran.ayahN', { n: item.arabic.ayah })} onPress={() => router.push(`/quran/${surahNo}?ayah=${item.arabic.ayah}`)} />
            </Row>
            <QuranText>{`${item.arabic.text} ${ayahEndMarker(item.arabic.ayah, quranFont)}`}</QuranText>
            {item.tafsir ? (
              <>
                <Text script={rtl ? 'urdu' : 'latin'} size={rtl ? 17 : 16} style={textStyle}>
                  {item.tafsir.translation}
                </Text>
                {item.tafsir.notes.length ? (
                  <View style={{ gap: spacing.sm, borderTopWidth: 1, borderTopColor: colors.outlineVariant, paddingTop: spacing.sm }}>
                    {item.tafsir.notes.map((n) => (
                      <Text key={n.n} script={rtl ? 'urdu' : 'latin'} size={rtl ? 15 : 14} color="onSurfaceVariant" style={textStyle}>
                        {`${n.n}. ${n.text}`}
                      </Text>
                    ))}
                  </View>
                ) : null}
              </>
            ) : null}
          </Card>
        )}
        ListFooterComponent={
          tafsir.data ? (
            <View style={{ gap: spacing.sm, paddingVertical: spacing.lg }}>
              <Text variant="caption" color="onSurfaceVariant" align="center">
                {t('tafsir.sourceNote')}
              </Text>
              {surahNo < 114 ? <Button label={t('quran.nextSurah')} variant="tonal" icon="arrow-right" onPress={() => router.replace({ pathname: '/tafsir/[surah]', params: { surah: String(surahNo + 1) } })} /> : null}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}
