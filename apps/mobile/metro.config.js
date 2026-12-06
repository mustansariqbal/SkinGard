const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const root = path.resolve(__dirname, "../..");
const config = getDefaultConfig(__dirname);
config.watchFolders = [path.join(root, "src")];
config.resolver.nodeModulesPaths = [path.join(__dirname, "node_modules")];
module.exports = config;
