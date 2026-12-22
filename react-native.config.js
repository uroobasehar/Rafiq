/**
 * The AdMob SDK is optional. Unless the app is built with EXPO_PUBLIC_ADS_ENABLED=true it is not
 * autolinked, so the default (ad-free) build ships without any advertising code.
 */
const adsEnabled = process.env.EXPO_PUBLIC_ADS_ENABLED === 'true';

module.exports = {
  dependencies: adsEnabled
    ? {}
    : {
        'react-native-google-mobile-ads': { platforms: { android: null, ios: null } },
      },
};
