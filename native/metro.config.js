// Allows Metro to resolve shared project code and platform-specific assets.
const path = require("node:path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.watchFolders.push(path.resolve(__dirname, "../data"), path.resolve(__dirname, "../shared"), path.resolve(__dirname, "../web"), path.resolve(__dirname, "../public"));
module.exports = config;
