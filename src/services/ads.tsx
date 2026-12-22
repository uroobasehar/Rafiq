import Constants from 'expo-constants';
import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSettings } from '@/stores/settingsStore';
import { loadAdsModule, type AdsModule } from './adsNative';

/**
 * Optional AdMob integration. Off unless the app is built with EXPO_PUBLIC_ADS_ENABLED=true.
 * When on: Google UMP consent is gathered first, ads are non-personalised until consent is given,
 * content is rated "G", and banners are never shown on Quran, prayer, adhkar or Qibla screens.
 */
export const ADS_BUILD_ENABLED = Platform.OS !== 'web' && Constants.expoConfig?.extra?.adsEnabled === true;

let initialised = false;
let canRequest = false;

function adsModule(): AdsModule | null {
  return ADS_BUILD_ENABLED ? loadAdsModule() : null;
}

export async function initAds(): Promise<boolean> {
  const m = adsModule();
  if (!m || initialised) return canRequest;
  try {
    const info = await m.AdsConsent.gatherConsent();
    canRequest = info.canRequestAds;
    useSettings.getState().set({ adsConsent: canRequest ? 'granted' : 'denied' });
    if (canRequest) {
      await m.default().setRequestConfiguration({
        maxAdContentRating: m.MaxAdContentRating.G,
        tagForChildDirectedTreatment: false,
        tagForUnderAgeOfConsent: false,
      });
      await m.default().initialize();
    }
    initialised = true;
  } catch {
    canRequest = false;
  }
  return canRequest;
}

export async function showPrivacyOptions() {
  const m = adsModule();
  if (!m) return;
  try {
    await m.AdsConsent.showPrivacyOptionsForm();
  } catch {
    // not required in this region
  }
}

const unitId = () => {
  const m = adsModule();
  if (!m) return '';
  const env = Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_ADMOB_BANNER_IOS : process.env.EXPO_PUBLIC_ADMOB_BANNER_ANDROID;
  return __DEV__ || !env ? m.TestIds.ADAPTIVE_BANNER : env;
};

/** A single, unobtrusive anchored banner. Renders nothing when ads are disabled or not consented. */
export function AdBanner() {
  const show = useSettings((s) => s.showAds);
  const [ready, setReady] = useState(initialised && canRequest);
  useEffect(() => {
    if (!ADS_BUILD_ENABLED || !show) return;
    let alive = true;
    void initAds().then((ok) => alive && setReady(ok));
    return () => {
      alive = false;
    };
  }, [show]);
  const m = adsModule();
  if (!m || !show || !ready) return null;
  const { BannerAd, BannerAdSize } = m;
  return (
    <View style={{ alignItems: 'center', marginTop: 8 }}>
      <BannerAd unitId={unitId()} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} requestOptions={{ requestNonPersonalizedAdsOnly: true }} />
    </View>
  );
}
