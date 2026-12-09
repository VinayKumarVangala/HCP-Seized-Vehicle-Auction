#!/usr/bin/env node
/**
 * Builds a signed release APK of SVAMS Field into mobile/dist/.
 *
 *   node scripts/build-apk.mjs            release build, screenshots blocked
 *   node scripts/build-apk.mjs --qa       QA build that allows screenshots (manual, testing)
 *
 * Signing: set SVAMS_SIGNING_PROPS to a keystore.properties file kept outside the repository
 * (default: ~/.svams-field/keystore.properties). See docs/mobile/BUILD.md.
 *
 * Windows: the NDK's CMake 3.22.1 ships ninja 1.10, which fails on paths over 260 characters
 * (React Native codegen paths reach 330). Set SVAMS_CMAKE_DIR to a copy of that CMake whose
 * bin/ninja.exe is ninja 1.12 or later (long-path aware); the script writes it to
 * android/local.properties as cmake.dir. See docs/mobile/BUILD.md.
 */
import { execSync } from "node:child_process"
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const mobile = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const qa = process.argv.includes("--qa")
const app = JSON.parse(readFileSync(join(mobile, "app.json"), "utf8")).expo

const env = { ...process.env }
env.ANDROID_HOME ??= join(process.env.LOCALAPPDATA ?? homedir(), "Android", "Sdk")
env.SVAMS_SIGNING_PROPS ??= join(homedir(), ".svams-field", "keystore.properties")
if (!existsSync(env.SVAMS_SIGNING_PROPS)) {
  process.stderr.write(`Signing file not found: ${env.SVAMS_SIGNING_PROPS}\n`)
  process.exit(1)
}
if (qa) env.EXPO_PUBLIC_ALLOW_SCREENSHOTS = "1"
else delete env.EXPO_PUBLIC_ALLOW_SCREENSHOTS

const run = (cmd, cwd) => execSync(cmd, { cwd, env, stdio: "inherit" })

const root = mobile

run("npx expo prebuild --platform android --clean --no-install", root)
// Generated android/ has no local.properties; give Gradle the SDK and, if set, the CMake.
// Forward slashes avoid .properties escaping of backslashes.
const slash = (p) => p.replace(/\\/g, "/")
const props = [`sdk.dir=${slash(env.ANDROID_HOME)}`]
if (env.SVAMS_CMAKE_DIR) props.push(`cmake.dir=${slash(env.SVAMS_CMAKE_DIR)}`)
writeFileSync(join(root, "android", "local.properties"), `${props.join("\n")}\n`)
const gradlew = join(root, "android", process.platform === "win32" ? "gradlew.bat" : "gradlew")
// ARM only: field phones are ARM; x86 is for emulators.
run(`"${gradlew}" app:assembleRelease --console=plain -PreactNativeArchitectures=arm64-v8a,armeabi-v7a`, join(root, "android"))

const out = join(mobile, "dist")
mkdirSync(out, { recursive: true })
const name = `svams-field-${app.version}${qa ? "-qa" : ""}.apk`
copyFileSync(join(root, "android", "app", "build", "outputs", "apk", "release", "app-release.apk"), join(out, name))
process.stdout.write(`\nBuilt dist/${name}\n`)
