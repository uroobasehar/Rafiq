import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuranText, StarNumber, TranslationText } from '@/components/islamic';
import { Header, TAB_BAR_SPACE } from '@/components/Screen';
import { Badge, Card, Chip, EmptyState, HeroCard, Icon, IconButton, ProgressBar, Row, Segmented, Text } from '@/components/ui';
import {
  deleteBookmark,
  getBookmarks,
  getJuzList,
  getAyah,
  getKhatmProgress,
  getSurahs,
  searchQuran,
  TOTAL_PAGES,
  type Bookmark,
  type Juz,
  type SearchResult,
  type Surah,
} from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { effectiveTranslation, useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

type Tab = 'surah' | 'juz' | 'bookmarks';

export default function QuranScreen() {
  const { t, lang } = useT();
  const { colors, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('surah');
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ q: string; rows: SearchResult[] } | null>(null);
  const trimmed = query.trim();
  const searchActive = trimmed.length >= 2;
  // Previous rows stay visible (stale-while-searching) until the new query settles.
  const results = searchActive && found ? found.rows : null;
  const searching = searchActive && found?.q !== trimmed;
  const lastRead = useSettings((s) => s.lastRead);
  const mode = useSettings((s) => s.mushafMode);
  const translation = effectiveTranslation(useSettings((s) => s.translation), lang);

  const surahs = useAsync(getSurahs, []);
  const juz = useAsync(getJuzList, []);
  const bookmarks = useAsync(getBookmarks, []);
  const layout = useSettings((s) => s.mushafLayout);
  const khatm = useAsync(() => getKhatmProgress(layout), [layout]);
  const totalPages = khatm.data?.layoutPages ?? TOTAL_PAGES;
  const openLastRead = async () => {
    if (!lastRead) return router.push({ pathname: '/mushaf', params: { page: '1' } });
    const a = layout === 16 ? await getAyah(lastRead.surah, lastRead.ayah) : null;
    router.push({ pathname: '/mushaf', params: { page: String(a ? a.page16 : lastRead.page) } });
  };

  useEffect(() => {
    if (!searchActive) return;
    let alive = true;
    const id = setTimeout(() => {
      searchQuran(trimmed)
        .then((rows) => alive && setFound({ q: trimmed, rows }))
        .catch(() => alive && setFound({ q: trimmed, rows: [] }));
    }, 280);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [trimmed, searchActive]);

  const filteredSurahs = useMemo(() => {
    const list = surahs.data ?? [];
    const q = query.trim().toLowerCase();
    if (!q || results) return list;
    return list.filter((s) => s.nameTranslit.toLowerCase().includes(q) || s.nameAr.includes(q) || String(s.id) === q);
  }, [surahs.data, query, results]);

  const openSurah = (s: Surah) => {
    if (mode === 'page') router.push({ pathname: '/mushaf', params: { page: String(layout === 16 ? s.startPage16 : s.startPage) } });
    else router.push(`/quran/${s.id}`);
  };

  const header = (
    <View style={{ gap: spacing.md, paddingBottom: spacing.md }}>
      <HeroCard compact>
        <Row justify="space-between" align="flex-start">
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="overline" color={colors.goldSoft}>
              {t('quran.continue')}
            </Text>
            <Text variant="title" color="onHero" numberOfLines={1}>
              {lastRead ? `${surahs.data?.[lastRead.surah - 1]?.nameTranslit ?? ''} · ${lastRead.surah}:${lastRead.ayah}` : t('quran.startReading')}
            </Text>
            <Text variant="caption" color="onHeroMuted">
              {t('quran.khatmProgress', { read: khatm.data?.pagesRead ?? 0, total: totalPages })}
            </Text>
          </View>
          <IconButton
            icon="play"
            variant="onHero"
            label={t('quran.continue')}
            onPress={() => void openLastRead()}
          />
        </Row>
        <View style={{ marginTop: spacing.md }}>
          <ProgressBar progress={(khatm.data?.pagesRead ?? 0) / totalPages} color={colors.goldSoft} track="rgba(255,255,255,0.18)" height={6} />
        </View>
        {(khatm.data?.khatms ?? 0) > 0 ? (
          <Text variant="caption" color={colors.goldSoft} style={{ marginTop: 6 }}>
            {t('quran.khatmsCompleted', { count: khatm.data?.khatms ?? 0 })}
          </Text>
        ) : null}
      </HeroCard>

      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceContainer, borderRadius: radius.pill, paddingHorizontal: spacing.lg, height: 48, gap: 8 }}>
        <Icon name="magnify" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('quran.searchPlaceholder')}
          placeholderTextColor={colors.onSurfaceVariant}
          accessibilityLabel={t('quran.searchPlaceholder')}
          returnKeyType="search"
          style={{ flex: 1, color: colors.onSurface, fontFamily: font('regular'), fontSize: 15, textAlign: lang === 'en' ? 'left' : 'right' }}
        />
        {query ? <IconButton icon="close-circle" size={32} label={t('common.clear')} onPress={() => setQuery('')} /> : null}
      </View>

      {!results ? (
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'surah', label: t('quran.surahs') },
            { value: 'juz', label: t('quran.juz') },
            { value: 'bookmarks', label: t('quran.bookmarks') },
          ]}
        />
      ) : (
        <Text variant="label" color="onSurfaceVariant">
          {searching ? t('common.searching') : t('quran.resultsCount', { count: results.length })}
        </Text>
      )}
    </View>
  );

  const renderSurah = ({ item }: { item: Surah }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${item.id}. ${item.nameTranslit}, ${item.meaningEn}, ${t('quran.ayahCount', { count: item.ayahCount })}`}
      onPress={() => openSurah(item)}
      onLongPress={() => router.push(`/quran/${item.id}`)}
      android_ripple={{ color: colors.primary + '1A' }}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 14 }}
    >
      <StarNumber n={item.id} size={42} />
      <View style={{ flex: 1 }}>
        <Text variant="subtitle" script="latin" align={lang === 'en' ? 'left' : 'right'}>
          {item.nameTranslit}
        </Text>
        <Text variant="caption" color="onSurfaceVariant">
          {`${lang === 'ur' ? item.meaningUr : item.meaningEn} · ${t(`quran.${item.revelation}`)} · ${t('quran.ayahCount', { count: item.ayahCount })}`}
        </Text>
      </View>
      <Text script="arabic" weight="bold" size={20} color="primary">
        {item.nameAr}
      </Text>
    </Pressable>
  );

  const renderJuz = ({ item }: { item: Juz }) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: '/mushaf', params: { page: String(layout === 16 ? item.startPage16 : item.startPage) } })}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 14 }}
    >
      <StarNumber n={item.id} size={42} filled />
      <View style={{ flex: 1 }}>
        <Text variant="subtitle">{t('quran.juzN', { n: item.id })}</Text>
        <Text variant="caption" color="onSurfaceVariant">
          {`${surahs.data?.[item.firstSurah - 1]?.nameTranslit ?? ''} ${item.firstSurah}:${item.firstAyah} · ${t('quran.pageN', { n: layout === 16 ? item.startPage16 : item.startPage })}`}
        </Text>
      </View>
      <QuranText size={18} style={{ maxWidth: 140 }}>
        {item.titleAr}
      </QuranText>
    </Pressable>
  );

  const renderBookmark = ({ item }: { item: Bookmark }) => (
    <Card variant="filled" style={{ marginBottom: spacing.sm }} onPress={() => router.push(`/quran/${item.surah}?ayah=${item.ayah}`)}>
      <Row gap={12}>
        <Icon name="bookmark" color="secondary" />
        <View style={{ flex: 1 }}>
          <Text variant="subtitle">{`${surahs.data?.[item.surah - 1]?.nameTranslit ?? ''} ${item.surah}:${item.ayah}`}</Text>
          <Text variant="caption" color="onSurfaceVariant">
            {item.note || t('quran.pageN', { n: item.page })}
          </Text>
        </View>
        <IconButton
          icon="trash-can-outline"
          label={t('common.delete')}
          onPress={() => {
            void deleteBookmark(item.id).then(bumpData);
          }}
        />
      </Row>
    </Card>
  );

  const renderResult = ({ item }: { item: SearchResult }) => (
    <Card variant="filled" style={{ marginBottom: spacing.sm }} onPress={() => router.push(`/quran/${item.surah}?ayah=${item.ayah}`)}>
      <Badge label={`${item.surahName} ${item.surah}:${item.ayah}`} />
      <QuranText size={21} style={{ marginTop: 6 }}>
        {item.text}
      </QuranText>
      {translation !== 'none' ? (
        <TranslationText lang={translation} numberOfLines={3}>
          {translation === 'ur' ? item.ur : item.en}
        </TranslationText>
      ) : null}
    </Card>
  );

  const contentStyle = { paddingHorizontal: spacing.lg, paddingBottom: TAB_BAR_SPACE + insets.bottom };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <Header
        title={t('quran.title')}
        actions={
          <>
            <Chip compact icon="head-heart-outline" label={t('hifz.short')} onPress={() => router.push('/hifz')} />
            <IconButton icon="cog-outline" label={t('settings.quran')} onPress={() => router.push('/settings/quran')} />
          </>
        }
      />
      {results ? (
        <FlatList data={results} keyExtractor={(r) => String(r.id)} renderItem={renderResult} ListHeaderComponent={header} contentContainerStyle={contentStyle} keyboardShouldPersistTaps="handled" ListEmptyComponent={!searching ? <EmptyState icon="text-search" title={t('quran.noResults')} /> : undefined} />
      ) : tab === 'surah' ? (
        <FlatList
          data={filteredSurahs}
          keyExtractor={(s) => String(s.id)}
          renderItem={renderSurah}
          ListHeaderComponent={header}
          contentContainerStyle={contentStyle}
          ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginStart: 56 }} />}
          initialNumToRender={14}
          keyboardShouldPersistTaps="handled"
        />
      ) : tab === 'juz' ? (
        <FlatList data={juz.data ?? []} keyExtractor={(j) => String(j.id)} renderItem={renderJuz} ListHeaderComponent={header} contentContainerStyle={contentStyle} ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: colors.outlineVariant, marginStart: 56 }} />} />
      ) : (
        <FlatList
          data={bookmarks.data ?? []}
          keyExtractor={(b) => String(b.id)}
          renderItem={renderBookmark}
          ListHeaderComponent={header}
          contentContainerStyle={contentStyle}
          ListEmptyComponent={<EmptyState icon="bookmark-outline" title={t('quran.noBookmarks')} message={t('quran.noBookmarksHint')} />}
        />
      )}
    </View>
  );
}
