// Learn more https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// Drizzle migrations are imported as .sql files (inlined by babel-plugin-inline-import).
config.resolver.sourceExts.push('sql');

// expo-sqlite on web runs a WebAssembly build of SQLite.
config.resolver.assetExts.push('wasm');

module.exports = config;
