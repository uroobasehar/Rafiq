import * as Clipboard from 'expo-clipboard';
import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Text as RNText, View, type ListViewToken } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AudioBar } from '@/components/AudioBar';
import { ReaderPrefs } from '@/components/ReaderPrefs';
import { ayahShareText, BISMILLAH, markerLabel, QuranText, shareText, StarNumber, TranslationText } from '@/components/islamic';
import { SurahTitleCard } from '@/components/MushafFrame';
import { Header } from '@/components/Screen';
import { LangToggle } from '@/components/ScriptureCard';
import { useTajweed } from '@/components/Tajweed';
import { toast } from '@/components/Toaster';
import { Badge, Card, Chip, IconButton, Row, Sheet, Text } from '@/components/ui';
import { inkRoomStyle } from '@/components/ui/Text';
import { markerStyleFor, startMarkers } from '@/core/mushafMarkers';
import { toDateKey } from '@/core/time';
import { getAyahsBySurah, getBookmarkedAyahs, getSurah, pageIn, toggleBookmark, type Ayah } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { isSurahDownloaded, playSurah, queueDownloads, useAudio, useDownloadQueue } from '@/services/quranAudio';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { adaptQuranText, ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { recordPageRead, recordSurahRead } from '@/viewmodels/actions';
import { useAsync } from '@/viewmodels/common';

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function SurahReader() {
  const params = useLocalSearchParams<{ surah: string; ayah?: string }>();
  const surahNo = Math.min(114, Math.max(1, Number(params.surah) || 1));
  const startAyah = Number(params.ayah) || 1;
  const { t, lang } = useT();
  const { colors } = useTheme();
  const quranFont = useSettings((s) => s.quranFont);
  const insets = useSafeAreaInsets();
  const settings = useSettings();
  const translation = effectiveTranslation(settings.translation, lang);
  const audio = useAudio();
  const listRef = useRef<FlatList<Ayah>>(null);
  const [bookmarks, setBookmarks] = useState<Set<number>>(new Set());
  const [prefs, setPrefs] = useState(false);
  const queued = useDownloadQueue((q) => q.queue.includes(surahNo) && q.reciter === settings.reciter);
  const downloading = queued || audio.downloading?.surah === surahNo;
  const [check, setCheck] = useState<number | null>(null);
  const topAyah = useRef(startAyah);

  const surah = useAsync(() => getSurah(surahNo), [surahNo]);
  const ayahs = useAsync(() => getAyahsBySurah(surahNo), [surahNo]);
  const tajweed = useTajweed(ayahs.data?.[0]?.id, ayahs.data?.[ayahs.data.length - 1]?.id);
  useEffect(() => {
    void getBookmarkedAyahs(surahNo).then(setBookmarks);
  }, [surahNo]);

  const playingHere = audio.surah === surahNo;
  const playingAyah = playingHere ? audio.ayahs[audio.index]?.ayah : null;

  // Follow the reciter.
  useEffect(() => {
    if (!playingAyah || !settings.audioAutoScroll || !ayahs.data) return;
    const idx = ayahs.data.findIndex((a) => a.ayah === playingAyah);
    if (idx >= 0) listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.2 });
  }, [playingAyah, settings.audioAutoScroll, ayahs.data]);

  // Jump to the requested ayah once loaded.
  useEffect(() => {
    if (!ayahs.data || startAyah <= 1) return;
    const idx = ayahs.data.findIndex((a) => a.ayah === startAyah);
    if (idx > 0) setTimeout(() => listRef.current?.scrollToIndex({ index: idx, animated: false, viewPosition: 0.1 }), 350);
  }, [ayahs.data, startAyah]);

  // Reading progress: a page counts once its verses stay on screen for a moment.
  const seen = useRef(new Map<number, number>());
  const lastAyahRef = useRef(0);
  const completedRef = useRef(false);
  const openedAt = useRef(0);
  useEffect(() => {
    lastAyahRef.current = surah.data?.ayahCount ?? 0;
    completedRef.current = false;
    openedAt.current = Date.now();
  }, [surah.data?.ayahCount]);
  // Stable identity: FlatList does not allow changing onViewableItemsChanged on the fly.
  const onViewable = useCallback(({ viewableItems: tokens }: { viewableItems: ListViewToken[] }) => {
    const viewableItems = tokens as (ListViewToken & { item: Ayah | undefined })[];
    const now = Date.now();
    const first = viewableItems[0]?.item;
    if (first) topAyah.current = first.ayah;
    if (first) {
      useSettings.getState().set({ lastRead: { surah: first.surah, ayah: first.ayah, page: first.page, at: now } });
    }
    const { mushafLayout, location } = useSettings.getState();
    const layout = mushafLayout === 16 ? 16 : 15;
    const today = toDateKey(new Date(), location?.timeZone);
    for (const v of viewableItems) {
      if (!v.item) continue;
      const page = pageIn(v.item, layout);
      const since = seen.current.get(page);
      if (!since) seen.current.set(page, now);
      else if (since > 0 && now - since > 4000) {
        seen.current.set(page, -1);
        void recordPageRead(page, today, layout);
      }
      // Reaching the last verse after reading for a while completes the surah (planner goals like Yasin / al-Mulk).
      if (v.item.ayah === lastAyahRef.current && !completedRef.current && now - openedAt.current > Math.min(60000, lastAyahRef.current * 1500)) {
        completedRef.current = true;
        void recordSurahRead(v.item.surah, today);
      }
    }
  }, []);

  const onToggleBookmark = useCallback(async (a: Ayah) => {
    const added = await toggleBookmark(a.surah, a.ayah, a.page);
    setBookmarks((prev) => {
      const n = new Set(prev);
      if (added) n.add(a.ayah);
      else n.delete(a.ayah);
      return n;
    });
    toast(added ? t('quran.bookmarked') : t('quran.unbookmarked'), added ? 'bookmark-check' : 'bookmark-remove');
  }, [t]);

  const name = surah.data?.nameTranslit ?? '';
  const trText = (a: Ayah) => (translation === 'ur' ? a.ur : translation === 'en' ? a.en : null);

  const header = useMemo(
    () =>
      surah.data ? (
        <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
          <SurahTitleCard
            id={`reader-${surahNo}`}
            surah={surahNo}
            nameAr={surah.data.nameAr}
            ayahCount={surah.data.ayahCount}
            rukuCount={surah.data.rukuCount}
            revelation={surah.data.revelation}
            height={58}
            // As printed: the Bismillah in the band's centre, except al-Fatihah (it is verse 1), at-Tawbah (none)
            // and al-Baqarah, whose Bismillah follows on its own line.
            bismillah={
              surahNo !== 1 && surahNo !== 9 && surahNo !== 2
                ? (size: number, lh: number) => (
                    <RNText allowFontScaling={false} numberOfLines={1} style={{ fontFamily: settings.quranFont === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri, fontSize: size, lineHeight: lh, color: colors.onSurface, textAlign: 'center', ...inkRoomStyle(settings.quranFont === 'hafs' ? 'hafs' : 'amiri', size, lh) }}>
                      {adaptQuranText(BISMILLAH, settings.quranFont)}
                    </RNText>
                  )
                : null
            }
            // Close to the verse size, as large as the band allows (Amiri's marks reach further below the line).
            bismillahSize={Math.min(settings.quranFont === 'hafs' ? 26 : 22, settings.arabicSize)}
          />
          {surahNo === 2 ? (
            <QuranText center>{BISMILLAH}</QuranText>
          ) : null}
          <Row gap={8} wrap justify="center">
            <Chip icon="play-circle-outline" label={t('audio.playSurah')} onPress={() => void playSurah(surahNo, 1)} />
            <Chip
              icon="book-open-page-variant-outline"
              label={t('quran.mushafView')}
              onPress={() => router.replace({ pathname: '/mushaf', params: { page: String(ayahs.data?.[0] ? pageIn(ayahs.data[0], settings.mushafLayout) : surah.data!.startPage) } })}
            />
            <Chip icon="book-open-outline" label={t('tafsir.introChip')} onPress={() => router.push({ pathname: '/tafsir/[surah]', params: { surah: String(surahNo) } })} />
            {isSurahDownloaded(settings.reciter, surahNo, surah.data.ayahCount) ? (
              <Chip icon="check-circle-outline" label={t('audio.offline')} selected />
            ) : (
              <Chip
                icon={downloading ? 'progress-download' : 'download-outline'}
                label={downloading ? (audio.downloading?.surah === surahNo ? `${audio.downloading.done}/${audio.downloading.total}` : t('offlineAudio.queued')) : t('audio.download')}
                onPress={() => {
                  if (downloading) return;
                  void queueDownloads([surahNo]);
                  toast(t('offlineAudio.started'), 'download');
                }}
              />
            )}
          </Row>
        </View>
      ) : null,
    [surah.data, surahNo, settings.reciter, settings.mushafLayout, settings.quranFont, settings.arabicSize, ayahs.data, colors.onSurface, t, downloading, audio.downloading],
  );

  const renderItem = ({ item }: { item: Ayah }) => {
    const active = playingAyah === item.ayah;
    const marked = bookmarks.has(item.ayah);
    const tr = trText(item);
    const badges = startMarkers(item, markerStyleFor(settings.mushafLayout === 16 ? 16 : 15));
    return (
      <Card
        variant={active ? 'gold' : 'elevated'}
        style={{ marginBottom: spacing.md, borderColor: active ? colors.gold : colors.outlineVariant, borderWidth: active ? 1.5 : 0 }}
        accessibilityLabel={`${t('quran.ayahN', { n: item.ayah })}. ${tr ?? ''}`}
      >
        <Row justify="space-between" style={{ marginBottom: spacing.xs }}>
          <StarNumber n={item.ayah} size={32} filled={active} />
          <Row gap={0}>
            <IconButton icon={active && audio.playing ? 'pause-circle-outline' : 'play-circle-outline'} size={34} label={t('audio.playFrom', { n: item.ayah })} onPress={() => void playSurah(surahNo, item.ayah)} />
            <IconButton icon={marked ? 'bookmark' : 'bookmark-outline'} size={34} color={marked ? colors.gold : undefined} label={t('quran.bookmark')} onPress={() => void onToggleBookmark(item)} />
            <IconButton
              icon="book-open-outline"
              size={34}
              label={t('tafsir.open')}
              onPress={() => router.push({ pathname: '/tafsir/[surah]', params: { surah: String(item.surah), ayah: String(item.ayah) } })}
            />
            <IconButton icon="image-outline" size={34} label={t('shareImage.title')} onPress={() => router.push({ pathname: '/share-ayah', params: { surah: String(item.surah), ayah: String(item.ayah) } })} />
            <IconButton icon="share-variant-outline" size={34} label={t('common.share')} onPress={() => void shareText(ayahShareText(item.text, tr, name, item.surah, item.ayah))} />
            <IconButton
              icon="content-copy"
              size={34}
              label={t('common.copy')}
              onPress={() => {
                void Clipboard.setStringAsync(ayahShareText(item.text, tr, name, item.surah, item.ayah));
                toast(t('common.copied'), 'content-copy');
              }}
            />
          </Row>
        </Row>
        {item.sajda || badges.length ? (
          <Row gap={6} wrap style={{ marginBottom: spacing.xs }}>
            {item.sajda ? <Badge icon="arrow-down-bold-circle-outline" tone="warning" label={t('quran.sajda')} /> : null}
            {badges.map((m) => (
              <Badge key={m.kind} tone="neutral" label={markerLabel(m, t)} />
            ))}
          </Row>
        ) : null}
        <QuranText tajweed={tajweed} ayahId={item.id}>{`${item.text} ${ayahEndMarker(item.ayah, quranFont)}`}</QuranText>
        {item.rukuEnd ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs }} accessible>
            <Text script="arabic" size={16} color="secondary">
              ع
            </Text>
            <Text variant="caption" color="secondary">
              {markerLabel({ kind: 'ruku', no: item.rukuNo, len: item.rukuLen, inJuz: item.rukuJuz, ayahId: item.id }, t)}
            </Text>
          </View>
        ) : null}
        {tr ? (
          <TranslationText lang={translation as 'en' | 'ur'} style={{ marginTop: spacing.sm }}>
            {tr}
          </TranslationText>
        ) : null}
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {settings.keepScreenOn ? <KeepAwake /> : null}
      <Header
        back
        title={name}
        subtitle={lang === 'ur' ? surah.data?.meaningUr : surah.data?.meaningEn}
        actions={
          <>
            <LangToggle value={translation === 'none' ? null : translation} onChange={(v) => settings.set({ translation: v })} />
            <IconButton icon="microphone-message" label={t('readCheck.title')} onPress={() => setCheck(topAyah.current)} />
            <IconButton icon="format-size" label={t('quran.displaySettings')} onPress={() => setPrefs(true)} />
          </>
        }
      />
      <FlatList
        ref={listRef}
        data={ayahs.data ?? []}
        keyExtractor={(a) => String(a.id)}
        renderItem={renderItem}
        ListHeaderComponent={header ?? undefined}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + 120 }}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60, minimumViewTime: 600 }}
        onScrollToIndexFailed={(info) => setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: false }), 250)}
        initialNumToRender={8}
        windowSize={9}
        removeClippedSubviews
        ListFooterComponent={
          <Row justify="center" gap={8} wrap style={{ paddingVertical: spacing.lg }}>
            <Chip
              icon="check-circle-outline"
              label={t('planner.markSurahRead')}
              onPress={() => {
                completedRef.current = true;
                void recordSurahRead(surahNo, toDateKey(new Date(), settings.location?.timeZone)).then(() => toast(t('planner.surahMarked', { surah: name }), 'check'));
              }}
            />
            {surahNo < 114 ? <Chip icon="arrow-right" label={t('quran.nextSurah')} onPress={() => router.replace(`/quran/${surahNo + 1}`)} /> : null}
          </Row>
        }
      />
      <AudioBar bottomInset={insets.bottom} />
      <ReaderPrefs visible={prefs} onClose={() => setPrefs(false)} />
      <Sheet visible={check != null} onClose={() => setCheck(null)} title={t('readCheck.title')}>
        {ayahs.data?.length && check != null ? (
          <View style={{ gap: spacing.md }}>
            <Text variant="body">{t('readCheck.intro')}</Text>
            <Text variant="label" color="onSurfaceVariant">
              {t('readCheck.fromAyah', { n: Math.min(check, ayahs.data.length) })}
            </Text>
            <Row gap={8} wrap>
              {checkRanges(ayahs.data, Math.min(check, ayahs.data.length)).map((r) => (
                <Chip
                  key={r.key}
                  icon={r.icon}
                  label={t(`readCheck.range.${r.key}`, { from: r.from.ayah, to: r.to.ayah })}
                  onPress={() => {
                    setCheck(null);
                    router.push({ pathname: '/hifz/test', params: { kind: 'read', first: String(r.from.id), last: String(r.to.id) } });
                  }}
                />
              ))}
            </Row>
            <Text variant="caption" color="onSurfaceVariant">
              {t('readCheck.tajweedNote')}
            </Text>
          </View>
        ) : null}
      </Sheet>
    </View>
  );
}

