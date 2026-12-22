// Metro configuration: bundle the prebuilt SQLite Quran database and (for web preview) wasm.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('db', 'wasm');
module.exports = config;
