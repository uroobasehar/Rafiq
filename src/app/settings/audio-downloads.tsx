import React, { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Button, Card, Chip, EmptyState, Icon, IconButton, ProgressBar, Row, SectionHeader, Text } from '@/components/ui';
import { getReciter, RECITERS } from '@/config/reciters';
import { getSurahs } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { cachedTafsirSurahs, cancelTafsirDownload, downloadAllTafsir, useTafsirDownload, type TafsirLang } from '@/services/tafsir';
import { cancelSurahDownload, deleteReciterAudio, deleteSurahAudio, downloadedSurahs, queueDownloads, reciterSizeMb, useAudio, useDownloadQueue } from '@/services/quranAudio';
import { useSettings } from '@/stores/settingsStore';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { useAsync } from '@/viewmodels/common';

const JUZ_AMMA = Array.from({ length: 37 }, (_, i) => 78 + i);
const POPULAR = [1, 18, 36, 55, 56, 67];
const ALL = Array.from({ length: 114 }, (_, i) => i + 1);

/** Tafheem-ul-Quran for offline reading: everything in one download per language. */
function TafsirDownloads() {
  const { t } = useT();
  const { colors } = useTheme();
  const pref = useSettings((s) => s.tafsirLang);
  const appLang = useSettings((s) => s.language);
  const [lang, setLang] = useState<TafsirLang>(pref === 'auto' ? (appLang === 'ur' ? 'ur' : 'en') : pref);
  const surahs = useAsync(getSurahs, []);
  const st = useTafsirDownload();
  const have = useAsync(() => cachedTafsirSurahs(lang), [lang, st.done, st.running]);
  const count = have.data?.size ?? 0;
  const running = st.running && st.lang === lang;
  return (
    <Card style={{ gap: spacing.sm }}>
      <Row gap={8}>
        <Chip label={t('tafsir.urdu')} selected={lang === 'ur'} onPress={() => setLang('ur')} />
        <Chip label={t('tafsir.english')} selected={lang === 'en'} onPress={() => setLang('en')} />
      </Row>
      <Text variant="subtitle">{t('offlineAudio.tafsirStatus', { done: running ? st.done : count, total: 114 })}</Text>
      <ProgressBar progress={(running ? st.done : count) / 114} color={colors.secondary} />
      {running ? (
        <Row justify="space-between">
          <Text variant="caption" color="onSurfaceVariant">
            {t('offlineAudio.tafsirRunning')}
          </Text>
          <Chip compact icon="close" label={t('common.cancel')} onPress={cancelTafsirDownload} />
        </Row>
      ) : count < 114 ? (
        <Button
          label={count ? t('offlineAudio.tafsirResume') : t('offlineAudio.tafsirDownload')}
          icon="download"
          variant="tonal"
          disabled={!surahs.data || st.running}
          onPress={() => void downloadAllTafsir(lang, (surahs.data ?? []).map((x) => x.ayahCount))}
        />
      ) : (
        <Row gap={8}>
          <Icon name="check-circle" color="success" size={18} />
          <Text variant="bodySmall" color="success">
            {t('offlineAudio.tafsirReady')}
          </Text>
        </Row>
      )}
      {st.failed && !running && st.lang === lang ? (
        <Text variant="caption" color="error">
          {t('offlineAudio.tafsirFailed')}
        </Text>
      ) : null}
    </Card>
  );
}

