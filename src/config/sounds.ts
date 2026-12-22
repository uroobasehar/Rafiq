import Constants from 'expo-constants';
import { File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/**
 * Azan / alert voices. The built-in tones are original synthesized chimes (assets/sounds).
 * Licensed muezzin recordings placed in assets/sounds/adhan/ are added automatically at build time
 * (see app.config.ts) and appear here as extra voices with their own notification channel.
 */
export interface Voice {
  id: string; // also the Android channel suffix and the sound file base name
  file: string | null; // file name in the app bundle (null = system default)
  labelKey: 'emerald' | 'softBells' | 'dawn' | 'crystal' | 'system' | 'custom';
  label?: string;
}

const BUILTIN: Voice[] = [
  { id: 'adhan_emerald', file: 'adhan_emerald.wav', labelKey: 'emerald' },
  { id: 'adhan_dawn', file: 'adhan_dawn.wav', labelKey: 'dawn' },
  { id: 'adhan_soft_bells', file: 'adhan_soft_bells.wav', labelKey: 'softBells' },
  { id: 'adhan_crystal', file: 'adhan_crystal.wav', labelKey: 'crystal' },
  { id: 'system', file: null, labelKey: 'system' },
];

function prettify(file: string) {
  return file
    .replace(/\.(mp3|wav|ogg)$/, '')
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function getVoices(): Voice[] {
  const extra = (Constants.expoConfig?.extra?.customAdhanVoices as string[] | undefined) ?? [];
  return [
    ...extra.map((file) => ({ id: file.replace(/\.(mp3|wav|ogg)$/, ''), file, labelKey: 'custom' as const, label: prettify(file) })),
    ...BUILTIN,
  ];
}

export const getVoice = (id: string) => getVoices().find((v) => v.id === id) ?? BUILTIN[0];

/** Playable module for previews inside the app (bundled built-ins only). */
export const VOICE_ASSETS: Record<string, number> = {
  adhan_emerald: require('../../assets/sounds/adhan_emerald.wav'),
  adhan_dawn: require('../../assets/sounds/adhan_dawn.wav'),
  adhan_soft_bells: require('../../assets/sounds/adhan_soft_bells.wav'),
  adhan_crystal: require('../../assets/sounds/adhan_crystal.wav'),
  reminder_chime: require('../../assets/sounds/reminder_chime.wav'),
};

/**
 * Something expo-audio can play for a voice: the bundled module for built-ins, or the native copy of a
 * build-time muezzin recording (an Android raw resource by name, or a file in the iOS app bundle).
 */
export function voiceSource(v: Voice): number | { uri: string } | null {
  const builtin = VOICE_ASSETS[v.id];
  if (builtin) return builtin;
  if (!v.file) return null;
  try {
    if (Platform.OS === 'android') return { uri: v.id };
    if (Platform.OS === 'ios') return { uri: new File(Paths.bundle, v.file).uri };
  } catch {
    // fall through
  }
  return null;
}