/** Portions offered for a reading check, starting at the verse at the top of the screen. */
function checkRanges(list: Ayah[], fromAyah: number): { key: 'verse' | 'five' | 'ruku' | 'surah'; icon: 'numeric-1-circle-outline' | 'numeric-5-circle-outline' | 'format-list-numbered-rtl' | 'book-open-variant'; from: Ayah; to: Ayah }[] {
  const i = Math.max(0, fromAyah - 1);
  const from = list[i];
  const rukuEnd = list.slice(i).find((a) => a.rukuEnd) ?? list[list.length - 1];
  const out: ReturnType<typeof checkRanges> = [{ key: 'verse', icon: 'numeric-1-circle-outline', from, to: from }];
  if (i + 1 < list.length) out.push({ key: 'five', icon: 'numeric-5-circle-outline', from, to: list[Math.min(list.length - 1, i + 4)] });
  if (rukuEnd.ayah > from.ayah && rukuEnd.ayah !== list[Math.min(list.length - 1, i + 4)].ayah) out.push({ key: 'ruku', icon: 'format-list-numbered-rtl', from, to: rukuEnd });
  if (list[list.length - 1].ayah - from.ayah <= 120 && list.length - 1 > i) out.push({ key: 'surah', icon: 'book-open-variant', from, to: list[list.length - 1] });
  return out;
}
