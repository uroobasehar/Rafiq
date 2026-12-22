import type { AdsModule } from './adsNative';

/** No ads on web. */
export function loadAdsModule(): AdsModule | null {
  return null;
}
