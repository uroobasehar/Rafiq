import { useKeepAwake } from 'expo-keep-awake';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Text as RNText, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { portionLabel } from '@/components/hifz';
import { Header } from '@/components/Screen';
import { toast } from '@/components/Toaster';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Row, Sheet, Text } from '@/components/ui';
import type { HifzKind } from '@/core/hifz';
import { countStatuses, expectedWords, RecitationTracker, scoreSession, type Extra, type TrackerState, type WordStatus } from '@/core/recitation';
import { toDateKey } from '@/core/time';
import { getRecitationVerses, saveSession, type MistakeType } from '@/data/repositories/hifzRepository';
import { getSurahs } from '@/data/repositories/quranRepository';
import { useT } from '@/i18n';
import { listen, requestSpeechPermission, speechSupport, type ListenSession, type SpeechProblem } from '@/services/speech';
import { useSettings } from '@/stores/settingsStore';
import { adaptQuranText, ayahEndMarker } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';
import { bumpData, useAsync } from '@/viewmodels/common';

function KeepAwake() {
  useKeepAwake();
  return null;
}

type Mode = 'voice' | 'manual';

/** Seconds since a start time (called from event handlers only). */
const elapsedSeconds = (since: number | null) => (since ? (Date.now() - since) / 1000 : 0);

const EMPTY: TrackerState = { status: [], heard: [], extras: [], position: 0, endToken: [], counts: { correct: 0, wrong: 0, skipped: 0, extra: 0, reached: 0 } };

/**
 * Recite from memory and see each word marked as you go: the text stays hidden until a word is recited (or shown
 * on demand); wrong words turn red with what was heard, skipped words orange. Without speech recognition (or by
 * choice), a teacher or the reciter taps the words that were wrong.
 */
