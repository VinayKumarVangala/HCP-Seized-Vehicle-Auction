// Metro config: lets the app import the web app's API types and permission list
// (../src/api) so they are shared, not copied (FEAT_MOBILE §7).
const path = require("path")
const { getDefaultConfig } = require("expo/metro-config")

const config = getDefaultConfig(__dirname)
const shared = path.resolve(__dirname, "../src/api")

config.watchFolders = [shared]
config.resolver.extraNodeModules = { "@shared": shared }
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")]

module.exports = config
