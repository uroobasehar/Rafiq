import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { portionLabel } from '@/components/hifz';
import { VerseWords, type VerseWord } from '@/components/RecitationWords';
import { Header } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Badge, Button, Chip, EmptyState, IconButton, Row, Sheet, Text } from '@/components/ui';
import type { HifzKind } from '@/core/hifz';
import { legendRefs, tajweedScheme } from '@/core/tajweed';
import { TAJWEED_RULES } from '@/data/tajweedRules';
import { countStatuses, expectedWords, letterSlips, RecitationTracker, scoreSession, type LetterSlip, type TrackerState, type WordStatus } from '@/core/recitation';
import { toDateKey } from '@/core/time';
import { getRecitationVerses, saveSession, type MistakeType } from '@/data/repositories/hifzRepository';
import { getSurahs, getTajweedRuns } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { downloadOfflineArabic, explainOfflineArabic, listen, offlineArabicInstalled, requestSpeechPermission, speechSupport, type ListenSession, type SpeechProblem } from '@/services/speech';
import { useSettings } from '@/stores/settingsStore';
import { playSurah } from '@/services/quranAudio';
import { adaptQuranText } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

function KeepAwake() {
  useKeepAwake();
  return null;
}

type Mode = 'voice' | 'manual';

/** Seconds since a start time (called from event handlers only). */
const elapsedSeconds = (since: number | null) => (since ? (Date.now() - since) / 1000 : 0);

const EMPTY: TrackerState = { status: [], heard: [], said: [], extras: [], position: 0, endToken: [], counts: { correct: 0, wrong: 0, skipped: 0, extra: 0, reached: 0 } };

/**
 * Recite from memory and see each word marked as you go: the text stays hidden until a word is recited (or shown
 * on demand); wrong words turn red with what was heard, skipped words orange. Without speech recognition (or by
 * choice), a teacher or the reciter taps the words that were wrong.
 */
export default function HifzTestRoute() {
  const params = useLocalSearchParams<{ kind?: string; first: string; last: string }>();
  // A fresh screen for every passage, so nothing (hidden text, results) carries over from the last one.
  return <HifzTest key={`${params.kind}-${params.first}-${params.last}`} />;
}