export default function HifzTest() {
  const params = useLocalSearchParams<{ kind?: string; first: string; last: string }>();
  const kind = (['sabaq', 'sabqi', 'manzil', 'test'].includes(params.kind ?? '') ? params.kind : 'test') as HifzKind;
  const first = Number(params.first) || 1;
  const last = Math.max(first, Number(params.last) || first);
  const { t } = useT();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const plan = useSettings((s) => s.hifz);
  const font = useSettings((s) => s.quranFont);
  const arabicSize = useSettings((s) => s.arabicSize);
  const tz = useSettings((s) => s.location?.timeZone);
  const support = useMemo(() => speechSupport(), []);
  const [mode, setMode] = useState<Mode>(support.available ? 'voice' : 'manual');
  const [hidden, setHidden] = useState(plan.hideText);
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

  const verses = useAsync(() => getRecitationVerses(first, last), [first, last]);
  const surahs = useAsync(getSurahs, []);
  const expected = useMemo(() => (verses.data ? expectedWords(verses.data) : []), [verses.data]);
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
    session.current = listen({
      onDeviceOnly: plan.onDeviceOnly,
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
    return { status, heard: expected.map(() => null), extras: [], position: revealed, endToken: [], counts: countStatuses(status, [], revealed) };
  }, [expected, manual, revealed]);
  const view = mode === 'voice' ? state : manualState;
  const position = view.position;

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
    if (view.status[k] === 'wrong' && view.heard[k]) toast(t('hifz.heard', { word: view.heard[k] }), 'ear-hearing');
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
    if (!verses.data) return;
    setSaving(true);
    const reachedAyah = position >= total ? last : (expected[Math.max(0, position - 1)]?.ayahId ?? first);
    const mistakes: { wordId: number; ayahId: number; type: MistakeType; heard: string | null }[] = [];
    view.status.forEach((s, k) => {
      if (s === 'wrong' || s === 'skipped') mistakes.push({ wordId: expected[k].wordId, ayahId: expected[k].ayahId, type: s, heard: view.heard[k] });
    });
    for (const k of hints) mistakes.push({ wordId: expected[k].wordId, ayahId: expected[k].ayahId, type: 'hint', heard: null });
    for (const x of view.extras) if (x.kind === 'extra') mistakes.push({ wordId: expected[Math.max(0, x.after)].wordId, ayahId: expected[Math.max(0, x.after)].ayahId, type: 'extra', heard: x.heard });
    await saveSession({
      date: toDateKey(new Date(), tz),
      kind,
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
  const kindLabel = kind === 'test' ? t('hifz.practice') : t(`hifz.${kind}`);

  // Words grouped by verse, with extras placed after the word they follow.
  const extrasAfter = useMemo(() => {
    const m = new Map<number, Extra[]>();
    for (const x of view.extras) if (x.kind === 'extra') m.set(x.after, [...(m.get(x.after) ?? []), x]);
    return m;
  }, [view.extras]);

  const fontFamily = font === 'hafs' ? fonts.quran.hafs : fonts.quran.amiri;
  const size = Math.max(22, Math.min(arabicSize, 34));
  const wordStyle = (k: number) => {
    const s = view.status[k] ?? 'pending';
    const hinted = hints.has(k);
    if (s === 'correct') return { color: hinted ? colors.secondary : colors.onSurface };
    if (s === 'wrong') return { color: colors.error, backgroundColor: colors.error + '22', textDecorationLine: 'underline' as const };
    if (s === 'skipped') return { color: colors.warning, backgroundColor: colors.warning + '26', textDecorationLine: 'line-through' as const };
    const isNext = k === position;
    if (hidden && !hinted) return { color: 'transparent', backgroundColor: isNext ? colors.primary + '30' : colors.surfaceContainerHighest };
    return { color: hinted ? colors.secondary : colors.onSurfaceVariant + 'AA', backgroundColor: isNext ? colors.primary + '1F' : 'transparent' };
  };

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
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 220 + insets.bottom }}>
        <Card variant="filled" style={{ direction: 'rtl' }}>
          {(verses.data ?? []).map((v) => {
            const words = expected.map((w, k) => ({ w, k })).filter(({ w }) => w.ayahId === v.id);
            return (
              <RNText key={v.id} style={{ fontFamily, fontSize: size, lineHeight: Math.round(size * 2), textAlign: 'right', writingDirection: 'rtl', marginBottom: 4 }}>
                {extrasAfter.get(-1) && words[0]?.k === 0
                  ? extrasAfter.get(-1)!.map((x, i) => (
                      <RNText key={`x-${i}`} style={{ fontSize: size * 0.55, color: colors.error }}>{` +${x.heard} `}</RNText>
                    ))
                  : null}
                {words.map(({ w, k }) => (
                  <RNText key={w.wordId}>
                    <RNText onPress={() => onWord(k)} suppressHighlighting style={{ ...wordStyle(k), borderRadius: radius.sm }}>
                      {adaptQuranText(w.text, font)}
                    </RNText>
                    {extrasAfter.get(k)?.map((x, i) => (
                      <RNText key={`x${k}-${i}`} style={{ fontSize: size * 0.55, color: colors.error }}>{` +${x.heard}`}</RNText>
                    ))}
                    <RNText> </RNText>
                  </RNText>
                ))}
                <RNText style={{ color: colors.gold }}>{ayahEndMarker(v.ayah, font)}</RNText>
              </RNText>
            );
          })}
        </Card>
        <Text variant="caption" color="onSurfaceVariant" style={{ marginTop: spacing.md }}>
          {mode === 'voice' ? t('hifz.voiceNote') : t('hifz.manualNote')}
        </Text>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: insets.bottom + spacing.md, backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.outlineVariant, gap: spacing.sm }}>
        {problem ? (
          <Text variant="bodySmall" color="error">
            {t(`hifz.problem.${problem}`)}
          </Text>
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

      <Sheet visible={result} onClose={() => setResult(false)} title={score.passed ? t('hifz.passed') : position >= total ? t('hifz.notPassed') : t('hifz.notFinished')}>
        <View style={{ gap: spacing.md }}>
          <Row gap={8} wrap>
            <Chip icon="percent-outline" label={t('hifz.accuracy', { pct: Math.round(score.accuracy * 100) })} />
            <Chip icon="close" label={t('hifz.wrongN', { count: counts.wrong })} />
            <Chip icon="debug-step-over" label={t('hifz.skippedN', { count: counts.skipped })} />
            {counts.extra ? <Chip icon="plus" label={t('hifz.extraN', { count: counts.extra })} /> : null}
            {hints.size ? <Chip icon="lightbulb-on-outline" label={t('hifz.hintsN', { count: hints.size })} /> : null}
          </Row>
          <Text variant="body">
            {score.passed ? (kind === 'sabaq' ? t('hifz.passedSabaq') : t('hifz.passedRevision')) : position >= total ? t('hifz.notPassedBody') : t('hifz.notFinishedBody')}
          </Text>
          {view.status.some((s) => s === 'wrong' || s === 'skipped') ? (
            <View style={{ gap: 6 }}>
              <Text variant="label" color="onSurfaceVariant">
                {t('hifz.mistakesTitle')}
              </Text>
              {view.status.map((s, k) =>
                s === 'wrong' || s === 'skipped' ? (
                  <Row key={k} gap={8}>
                    <Badge tone={s === 'wrong' ? 'error' : 'warning'} label={`${expected[k].surah}:${expected[k].ayah}`} />
                    <Text script="arabic" size={18} style={{ fontFamily }}>
                      {adaptQuranText(expected[k].text, font)}
                    </Text>
                    {view.heard[k] ? (
                      <Text variant="caption" color="onSurfaceVariant">
                        {t('hifz.heard', { word: view.heard[k] })}
                      </Text>
                    ) : null}
                  </Row>
                ) : null,
              )}
            </View>
          ) : null}
          <Button label={kind === 'sabaq' && score.passed ? t('hifz.saveMemorised') : t('hifz.saveResult')} icon="content-save-outline" loading={saving} onPress={() => void save()} />
          <Button label={t('hifz.tryAgain')} icon="restart" variant="outlined" onPress={reset} />
        </View>
      </Sheet>
    </View>
  );
}
