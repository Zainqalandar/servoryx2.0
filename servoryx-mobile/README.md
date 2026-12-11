# Servoryx mobile — React Native CLI foundation

React Native **0.89.0**, React **19.3.0**, New Architecture and Hermes. Keep both
native projects. Use **Node 26.15.0 / npm 11.21.3** and the existing npm lockfile.
The [P01 setup runbook](../documentation/implementation/06-local-setup.md) records
exact native versions, installation paths, checks and remaining host requirements.

From this directory:

```bash
npm ci --no-audit --no-fund
npm run typecheck
npm run lint
npm test -- --runInBand
npm start
```

P02 replaces the starter with the Servoryx theme, shared accessible controls,
component gallery and typed navigation shells. Development builds open the gallery;
release builds expose the public welcome screen. Role previews are development
fixtures with no session or access grants. See the
[mobile foundation guide](../documentation/implementation/07-mobile-foundation.md)
for component usage, dependency decisions and native validation requirements.

The Jest suite now contains 17 interaction/accessibility checks. These verify JS
behavior only; native layout/keyboard/gesture/screen-reader behavior still needs
devices. There is no API integration yet; public API configuration and real
session/client integration belong to P05.

## Android

Install JDK 17, SDK API 37.0, Build Tools 37.0.0, NDK 28.2.13676358 and CMake
3.30.5 following the runbook. Use the checked-in Gradle **9.4.1** wrapper; the
locked RN plugin uses AGP **9.2.1** and Kotlin **2.3.21**. No global Gradle or
React Native CLI is needed. Android minimum 24 is a source setting, not verified
device coverage.

From the repository root, `source scripts/android-env.sh` sets user-local defaults
or respects your existing JDK/SDK paths. Then, from `servoryx-mobile`, run
`npm run android` in another terminal with a booted emulator/authorized device.
For compile-only verification, run `./gradlew :app:assembleDebug --no-daemon`
from `android/` after installing the full toolchain.

Host API: `http://127.0.0.1:3000`. Android emulator:
`http://10.0.2.2:3000`. With one USB device, forward API and Metro independently:

```bash
adb devices -l
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8081 tcp:8081
adb reverse --list
```

The reversed API URL is `http://127.0.0.1:3000`. Wi-Fi devices need the host's LAN
IP and reachable port 3000. With multiple devices add `-s SERIAL`. Preserve the
existing debug-only HTTP behavior; release uses HTTPS. Host checks alone do not
prove device connectivity.

## iOS — CocoaPods

This checkout uses **CocoaPods**: `ios/Podfile`, `Gemfile`, `.bundle/config`, Pods
build settings and `[CP]` Xcode phases. No SPM package references/resolution exist.
Do not follow the former generic SPM scaffold instructions or reinitialize or
deintegrate this app.

On a Mac with Xcode, suitable Ruby/Bundler and the pinned Node/npm versions:

```bash
npm ci --no-audit --no-fund
bundle install
cd ios
bundle exec pod install
cd ..
npm run ios
```

Run Metro (`npm start`) in another terminal. Open the generated
`ios/ServoryxMobile.xcworkspace` for Xcode builds. Repeat `bundle exec pod install`
after native dependency changes, preserving resolved locks. `Gemfile.lock`,
`ios/Podfile.lock` and the generated workspace are absent; resolution/build still
needs a Mac. The RN helper declares iOS **15.1** / Xcode **16.1** minimums,
matching the checked-in deployment settings; verify resolved compatibility there.

Linux cannot run Xcode, Simulator, signing or archive checks. Ruby, Bundler and
CocoaPods are also absent on this host. Device/signing access and verification are
recorded in [progress](../documentation/implementation/PROGRESS.md).
