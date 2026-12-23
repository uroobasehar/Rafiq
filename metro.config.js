// Metro configuration: bundle the prebuilt SQLite Quran database, the built-in PDF Mushaf and (for web preview) wasm.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('db', 'wasm', 'pdf');
module.exports = config;
