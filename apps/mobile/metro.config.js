const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Keep the pnpm workspace visible to Metro while resolving the app's
// dependencies from the mobile package and the workspace root.
config.watchFolders = [workspaceRoot];

module.exports = config;
