/**
 * Listening to a recitation with the phone's speech recogniser (Google's on Android, Apple's on iPhone) through
 * expo-speech-recognition. The recogniser stops after silence on some phones and has time limits on others, so
 * a session restarts it quietly until the reciter presses stop, joining all the recognised text together.
 */
import { ExpoSpeechRecognitionModule, type ExpoSpeechRecognitionOptions } from 'expo-speech-recognition';
import { Alert, Linking, Platform } from 'react-native';
import i18n from '@/i18n';

export type SpeechState = 'starting' | 'listening' | 'stopped';
export type SpeechProblem = 'permission' | 'unavailable' | 'language' | 'network' | 'offlineModel' | 'other';

export interface SpeechSupport {
  available: boolean;
  /** The recogniser can work without sending audio over the network. */
  onDevice: boolean;
}

export const RECITATION_LOCALE = 'ar-SA';

export function speechSupport(): SpeechSupport {
  try {
    return {
      available: ExpoSpeechRecognitionModule.isRecognitionAvailable(),
      onDevice: ExpoSpeechRecognitionModule.supportsOnDeviceRecognition(),
    };
  } catch {
    return { available: false, onDevice: false };
  }
}

/** Asks for the microphone (and, on iPhone, speech recognition) permission. */
export async function requestSpeechPermission(): Promise<boolean> {
  try {
    const r = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    return r.granted;
  } catch {
    return false;
  }
}

/** Whether the offline Arabic model is installed (Android 13+ with Google's on-device service); null if unknown. */
export async function offlineArabicInstalled(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null;
  try {
    const r = await ExpoSpeechRecognitionModule.getSupportedLocales({ androidRecognitionServicePackage: 'com.google.android.as' });
    if (!r.installedLocales.length && !r.locales.length) return null;
    return r.installedLocales.some((l) => l.toLowerCase().startsWith('ar'));
  } catch {
    return null;
  }
}

/** Asks Android to download the offline Arabic speech model (Android 13+). */
export async function downloadOfflineArabic(): Promise<'done' | 'started' | 'failed'> {
  try {
    const r = await ExpoSpeechRecognitionModule.androidTriggerOfflineModelDownload({ locale: RECITATION_LOCALE });
    return r.status === 'download_success' ? 'done' : 'started';
  } catch {
    return 'failed';
  }
}

/** Opens the phone's voice-input settings (where Google's offline speech languages are), or the app's settings. */
export async function openVoiceSettings(): Promise<void> {
  if (Platform.OS !== 'android') return void Linking.openSettings();
  try {
    await Linking.sendIntent('android.settings.VOICE_INPUT_SETTINGS');
  } catch {
    await Linking.openSettings().catch(() => undefined);
  }
}

/**
 * Many phones (Samsung among them) have no Arabic in Android's own on-device recogniser, so the one-tap download
 * fails there. Arabic for offline use then comes from Google's speech settings: this explains the steps and opens
 * the voice-input settings.
 */
export function explainOfflineArabic(): void {
  Alert.alert(i18n.t('hifzOffline.manualTitle'), i18n.t('hifzOffline.manualSteps'), [
    { text: i18n.t('common.close'), style: 'cancel' },
    { text: i18n.t('hifzOffline.openSettings'), onPress: () => void openVoiceSettings() },
  ]);
}

export interface ListenOptions {
  /** Recognise on the phone only (works offline once the Arabic model is installed). */
  onDeviceOnly: boolean;
  /** If the online recogniser reports no network, switch to the phone's own recogniser instead of stopping. */
  offlineFallback?: boolean;
  /** Called once when the session switches to on-device recognition. */
  onOffline?: () => void;
  /** Words of the passage, to help the recogniser expect them. */
  hints: string[];
  onText: (text: string) => void;
  onState: (s: SpeechState) => void;
  onProblem: (p: SpeechProblem) => void;
}

export interface ListenSession {
  /** Stop listening; the last words are still delivered. */
  stop: () => void;
  /** Stop at once and drop anything not yet delivered. */
  cancel: () => void;
}

const QUIET_ERRORS = new Set(['no-speech', 'speech-timeout', 'aborted', 'nomatch']);

export function listen(o: ListenOptions): ListenSession {
  let onDevice = o.onDeviceOnly;
  const finals: string[] = [];
  let interim = '';
  let active = true;
  let restarts = 0;
  let lastStart = 0;

  const emit = () => o.onText([...finals, interim].join(' ').replace(/\s+/g, ' ').trim());
  const subs = [
    ExpoSpeechRecognitionModule.addListener('start', () => {
      o.onState('listening');
    }),
    ExpoSpeechRecognitionModule.addListener('result', (e) => {
      const text = e.results[0]?.transcript ?? '';
      if (e.isFinal) {
        if (text.trim()) finals.push(text.trim());
        interim = '';
      } else interim = text;
      emit();
    }),
    ExpoSpeechRecognitionModule.addListener('error', (e) => {
      if (QUIET_ERRORS.has(e.error)) return;
      // No internet: carry on with the phone's own recogniser (the 'end' event restarts it).
      if (e.error === 'network' && !onDevice && o.offlineFallback !== false && speechSupport().onDevice) {
        onDevice = true;
        o.onOffline?.();
        return;
      }
      const problem: SpeechProblem =
        e.error === 'not-allowed' ? (onDevice && Platform.OS === 'ios' ? 'offlineModel' : 'permission') : e.error === 'language-not-supported' ? (onDevice ? 'offlineModel' : 'language') : e.error === 'network' ? 'network' : e.error === 'service-not-allowed' ? 'unavailable' : 'other';
      if (problem !== 'other' || restarts > 8) {
        active = false;
        o.onProblem(problem);
      }
    }),
    ExpoSpeechRecognitionModule.addListener('end', () => {
      if (interim.trim()) {
        finals.push(interim.trim());
        interim = '';
        emit();
      }
      if (!active) {
        cleanup();
        o.onState('stopped');
        return;
      }
      // Recognition ended on its own (a pause between verses, or a time limit): carry on.
      restarts = Date.now() - lastStart < 1500 ? restarts + 1 : 0;
      if (restarts > 8) {
        active = false;
        cleanup();
        o.onProblem('other');
        o.onState('stopped');
        return;
      }
      setTimeout(begin, 120);
    }),
  ];

  function cleanup() {
    for (const s of subs) s.remove();
    subs.length = 0;
  }

  function begin() {
    if (!active) return;
    lastStart = Date.now();
    const options: ExpoSpeechRecognitionOptions = {
      lang: RECITATION_LOCALE,
      interimResults: true,
      continuous: true,
      maxAlternatives: 1,
      requiresOnDeviceRecognition: onDevice,
      addsPunctuation: false,
      contextualStrings: o.hints.slice(0, 100),
      iosTaskHint: 'dictation',
      androidIntentOptions: {
        EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS: 8000,
        EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS: 8000,
        EXTRA_MASK_OFFENSIVE_WORDS: false,
      } as ExpoSpeechRecognitionOptions['androidIntentOptions'],
    };
    try {
      ExpoSpeechRecognitionModule.start(options);
    } catch {
      active = false;
      cleanup();
      o.onProblem('unavailable');
      o.onState('stopped');
    }
  }

  o.onState('starting');
  begin();
  return {
    stop: () => {
      active = false;
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        cleanup();
        o.onState('stopped');
      }
    },
    cancel: () => {
      active = false;
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        // already stopped
      }
      cleanup();
      o.onState('stopped');
    },
  };
}
