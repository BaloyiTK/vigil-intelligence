const { getDefaultConfig } = require("expo/metro-config");

// Expo SDK 52+ configures monorepo watching and dependency resolution itself.
// Avoid overriding watchFolders, which can interfere with pnpm workspace resolution.
module.exports = getDefaultConfig(__dirname);
