# SVAMS Field: build, test and release

The app lives in `mobile/` (Expo SDK 58, React Native 0.88, TypeScript strict). Android only for now.

## Prerequisites (Windows)

- Node 20 or later, JDK 17 (`JAVA_HOME`), Android SDK (Android Studio) with platform 36 and build-tools 36.
- `ANDROID_HOME` = `%LOCALAPPDATA%\Android\Sdk` (the build script sets it if missing).
- The SVAMS Docker stack running (`docker compose up -d`), web on port 8080.
- If Gradle fails with `Unable to establish loopback connection`, the Windows temp path has spaces. Point Java at a plain folder:

```powershell
$env:TMP = "D:\tmp\gradle-tmp"; $env:TEMP = $env:TMP; $env:JAVA_TOOL_OPTIONS = "-Djava.io.tmpdir=D:\tmp\gradle-tmp -Djdk.net.unixdomain.tmpdir=D:\tmp\gradle-tmp"
```

- A first build downloads several GB of Gradle dependencies. If drive C is short of space, keep them on another drive:

```powershell
$env:GRADLE_USER_HOME = "D:\tmp\gradle-home"
```

- The NDK and build-tools versions are pinned to what is installed (`plugins/withAndroidToolchain.js`, options in `app.json`: NDK 28.2.13676358, build-tools 36.0.0). Without the pin, Expo 58 downloads NDK 27.1 (about 1 GB). Update both values together when the SDK on the build machine changes.
- The native libraries are built with CMake and ninja. The SDK's CMake 3.22.1 ships ninja 1.10, which fails on Windows paths over 260 characters (the repository path has spaces and is long). Use a copy of that CMake with ninja 1.12 or later and point the build at it:

```powershell
Copy-Item -Recurse "$env:LOCALAPPDATA\Android\Sdk\cmake\3.22.1" D:\tools\cmake-3.22.1
```

```powershell
pip install --target D:\tools\pyninja ninja; Copy-Item D:\tools\pyninja\bin\ninja.exe D:\tools\cmake-3.22.1\bin\ninja.exe -Force
```

```powershell
$env:SVAMS_CMAKE_DIR = "D:\tools\cmake-3.22.1"
```

`build-apk.mjs` writes `cmake.dir` into `android/local.properties` when `SVAMS_CMAKE_DIR` is set. The SDK's own CMake is left unchanged.

## Develop on a USB-connected phone

```powershell
cd mobile; npm install
```

```powershell
adb reverse tcp:8080 tcp:8080; adb reverse tcp:8081 tcp:8081
```

```powershell
$env:EXPO_PUBLIC_ALLOW_SCREENSHOTS = "1"; npx expo run:android
```

`adb reverse` lets the phone reach the Docker stack at `http://localhost:8080/api`, the app's default server. On Wi-Fi instead, enter `http://<PC LAN IP>:8080/api` under **Server settings** on the sign-in screen.

Checks before a commit:

```powershell
cd mobile; npx tsc --noEmit; npx expo-doctor
```

## Native patch: no gallery import in the document scanner

ML Kit's document scanner offers **Import from gallery** by default, which would let evidence come from the gallery. `mobile/patches/expo-camera+58.0.14.patch` turns it off (`setGalleryImportAllowed(false)`). It is applied by `patch-package` on every `npm install` (the `postinstall` script). Expo ships expo-camera precompiled, so `package.json` sets `expo.autolinking.android.buildFromSource` for it; without that the patch has no effect. When upgrading expo-camera, re-create the patch for the new version and check the scanner shows no gallery button.

## Demo over a Cloudflare quick tunnel

Run `quick-tunnel.bat` in the repository root while the Docker stack is up. It prints an address like `https://abc-xyz.trycloudflare.com`. On the phone, under **Server settings**, paste that address (the app adds `/api`) and tap **Test connection**. No `adb reverse` is needed. The address changes every time the tunnel restarts.

## Signed release APK

The signing key is kept outside the repository, in `%USERPROFILE%\.svams-field\` (`release.jks` and `keystore.properties`). **Back both files up securely.** Losing them means installed apps cannot be updated; leaking them lets someone sign a fake update.

```powershell
cd mobile; node scripts/build-apk.mjs
```

The APK is written to `mobile/dist/svams-field-<version>.apk`. `--qa` builds a variant that allows screenshots (for the manual and testing); never give the QA build to the field.

Before each release, raise `version` and `android.versionCode` in `mobile/app.json`.

## Publish a release

Releases are GitHub releases tagged `mobile-v<version>`, with the APK attached:

```powershell
gh release create mobile-v0.1.0 mobile/dist/svams-field-0.1.0.apk --target feat/v3 --title "SVAMS Field 0.1.0" --notes-file docs/mobile/RELEASE_NOTES.md
```

Install on a phone: download the APK from the release, allow installs from that source, open it. Or with USB: `adb install -r svams-field-0.1.0.apk`.

## Test accounts (demo data only)

The Docker stack seeds demo accounts when `SEED_DEMO=true`; see `server/src/db/seed-demo.ts`. Never use demo accounts on a public server.