function HifzTest() {
  const params = useLocalSearchParams<{ kind?: string; first: string; last: string }>();
  const kind = (['sabaq', 'sabqi', 'manzil', 'test', 'read'].includes(params.kind ?? '') ? params.kind : 'test') as HifzKind | 'read';
  /** Reading check: the text stays visible and nothing is saved to the hifz record. */
  const isRead = kind === 'read';
  const first = Number(params.first) || 1;
  const last = Math.max(first, Number(params.last) || first);
  const { t, lang } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const plan = useSettings((s) => s.hifz);
  const font = useSettings((s) => s.quranFont);
  const arabicSize = useSettings((s) => s.arabicSize);
  const tz = useSettings((s) => s.location?.timeZone);
  const support = useMemo(() => speechSupport(), []);
  const [mode, setMode] = useState<Mode>(support.available ? 'voice' : 'manual');
  const [hidden, setHidden] = useState(isRead ? false : plan.hideText);
  const [state, setState] = useState<TrackerState>(EMPTY);
  const [listening, setListening] = useState<'idle' | 'starting' | 'listening'>('idle');
  const [problem, setProblem] = useState<SpeechProblem | null>(null);
  const [hints, setHints] = useState<Set<number>>(new Set());
  const [manual, setManual] = useState<Map<number, 'wrong' | 'skipped'>>(new Map());
  const [revealed, setRevealed] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [result, setResult] = useState(false);
  const [saving, setSaving] = useState(false);
  const session = useRef<ListenSession | null>(null);
  const tracker = useRef<RecitationTracker | null>(null);
  const listRef = useRef<FlatList<{ id: number; ayah: number }>>(null);
  const [panelH, setPanelH] = useState(180);

  const verses = useAsync(() => getRecitationVerses(first, last), [first, last]);
  const surahs = useAsync(getSurahs, []);
  const expected = useMemo(() => (verses.data ? expectedWords(verses.data) : []), [verses.data]);
  const tajweedPref = useSettings((s) => s.tajweed);
  const scheme = tajweedScheme(tajweedPref) ?? tajweedScheme('indopak7');
  const passageFrom = expected.length ? Math.min(...expected.map((e) => e.ayahId)) : 0;
  const passageTo = expected.length ? Math.max(...expected.map((e) => e.ayahId)) : 0;
  const ayahLabel = useMemo(() => new Map(expected.map((e) => [e.ayahId, `${e.surah}:${e.ayah}`])), [expected]);
  const rules = useAsync(async () => {
    if (!scheme || !passageFrom) return null;
    return legendRefs(await getTajweedRuns(scheme.index, passageFrom, passageTo));
  }, [scheme?.id, passageFrom, passageTo]);
  const total = expected.length;

  useEffect(() => {
    tracker.current = expected.length ? new RecitationTracker(expected) : null;
  }, [expected]);
  useEffect(() => () => session.current?.cancel(), []);

  const hintsList = useMemo(() => {
    // Words to bias the recogniser towards: the passage's words in standard spelling.
    const seen = new Set<string>();
    for (const w of expected) {
      const f = w.forms[0].join(' ');
      if (f) seen.add(f);
      if (seen.size >= 100) break;
    }
    return [...seen];
  }, [expected]);

  const startListening = async () => {
    setProblem(null);
    if (!(await requestSpeechPermission())) {
      setProblem('permission');
      return;
    }
    if (!startedAt) setStartedAt(Date.now());
    setListening('starting');
    // With the Arabic model on the phone, recognise offline from the start (also more private).
    const offlineReady = support.onDevice && (plan.onDeviceOnly || (await offlineArabicInstalled()) === true);
    session.current = listen({
      onDeviceOnly: offlineReady,
      offlineFallback: true,
      onOffline: () => toast(t('hifzOffline.switched'), 'wifi-off'),
      hints: hintsList,
      onText: (text) => {
        if (tracker.current) setState(tracker.current.update(text));
      },
      onState: (s) => setListening(s === 'stopped' ? 'idle' : s),
      onProblem: (p) => setProblem(p),
    });
  };

  const stopListening = () => {
    session.current?.stop();
    session.current = null;
  };

  // Manual mode: words revealed one by one, the rest counted correct unless tapped.
  const manualState = useMemo((): TrackerState => {
    const status: WordStatus[] = expected.map((_, k) => (k < revealed ? (manual.get(k) ?? 'correct') : 'pending'));
    return { status, heard: expected.map(() => null), said: expected.map(() => null), extras: [], position: revealed, endToken: [], counts: countStatuses(status, [], revealed) };
  }, [expected, manual, revealed]);
  const view = mode === 'voice' ? state : manualState;
  const position = view.position;
  // Letters heard from the wrong place (voice only): a heavy letter said light, ع as a plain alif…
  const slips = useMemo(() => {
    const m = new Map<number, LetterSlip[]>();
    if (mode !== 'voice') return m;
    view.said.forEach((h, k) => {
      if (!h || !expected[k] || (view.status[k] !== 'correct' && view.status[k] !== 'wrong')) return;
      const found = letterSlips(expected[k], h);
      if (found.length) m.set(k, found);
    });
    return m;
  }, [mode, view.said, view.status, expected]);
  const slipText = (x: LetterSlip) => `${t('tajweedCheck.slip', { want: x.want, got: x.got })} — ${t(`tajweedCheck.kind.${x.kind}`)}`;

  const revealNext = (whole: boolean) => {
    if (!startedAt) setStartedAt(Date.now());
    if (!whole) return setRevealed((r) => Math.min(total, r + 1));
    const ayahId = expected[revealed]?.ayahId;
    let k = revealed;
    while (k < total && expected[k].ayahId === ayahId) k++;
    setRevealed(Math.max(k, Math.min(total, revealed + 1)));
  };

  const hint = () => {
    if (position >= total) return;
    setHints((h) => new Set(h).add(position));
    if (mode === 'manual') revealNext(false);
  };

  const onWord = (k: number) => {
    if (mode === 'manual') {
      if (k >= revealed) return;
      setManual((m) => {
        const next = new Map(m);
        const cur = next.get(k);
        if (!cur) next.set(k, 'wrong');
        else if (cur === 'wrong') next.set(k, 'skipped');
        else next.delete(k);
        return next;
      });
      return;
    }
    const slip = slips.get(k)?.[0];
    if (slip && view.status[k] === 'correct') toast(slipText(slip), 'alphabetical-variant');
    else if (view.status[k] === 'wrong' && view.heard[k]) toast(t('hifz.heard', { word: view.heard[k] }), 'ear-hearing');
  };

  const counts = { ...view.counts, hints: hints.size };
  const score = scoreSession(counts, total);

  const finish = () => {
    stopListening();
    setResult(true);
  };

  const reset = () => {
    session.current?.cancel();
    session.current = null;
    tracker.current?.reset();
    setState(EMPTY);
    setManual(new Map());
    setRevealed(0);
    setHints(new Set());
    setStartedAt(null);
    setResult(false);
    setListening('idle');
  };

  const save = async () => {
    if (!verses.data || isRead) return;
    setSaving(true);
    const reachedAyah = position >= total ? last : (expected[Math.max(0, position - 1)]?.ayahId ?? first);
    const mistakes: { wordId: number; ayahId: number; type: MistakeType; heard: string | null }[] = [];
    view.status.forEach((s, k) => {
      if (s === 'wrong' || s === 'skipped') mistakes.push({ wordId: expected[k].wordId, ayahId: expected[k].ayahId, type: s, heard: view.heard[k] });
    });
    for (const k of hints) mistakes.push({ wordId: expected[k].wordId, ayahId: expected[k].ayahId, type: 'hint', heard: null });
    for (const x of view.extras) if (x.kind === 'extra') mistakes.push({ wordId: expected[Math.max(0, x.after)].wordId, ayahId: expected[Math.max(0, x.after)].ayahId, type: 'extra', heard: x.heard });
    for (const [k, list] of slips) mistakes.push({ wordId: expected[k].wordId, ayahId: expected[k].ayahId, type: 'tajweed', heard: list.map((x) => `${x.want}>${x.got}`).join(' ') });
    await saveSession({
      date: toDateKey(new Date(), tz),
      kind: kind as HifzKind,
      firstAyah: first,
      lastAyah: reachedAyah,
      words: total,
      correct: counts.correct,
      wrong: counts.wrong,
      skipped: counts.skipped,
      extra: counts.extra,
      hints: hints.size,
      duration: elapsedSeconds(startedAt),
      mode,
      passed: score.passed,
      mistakes,
    });
    bumpData();
    setSaving(false);
    toast(kind === 'sabaq' && score.passed ? t('hifz.sabaqMemorised') : t('hifz.saved'));
    router.back();
  };

  const v0 = verses.data?.[0];
  const vN = verses.data?.[verses.data.length - 1];
  const title = v0 && vN ? portionLabel({ surah: v0.surah, fromAyah: v0.ayah, toAyah: vN.ayah, firstAyah: first, lastAyah: last }, surahs.data ?? [], vN.surah) : '';
  const kindLabel = isRead ? t('readCheck.title') : kind === 'test' ? t('hifz.practice') : t(`hifz.${kind}`);

  const fontFamily = font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri;
  const size = Math.max(22, Math.min(arabicSize, 34));
  const look = useMemo(() => ({ hidden, markCorrect: isRead }), [hidden, isRead]);

  // Words of each verse, and per-verse strings that change only when something in that verse changes.
  const byVerse = useMemo(() => {
    const m = new Map<number, VerseWord[]>();
    expected.forEach((w, k) => m.set(w.ayahId, [...(m.get(w.ayahId) ?? []), { k, text: w.text }]));
    return m;
  }, [expected]);
  const extrasText = useMemo(() => {
    const m = new Map<number, string[]>();
    for (const x of view.extras) {
      if (x.kind !== 'extra') continue;
      const ayahId = expected[Math.max(0, x.after)]?.ayahId;
      if (ayahId != null) m.set(ayahId, [...(m.get(ayahId) ?? []), `${x.after}|${x.heard}`]);
    }
    return m;
  }, [view.extras, expected]);
  const hintList = useMemo(() => [...hints].sort((a, b) => a - b), [hints]);
  const extraList = useMemo(() => view.extras.filter((x) => x.kind === 'extra').map((x) => ({ k: Math.max(0, x.after), heard: x.heard })), [view.extras]);
  const currentAyah = expected[Math.min(position, total - 1)]?.ayahId;

  // Keep the verse being recited in view.
  const verseIndex = useMemo(() => new Map((verses.data ?? []).map((v, i) => [v.id, i])), [verses.data]);
  useEffect(() => {
    const i = currentAyah != null ? verseIndex.get(currentAyah) : undefined;
    if (i != null && position > 0) listRef.current?.scrollToIndex({ index: i, animated: true, viewPosition: 0.25 });
  }, [currentAyah, verseIndex, position]);

  const renderVerse = useCallback(
    ({ item }: { item: { id: number; ayah: number } }) => {
      const words = byVerse.get(item.id) ?? [];
      const ks = new Set(words.map((w) => w.k));
      return (
        <VerseWords
          ayah={item.ayah}
          words={words}
          statuses={words.map((w) => view.status[w.k] ?? 'pending').join(',')}
          slipped={words.filter((w) => slips.has(w.k)).map((w) => w.k).join(',')}
          hinted={hintList.filter((k) => ks.has(k)).join(',')}
          current={ks.has(position) ? position : -1}
          extras={(extrasText.get(item.id) ?? []).join('\n')}
          look={look}
          font={font}
          fontFamily={fontFamily}
          size={size}
          onWord={onWord}
        />
      );
    },
    // onWord reads the latest state through the closure; re-create with it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [byVerse, view.status, hintList, position, extrasText, look, font, fontFamily, size, mode, revealed, manual, slips],
  );

  if (verses.data && verses.data.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
        <Header back title={kindLabel} />
        <EmptyState icon="book-off-outline" title={t('hifz.nothing')} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      {listening !== 'idle' ? <KeepAwake /> : null}
      <Header
        back
        title={kindLabel}
        subtitle={title}
        actions={
          <Row gap={0}>
            <IconButton icon={hidden ? 'eye-off-outline' : 'eye-outline'} label={hidden ? t('hifz.showText') : t('hifz.hideText')} onPress={() => setHidden(!hidden)} />
            {support.available ? (
              <IconButton
                icon={mode === 'voice' ? 'gesture-tap' : 'microphone-outline'}
                label={mode === 'voice' ? t('hifz.manualMode') : t('hifz.voiceMode')}
                onPress={() => {
                  reset();
                  setMode(mode === 'voice' ? 'manual' : 'voice');
                }}
              />
            ) : null}
          </Row>
        }
      />
      <Row gap={6} wrap style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.sm }}>
        <Badge tone="success" icon="check" label={String(counts.correct)} />
        <Badge tone="error" icon="close" label={String(counts.wrong)} />
        <Badge tone="warning" icon="debug-step-over" label={String(counts.skipped)} />
        {counts.extra ? <Badge tone="neutral" icon="plus" label={String(counts.extra)} /> : null}
        {hints.size ? <Badge tone="gold" icon="lightbulb-on-outline" label={String(hints.size)} /> : null}
        <Text variant="caption" color="onSurfaceVariant" style={{ marginStart: 'auto' }}>
          {t('hifz.progressWords', { done: position, total })}
        </Text>
      </Row>
      <FlatList
        ref={listRef}
        data={verses.data ?? []}
        keyExtractor={(v) => String(v.id)}
        renderItem={renderVerse}
        extraData={view}
        initialNumToRender={12}
        windowSize={9}
        onScrollToIndexFailed={(info) => setTimeout(() => listRef.current?.scrollToIndex({ index: info.index, animated: false }), 200)}
        style={{ flex: 1, marginBottom: panelH }}
        contentContainerStyle={{ margin: spacing.lg, marginTop: 0, padding: spacing.md, backgroundColor: colors.surfaceContainer, borderRadius: 20 }}
        ListFooterComponent={
          <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: spacing.md }}>
            {isRead ? t('readCheck.note') : mode === 'voice' ? t('hifz.voiceNote') : t('hifz.manualNote')}
          </Text>
        }
      />

      <View onLayout={(e) => setPanelH(Math.round(e.nativeEvent.layout.height))} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.outlineVariant, gap: spacing.sm }}>
        {problem ? (
          <View style={{ gap: 6 }}>
            <Text variant="bodySmall" color="error">
              {t(`hifz.problem.${problem}`)}
            </Text>
            {problem === 'network' || problem === 'offlineModel' ? (
              <Row gap={8} wrap>
                <Chip
                  compact
                  icon="download"
                  label={t('hifzOffline.download')}
                  onPress={() =>
                    void downloadOfflineArabic().then((r) => (r === 'failed' ? explainOfflineArabic() : toast(t('hifzOffline.downloadStarted'), 'download')))
                  }
                />
                <Chip compact icon="gesture-tap" label={t('hifzOffline.useTap')} onPress={() => { setProblem(null); setMode('manual'); }} />
              </Row>
            ) : null}
          </View>
        ) : (
          <Text variant="bodySmall" color="onSurfaceVariant" align="center">
            {mode === 'manual' ? t('hifz.manualHint') : listening === 'listening' ? t('hifz.listening') : listening === 'starting' ? t('hifz.starting') : position >= total ? t('hifz.reachedEnd') : t('hifz.tapToStart')}
          </Text>
        )}
        {mode === 'voice' ? (
          <Row gap={8} justify="center">
            <Button label={t('hifz.hint')} icon="lightbulb-on-outline" variant="outlined" size="sm" onPress={hint} disabled={position >= total} />
            <Button
              label={listening === 'idle' ? (state.position ? t('hifz.continue') : t('hifz.start')) : t('hifz.pause')}
              icon={listening === 'idle' ? 'microphone' : 'pause'}
              variant={listening === 'idle' ? 'filled' : 'gold'}
              onPress={() => (listening === 'idle' ? void startListening() : stopListening())}
              style={{ flex: 1 }}
            />
            <Button label={t('hifz.finish')} icon="flag-checkered" variant="tonal" size="sm" onPress={finish} disabled={!position} />
          </Row>
        ) : (
          <Row gap={8} justify="center">
            <Button label={t('hifz.revealWord')} icon="eye-plus-outline" variant="outlined" size="sm" onPress={() => revealNext(false)} disabled={revealed >= total} />
            <Button label={t('hifz.revealAyah')} icon="text-box-check-outline" onPress={() => revealNext(true)} disabled={revealed >= total} style={{ flex: 1 }} />
            <Button label={t('hifz.finish')} icon="flag-checkered" variant="tonal" size="sm" onPress={finish} disabled={!revealed} />
          </Row>
        )}
        {Platform.OS === 'web' && mode === 'voice' ? (
          <Text variant="caption" color="onSurfaceVariant" align="center">
            {t('hifz.webNote')}
          </Text>
        ) : null}
      </View>

      <Sheet visible={result} onClose={() => setResult(false)} title={isRead ? t('readCheck.resultTitle') : score.passed ? t('hifz.passed') : position >= total ? t('hifz.notPassed') : t('hifz.notFinished')}>
        <View style={{ gap: spacing.md }}>
          <Row gap={8} wrap>
            <Chip icon="percent-outline" label={t('hifz.accuracy', { pct: Math.round(score.accuracy * 100) })} />
            <Chip icon="close" label={t('hifz.wrongN', { count: counts.wrong })} />
            <Chip icon="debug-step-over" label={t('hifz.skippedN', { count: counts.skipped })} />
            {counts.extra ? <Chip icon="plus" label={t('hifz.extraN', { count: counts.extra })} /> : null}
            {hints.size ? <Chip icon="lightbulb-on-outline" label={t('hifz.hintsN', { count: hints.size })} /> : null}
            {slips.size ? <Chip icon="alphabetical-variant" label={t('tajweedCheck.chip', { count: slips.size })} /> : null}
          </Row>
          <Text variant="body">
            {isRead
              ? score.passed
                ? t('readCheck.passedBody')
                : t('readCheck.mistakesBody')
              : score.passed
                ? kind === 'sabaq'
                  ? t('hifz.passedSabaq')
                  : t('hifz.passedRevision')
                : position >= total
                  ? t('hifz.notPassedBody')
                  : t('hifz.notFinishedBody')}
          </Text>
          {view.status.some((s) => s === 'wrong' || s === 'skipped') || extraList.length || hintList.length ? (
            <View style={{ gap: 6 }}>
              <Text variant="label" color="onSurfaceVariant">
                {t('hifz.mistakesTitle')}
              </Text>
              {view.status.map((s, k) =>
                s === 'wrong' || s === 'skipped' ? (
                  <Row key={k} gap={8}>
                    <Badge tone={s === 'wrong' ? 'error' : 'warning'} label={`${expected[k].surah}:${expected[k].ayah}`} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="caption" weight="bold" color={s === 'wrong' ? 'error' : 'warning'}>
                        {s === 'wrong' ? t('hifz.wrongWordLabel') : t('hifz.skippedWordLabel')}
                      </Text>
                      <Text script="arabic" size={18} style={{ fontFamily }}>
                        {adaptQuranText(expected[k].text, font)}
                      </Text>
                      {view.heard[k] ? (
                        <Text variant="caption" color="onSurfaceVariant">
                          {t('hifz.heard', { word: view.heard[k] })}
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ marginStart: 'auto' }}>
                      <IconButton
                        icon="play-circle-outline"
                        size={34}
                        label={t('readCheck.listen', { ref: `${expected[k].surah}:${expected[k].ayah}` })}
                        onPress={() => void playSurah(expected[k].surah, expected[k].ayah, { rangeEnd: expected[k].ayah })}
                      />
                    </View>
                  </Row>
                ) : null,
              )}
              {extraList.map((x, i) => (
                <Row key={`x${i}`} gap={8}>
                  <Badge tone="warning" label={`${expected[x.k].surah}:${expected[x.k].ayah}`} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="caption" weight="bold" color="warning">{t('hifz.extraWordLabel')}</Text>
                    <Text variant="caption" color="onSurfaceVariant">{t('hifz.heard', { word: x.heard })}</Text>
                  </View>
                </Row>
              ))}
              {hintList.map((k) => (
                <Row key={`h${k}`} gap={8}>
                  <Badge tone="neutral" label={`${expected[k].surah}:${expected[k].ayah}`} />
                  <View style={{ flex: 1 }}>
                    <Text variant="caption" weight="bold" color="onSurfaceVariant">{t('hifz.hintLabel')}</Text>
                    <Text script="arabic" size={18} style={{ fontFamily }}>{adaptQuranText(expected[k].text, font)}</Text>
                  </View>
                </Row>
              ))}
            </View>
          ) : null}
          {mode === 'voice' && view.position > 0 ? (
            <View style={{ gap: 6 }}>
              <Text variant="label" color="onSurfaceVariant">
                {t('tajweedCheck.title')}
              </Text>
              {[...slips].map(([k, list]) => (
                <Row key={k} gap={8} align="flex-start">
                  <Badge tone="neutral" label={`${expected[k].surah}:${expected[k].ayah}`} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text script="arabic" size={18} style={{ fontFamily }}>
                      {adaptQuranText(expected[k].text, font)}
                    </Text>
                    {list.map((x, i) => (
                      <Text key={i} variant="caption" color="onSurfaceVariant">
                        {slipText(x)}
                      </Text>
                    ))}
                  </View>
                  <IconButton
                    icon="play-circle-outline"
                    size={34}
                    label={t('readCheck.listen', { ref: `${expected[k].surah}:${expected[k].ayah}` })}
                    onPress={() => void playSurah(expected[k].surah, expected[k].ayah, { rangeEnd: expected[k].ayah })}
                  />
                </Row>
              ))}
              <Text variant="caption" color="onSurfaceVariant">
                {slips.size ? t('tajweedCheck.note') : `${t('tajweedCheck.none')} ${t('tajweedCheck.note')}`}
              </Text>
            </View>
          ) : null}
          {scheme && rules.data && rules.data.size ? (
            <View style={{ gap: 6 }}>
              <Text variant="label" color="onSurfaceVariant">
                {t('hifz.rulesTitle')}
              </Text>
              <Text variant="caption" color="onSurfaceVariant">
                {t('hifz.rulesNote')}
              </Text>
              {[...rules.data].map(([legend, ayahIds]) => {
                const label = scheme.legend[legend];
                const shown = ayahIds.slice(0, 6).map((id) => ayahLabel.get(id) ?? '').filter(Boolean);
                const more = ayahIds.length > shown.length ? ` +${ayahIds.length - shown.length}` : '';
                return label ? (
                  <Row key={legend} gap={8} align="flex-start">
                    <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 6, backgroundColor: label.color }} />
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text weight="bold">{label.label[lang === 'ur' || lang === 'ar' ? lang : 'en']}</Text>
                      <Text variant="caption" color="onSurfaceVariant">
                        {(TAJWEED_RULES[scheme.id][legend]?.[lang === 'ur' || lang === 'ar' ? lang : 'en'] ?? '')}
                      </Text>
                      <Text variant="caption" color="onSurfaceVariant">
                        {shown.join(', ')}
                        {more}
                      </Text>
                    </View>
                  </Row>
                ) : null;
              })}
            </View>
          ) : null}
          {isRead ? (
            <Button label={t('readCheck.done')} icon="check" onPress={() => router.back()} />
          ) : (
            <Button label={kind === 'sabaq' && score.passed ? t('hifz.saveMemorised') : t('hifz.saveResult')} icon="content-save-outline" loading={saving} onPress={() => void save()} />
          )}
          <Button label={t('hifz.tryAgain')} icon="restart" variant="outlined" onPress={reset} />
        </View>
      </Sheet>
    </View>
  );
}
