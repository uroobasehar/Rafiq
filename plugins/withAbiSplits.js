/**
 * Builds one smaller APK per processor type next to the universal APK:
 *   app-arm64-v8a-release.apk     most phones from the last ~8 years
 *   app-armeabi-v7a-release.apk   older 32-bit phones
 *   app-x86_64-release.apk        the Android emulator
 *   app-universal-release.apk     runs everywhere (largest)
 * The Google Play bundle (.aab) is not affected: Play already delivers only what each phone needs.
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARK = '// rafiq: abi splits';

module.exports = function withAbiSplits(config) {
  return withAppBuildGradle(config, (cfg) => {
    const src = cfg.modResults.contents;
    if (src.includes(MARK)) return cfg;
    const block = `
    ${MARK}
    splits {
        abi {
            enable true
            reset()
            include 'armeabi-v7a', 'arm64-v8a', 'x86_64'
            universalApk true
        }
    }
`;
    const anchor = /\nandroid\s*\{\n/;
    if (!anchor.test(src)) throw new Error('withAbiSplits: android { block not found in app/build.gradle');
    cfg.modResults.contents = src.replace(anchor, (m) => `${m}${block}`);
    return cfg;
  });
};
