// Signs release builds with the department keystore named by SVAMS_SIGNING_PROPS at build time.
// The keystore and its passwords never enter the repository (S-006). Without the variable,
// release builds fall back to the debug key (for local testing only).
const { withAppBuildGradle } = require("expo/config-plugins")

const MARK = "// svams-release-signing"

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents
    if (g.includes(MARK)) return cfg
    g = g.replace(
      /signingConfigs \{/,
      `signingConfigs { ${MARK}
        release {
            def propsPath = System.getenv("SVAMS_SIGNING_PROPS")
            if (propsPath) {
                def p = new Properties()
                file(propsPath).withInputStream { p.load(it) }
                storeFile file(p.getProperty("storeFile"))
                storePassword p.getProperty("storePassword")
                keyAlias p.getProperty("keyAlias")
                keyPassword p.getProperty("keyPassword")
            }
        }`,
    )
    g = g.replace(
      /(release \{[^}]*?)signingConfig signingConfigs\.debug/s,
      `$1signingConfig System.getenv("SVAMS_SIGNING_PROPS") ? signingConfigs.release : signingConfigs.debug`,
    )
    cfg.modResults.contents = g
    return cfg
  })
}
