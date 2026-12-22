export type AdsModule = typeof import('react-native-google-mobile-ads');

/** Loaded lazily so ad-free builds (the default) never touch the AdMob native module. */
export function loadAdsModule(): AdsModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- intentionally lazy
    return require('react-native-google-mobile-ads') as AdsModule;
  } catch {
    return null;
  }
}
