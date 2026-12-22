/**
 * Config plugin: signs Android release builds with your upload key when one is provided,
 * and falls back to the debug key otherwise (handy for sideloadable test APKs).
 *
 * Provide the key through Gradle properties (~/.gradle/gradle.properties or -P flags)
 * or environment variables — never commit them:
 *   RAFIQ_UPLOAD_STORE_FILE      absolute path to the .jks / .keystore file
 *   RAFIQ_UPLOAD_STORE_PASSWORD
 *   RAFIQ_UPLOAD_KEY_ALIAS
 *   RAFIQ_UPLOAD_KEY_PASSWORD
 */
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// rafiq-release-signing';

function prop(name) {
  return `(findProperty('${name}') ?: System.getenv('${name}'))`;
}

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let gradle = cfg.modResults.contents;
    if (gradle.includes(MARKER)) return cfg;

    gradle = gradle.replace(
      /\nandroid \{/,
      `\n${MARKER}\ndef rafiqUploadStore = ${prop('RAFIQ_UPLOAD_STORE_FILE')}\n\nandroid {`,
    );

    gradle = gradle.replace(
      /signingConfigs \{\n(\s*)debug \{/,
      (_m, indent) =>
        `signingConfigs {\n${indent}release {\n` +
        `${indent}    if (rafiqUploadStore) {\n` +
        `${indent}        storeFile file(rafiqUploadStore)\n` +
        `${indent}        storePassword ${prop('RAFIQ_UPLOAD_STORE_PASSWORD')}\n` +
        `${indent}        keyAlias ${prop('RAFIQ_UPLOAD_KEY_ALIAS')}\n` +
        `${indent}        keyPassword ${prop('RAFIQ_UPLOAD_KEY_PASSWORD')}\n` +
        `${indent}    }\n` +
        `${indent}}\n${indent}debug {`,
    );

    // Only the release build type: the first `signingConfig signingConfigs.debug` after `release {` in buildTypes.
    const buildTypesAt = gradle.indexOf('buildTypes {');
    const releaseAt = gradle.indexOf('release {', buildTypesAt);
    const target = 'signingConfig signingConfigs.debug';
    const sigAt = gradle.indexOf(target, releaseAt);
    if (buildTypesAt < 0 || releaseAt < 0 || sigAt < 0) {
      throw new Error('withReleaseSigning: could not find the release signingConfig in app/build.gradle');
    }
    gradle =
      gradle.slice(0, sigAt) +
      'signingConfig rafiqUploadStore ? signingConfigs.release : signingConfigs.debug' +
      gradle.slice(sigAt + target.length);

    cfg.modResults.contents = gradle;
    return cfg;
  });
};
