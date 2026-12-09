// Pins the NDK and build-tools versions the Expo root project uses, so builds reuse what is
// installed instead of downloading another NDK (about 1 GB). Change both together when the
// Android SDK on the build machine is updated.
const { withProjectBuildGradle } = require("expo/config-plugins")

module.exports = function withAndroidToolchain(config, { ndkVersion, buildToolsVersion }) {
  return withProjectBuildGradle(config, (cfg) => {
    const g = cfg.modResults.contents
    if (g.includes("// svams-toolchain")) return cfg
    cfg.modResults.contents = g.replace(
      'apply plugin: "expo-root-project"',
      `ext { // svams-toolchain\n  ndkVersion = "${ndkVersion}"\n  buildToolsVersion = "${buildToolsVersion}"\n}\n\napply plugin: "expo-root-project"`,
    )
    return cfg
  })
}