/** Download recitations while online, to listen without internet: per surah, popular sets or the whole Quran. */
export default function AudioDownloads() {
  const { t, lang } = useT();
  const { colors } = useTheme();
  const selected = useSettings((s) => s.reciter);
  const setSettings = useSettings((s) => s.set);
  const [reciter, setReciter] = useState(selected);
  const surahs = useAsync(getSurahs, []);
  const active = useAudio((a) => a.downloading);
  const q = useDownloadQueue();
  // Re-read the files whenever a surah finishes or the reciter changes.
  const done = useMemo(() => downloadedSurahs(reciter), [reciter, q.finished, active?.surah, q.queue.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const size = useMemo(() => reciterSizeMb(reciter), [reciter, q.finished, active?.done]); // eslint-disable-line react-hooks/exhaustive-deps
  const [, bump] = useState(0);
  const busy = q.queue.length > 0 && q.reciter === reciter;
  const r = getReciter(reciter);

  if (Platform.OS === 'web') {
    return (
      <Screen back title={t('offlineAudio.hubTitle')}>
        <EmptyState icon="cellphone" title={t('offlineAudio.phoneOnly')} />
      </Screen>
    );
  }

  const start = (list: number[]) => {
    void queueDownloads(list, reciter);
    toast(t('offlineAudio.started'), 'download');
  };

  return (
    <Screen back title={t('offlineAudio.hubTitle')} subtitle={t('offlineAudio.hubSubtitle')}>
      <Card style={{ gap: spacing.sm }}>
        <Row gap={10}>
          <Icon name="check-decagram" color="success" />
          <Text variant="bodySmall" style={{ flex: 1 }}>
            {t('offlineAudio.alwaysOffline')}
          </Text>
        </Row>
      </Card>

      <SectionHeader title={t('offlineAudio.tafsirTitle')} />
      <TafsirDownloads />

      <SectionHeader title={t('offlineAudio.title')} />
      <Text variant="label" color="onSurfaceVariant">
        {t('settings.reciter')}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
        {RECITERS.map((x) => (
          <Chip key={x.id} label={lang === 'en' ? x.name : x.nameAr} selected={reciter === x.id} onPress={() => setReciter(x.id)} />
        ))}
      </ScrollView>
      {reciter !== selected ? (
        <Button label={t('offlineAudio.useReciter', { name: lang === 'en' ? r.name : r.nameAr })} icon="account-voice" variant="text" size="sm" onPress={() => setSettings({ reciter })} />
      ) : null}

      <Card style={{ gap: spacing.sm }}>
        <Row gap={12}>
          <Icon name="download-circle-outline" color="primary" size={30} />
          <View style={{ flex: 1 }}>
            <Text variant="subtitle">{t('offlineAudio.status', { done: done.size, total: 114 })}</Text>
            <Text variant="caption" color="onSurfaceVariant">
              {t('offlineAudio.space', { mb: size })}
            </Text>
          </View>
          {size > 0 ? (
            <IconButton
              icon="trash-can-outline"
              label={t('offlineAudio.deleteAll')}
              onPress={() =>
                Alert.alert(t('offlineAudio.deleteAll'), t('offlineAudio.deleteAllConfirm', { name: lang === 'en' ? r.name : r.nameAr }), [
                  { text: t('common.cancel'), style: 'cancel' },
                  {
                    text: t('common.delete'),
                    style: 'destructive',
                    onPress: () => {
                      if (q.reciter === reciter) cancelSurahDownload();
                      deleteReciterAudio(reciter);
                      bump((n) => n + 1);
                    },
                  },
                ])
              }
            />
          ) : null}
        </Row>
        <ProgressBar progress={done.size / 114} />
        {busy ? (
          <View style={{ gap: 6, backgroundColor: colors.surfaceContainer, borderRadius: radius.md, padding: spacing.md }}>
            <Text variant="bodySmall" weight="semibold">
              {active ? t('offlineAudio.downloadingSurah', { surah: surahs.data?.[active.surah - 1]?.nameTranslit ?? active.surah, done: active.done, total: active.total }) : t('offlineAudio.preparing')}
            </Text>
            {active ? <ProgressBar progress={active.total ? active.done / active.total : 0} height={6} /> : null}
            <Row justify="space-between">
              <Text variant="caption" color="onSurfaceVariant">
                {t('offlineAudio.queue', { count: q.queue.length })}
              </Text>
              <Chip compact icon="close" label={t('common.cancel')} onPress={cancelSurahDownload} />
            </Row>
          </View>
        ) : null}
        {q.failed.length && q.reciter === reciter ? (
          <Text variant="caption" color="error">
            {t('offlineAudio.failed', { count: q.failed.length })}
          </Text>
        ) : null}
        <Row gap={8} wrap>
          <Chip icon="star-outline" label={t('offlineAudio.popular')} onPress={() => start(POPULAR)} />
          <Chip icon="book-open-variant" label={t('offlineAudio.juzAmma')} onPress={() => start(JUZ_AMMA)} />
          <Chip
            icon="download-multiple"
            label={t('offlineAudio.all')}
            onPress={() =>
              Alert.alert(t('offlineAudio.all'), t('offlineAudio.allConfirm'), [
                { text: t('common.cancel'), style: 'cancel' },
                { text: t('offlineAudio.download'), onPress: () => start(ALL) },
              ])
            }
          />
        </Row>
        <Text variant="caption" color="onSurfaceVariant">
          {t('offlineAudio.note')}
        </Text>
      </Card>

      <SectionHeader title={t('quran.surahs')} />
      <Card padding={0}>
        {(surahs.data ?? []).map((s, i) => {
          const have = done.has(s.id);
          const now = active?.surah === s.id && q.reciter === reciter;
          const waiting = !now && q.reciter === reciter && q.queue.includes(s.id);
          return (
            <View key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: colors.outlineVariant }}>
              <Row gap={10} style={{ paddingHorizontal: spacing.lg, paddingVertical: 8 }}>
                <Text variant="caption" color="onSurfaceVariant" script="latin" style={{ width: 26 }}>
                  {s.id}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text variant="bodySmall" weight="semibold" numberOfLines={1}>
                    {lang === 'en' ? s.nameTranslit : `${s.nameAr} · ${s.nameTranslit}`}
                  </Text>
                  <Text variant="caption" color="onSurfaceVariant">
                    {now ? `${active!.done}/${active!.total}` : waiting ? t('offlineAudio.queued') : t('quran.ayahCount', { count: s.ayahCount })}
                  </Text>
                </View>
                {have ? (
                  <Row gap={0}>
                    <Icon name="check-circle" color="success" size={20} />
                    <IconButton
                      icon="trash-can-outline"
                      size={36}
                      label={t('offlineAudio.deleteSurah', { surah: s.nameTranslit })}
                      onPress={() => {
                        deleteSurahAudio(s.id, reciter);
                        bump((n) => n + 1);
                      }}
                    />
                  </Row>
                ) : now || waiting ? (
                  <Icon name="progress-download" color="primary" size={22} />
                ) : (
                  <IconButton icon="download-outline" size={36} variant="tonal" label={t('offlineAudio.downloadSurah', { surah: s.nameTranslit })} onPress={() => start([s.id])} />
                )}
              </Row>
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}
