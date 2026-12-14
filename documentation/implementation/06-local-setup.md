# P01 — reproducible local development

Setup baseline: **11 December 2026**, Ubuntu 26.10, Linux x86_64. Use the existing
API and React Native Community CLI projects. See [progress](PROGRESS.md) for actual
check results and missing native tools. These instructions do not imply a native
build has passed.

## Node and project dependencies

Use **Node 26.15.0 / npm 11.21.3** for both projects. The root `.nvmrc` pins Node;
each manifest records npm in `packageManager`. With an existing nvm installation,
run `nvm install` then `nvm use` from the repository root. nvm itself is optional;
the inspected machine already provides these Node/npm versions in `/usr/local/bin`.
Check `node --version` and `npm --version` before installing.

The locked RN 0.89.0 requires Node `^22.13.0 || ^24.3.0 || >=26.0.0`; its React
peer is `^19.3.0`, satisfied by React 19.3.0. Mobile's engine declaration now
matches RN. The API's older minimum alone is insufficient for the whole workspace.

From the repository root:

```bash
cd servoryx-api
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
cd ../servoryx-mobile
npm ci --no-audit --no-fund
```

Keep both `package-lock.json` files. `npm ci` recreates only the relevant project's
installed dependencies from its lock. Do not run blanket upgrades or use peer
conflict bypasses. Existing mobile transitive dependencies emit deprecation
warnings; they were preserved.

`MONGOMS_DISABLE_POSTINSTALL=1` skips the optional MongoMemoryServer binary download
during API installation; it does not disable tests. Tests using it later require
a separate downloadable, compatible MongoDB binary. P01's ordinary API install
was interrupted while downloading that optional 122.7 MB binary; the command
above then succeeded. Scarf analytics is disabled for this setup command.

## API and existing MongoDB

From `servoryx-api`, create local configuration only if absent:

```bash
if [ ! -f .env ]; then cp .env.example .env; fi
npm run setup:check-db
npm run typecheck
npm run build
npm run db:dev
npm run db:indexes
npm run dev:replica
```

The example targets `servoryx_dev` on the owned loopback replica at port 27018 and sets
`PORT=3000`. Preserve any existing `.env`. The explicit `dev:replica` command selects the local development replica. The diagnostic
only reads server metadata and the existing `items` count/index names; it never
prints the URI or document values. It makes no database writes.

The server binds to `0.0.0.0`; open `http://127.0.0.1:3000/api/test`,
`http://127.0.0.1:3000/api-docs/` and `http://127.0.0.1:3000/api-docs.json`.
`0.0.0.0` is a listener address, not the mobile API URL.

P01 connected to **MongoDB 9.0.8, standalone**, with the existing **3 `items`**
and `_id_` index. Compose declares `mongo:8`, but container ownership/image could
not be inspected because Docker socket permission is denied. Do not assume the
reachable server is that Compose service or attempt to replace it. If MongoDB is
already reachable, reuse it. On a machine with Docker access and no conflicting
listener, `docker compose up -d mongo` uses the existing named volume. Never run
`docker compose down -v`, drop collections or recreate the volume for setup.

Standalone MongoDB supports smoke/health/docs; P03 readiness intentionally returns
503 `TRANSACTIONS_REQUIRED`. Transaction workflows need P04's replica-set work.
Test databases must be separate and disposable. See [API configuration/contracts](08-api-foundation.md)
for current JSON, CORS, proxy, logging and shutdown settings.

## Android native toolchain

These are the existing project's required versions, not an installed-tool claim:

| Component | Version/source |
| --- | --- |
| JDK | 17; compatible with the project's AGP/Gradle |
| Platform Tools | 37.0.4 installed in P01; adb 1.0.41, build 17106620 |
| Gradle | 9.4.1, checked-in wrapper; no global Gradle installation |
| Android Gradle plugin | 9.2.1, locked `@react-native/gradle-plugin` version catalog |
| Kotlin | 2.3.21 |
| Android platform | API 37.0; compile/target 37, minimum 24 in source |
| SDK Build Tools | 37.0.0 |
| NDK | 28.2.13676358 (r28c) |
| CMake | 3.30.5, locked RN Android default; the first device build also installed 3.22.1 for a native dependency |
| Architecture/engine | New Architecture and Hermes enabled |

Official [AGP 9.2 compatibility](https://developer.android.com/build/releases/agp-9-2-0-release-notes)
specifies Gradle 9.4.1 and JDK 17 and supports API 37.0. Preserve these project
versions rather than copying older generic environment-guide SDK numbers.

Platform Tools were installed without sudo from Google's
`https://dl.google.com/android/repository/platform-tools_r37.0.4-linux.zip`,
verified against repository SHA-1 `ea47cb02c83c6194957d618fe62c3d68bccd7f38`, and
extracted under `$HOME/Android/Sdk/` without overwriting an existing installation.
`adb version` and daemon startup succeeded; `adb devices -l` returned an empty
list. Platform Tools alone do not supply SDK platforms, NDK or an emulator.

Install a JDK in a user-writable directory if system installation requires
unavailable sudo access. A pinned Linux x64 candidate from the official
[Adoptium API](https://api.adoptium.net/v3/assets/latest/17/hotspot?architecture=x64&image_type=jdk&os=linux&vendor=eclipse)
is [Temurin 17.0.21.1+2](https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.21.1%2B2/OpenJDK17U-jdk_x64_linux_hotspot_17.0.21.1_2.tar.gz),
SHA-256 `0b0ac5eab6db6abaec68c9913bcddb31321e5da411c45073d520d9c125e6f7b4`.
Verify the complete archive before extracting; use
`$HOME/.local/share/servoryx/jdk-17` for its contents, or set `JAVA_HOME` to an
existing compatible JDK. Do not overwrite an existing JDK installation.

Android Studio is optional for headless CLI commands. Its SDK Manager can install
the same packages. For the CLI path, the official
[Google SDK repository metadata](https://dl.google.com/android/repository/repository2-3.xml)
currently supplies command-line tools **24.0**, archive
`commandlinetools-linux-17093898_latest.zip`, SHA-1
`004febf4fc1c08a429c3a8bb9811ce5b48c69652`. Download it from
`https://dl.google.com/android/repository/`, verify the complete archive, and put
its `cmdline-tools` contents in `$HOME/Android/Sdk/cmdline-tools/24.0/`.
`bin/sdkmanager` must be directly inside that directory. The device-preview repair
has now installed and checksum-verified these tools; system OpenJDK 17.0.21.1 and
the Gradle wrapper execute successfully. See [progress](PROGRESS.md) for current
package downloads and native build/device evidence.

Command-line tools **24.0** changed this flow: `sdkmanager` is a compatibility
wrapper for [Android CLI](https://developer.android.com/tools/agents/android-cli),
which downloads on first use. Its `sdkmanager --licenses` prints that the option
is no longer needed and exits without recording acceptance. Do not treat that
exit code as a license check. Use the supported
[Android CLI SDK installer](https://developer.android.com/tools/agents/android-cli/commands/sdk_install)
for package management, and verify the subsequent Gradle build. In this repair,
the necessary license from Google's repository was recorded and verified with
the bundled official Android repository library; details are in progress.

After installing JDK/command-line tools, from the repository root:

```bash
source scripts/android-env.sh
java -version
javac -version
sdkmanager --version
android --no-metrics --sdk="$ANDROID_HOME" sdk install --no-downgrade \
  'platform-tools' 'platforms/android-37.0' 'platforms/android-35' 'build-tools/37.0.0' \
  'ndk/28.2.13676358' 'cmake/3.22.1' 'cmake/3.30.5'
android --no-metrics --sdk="$ANDROID_HOME" sdk list
cd servoryx-mobile/android
./gradlew --version
./gradlew :app:assembleCustomerDebug :app:assembleCompanyDebug --no-daemon
```

Install `emulator` separately when an emulator is needed; a USB physical-device
preview does not need an emulator or system image. Older command-line tool
versions with the Java SDK Manager still need their `sdkmanager --licenses` flow.

The repository lists `platforms;android-37.0`, not `platforms;android-37`.
Do not rename SDK directories or downgrade project SDK values to hide a build
error; record the exact Gradle failure if platform resolution needs further work.
The shell helper respects an existing `JAVA_HOME`/`ANDROID_HOME`, selects the
user-local JDK default only when its executable exists, exports matching
`ANDROID_SDK_ROOT`, and leaves shell profiles unchanged. Use `local.properties`
only for your own SDK location if necessary; it is ignored and machine specific.

For an emulator, use `sdkmanager --list` to select an actually available matching
`system-images;...;google_apis;x86_64` package, then install it and use
`avdmanager create avd` or Android Studio Device Manager. Do not invent an installed
image/AVD. Verify `emulator -accel-check`, `emulator -list-avds` and
`adb devices -l`. `/dev/kvm` is writable on the inspected host, but acceleration
and a booted emulator remain unverified. Physical devices need USB debugging,
computer authorization and appropriate Linux USB permissions.

Run Metro from `servoryx-mobile` with `npm start`. In another terminal with the
same Android environment, run `npm run android:customer` or `npm run android:company` against a booted emulator or
authorized physical device. TypeScript/lint/Jest success does not verify APK
compilation or device behavior.

## Host API and Metro networking

| Client | Development API URL | Conditions |
| --- | --- | --- |
| Host browser/curl | `http://127.0.0.1:3000` | API running on host |
| Android Studio emulator | `http://10.0.2.2:3000` | Emulator's special alias for host loopback |
| Android via USB/reverse | `http://127.0.0.1:3000` | `adb reverse tcp:3000 tcp:3000` on that device |
| Physical device over Wi-Fi | `http://HOST_LAN_IP:3000` | Same reachable LAN, host firewall permits TCP 3000 |
| iOS Simulator | `http://127.0.0.1:3000` | API on the same Mac; Linux API needs its LAN address |
| Physical iPhone | `http://HOST_LAN_IP:3000` | Reachable LAN and appropriate platform local-network policy |

`localhost` on an Android device refers to that device. Google's
[emulator address documentation](https://developer.android.com/studio/run/emulator-networking-address)
describes `10.0.2.2`. For one connected Android device:

```bash
adb devices -l
adb reverse tcp:8081 tcp:8081
adb reverse tcp:3000 tcp:3000
adb reverse --list
```

With multiple devices, select each command's target using `adb -s SERIAL`.
Metro's **8081** port is separate from the API's **3000** port; forwarding one
does not forward the other. Verify `/api/test` from the device browser before
debugging future API-client code. Host HTTP 200 alone does not prove device
reachability. Set the API origin in `.env.customer.debug` or `.env.company.debug`
as required and rebuild the selected variant. See the [demo startup](27-handover.md#run-both-apps).

The existing Android RN plugin allows HTTP for debug and disables it for release
through its generated host-specific network policy. iOS has
`NSAllowsArbitraryLoads=false` and `NSAllowsLocalNetworking=true`; do not enable
global arbitrary loads. Physical iOS routing/permission behavior must be checked
on a Mac/device when networking is implemented. Production uses HTTPS/WSS.

## iOS: actual CocoaPods setup

This repository uses **CocoaPods**. Evidence: `ios/Podfile`, root `Gemfile`,
`.bundle/config`, Pods xcconfig/library references and three `[CP]` Xcode build
phases. No Swift-package references, `Package.resolved`, generated workspace,
`Podfile.lock` or `Gemfile.lock` were present in the inspected checkout.
Do not run `spm add`, `spm update`, `spm deinit`, or reinitialize the app.

On a Mac, install Xcode and its selected command-line tools, a suitable Ruby and
Bundler, and the pinned Node/npm runtime. The locked RN CocoaPods helper declares
**iOS 15.1** and **Xcode 16.1** minimums; all four checked-in Xcode deployment
settings also say 15.1. These are source requirements; resolved Pods and an actual
build may impose further requirements.

From `servoryx-mobile` after `npm ci`:

```bash
xcodebuild -version
xcode-select -p
ruby --version
bundle --version
bundle install
cd ios
bundle exec pod install
cd ..
npm start
```

Then run `npm run ios:customer` or `npm run ios:company` in another terminal, or open
`ios/ServoryxMobile.xcworkspace` after Pods generate it. Use
[`pod install`, not `pod update`](https://guides.cocoapods.org/using/pod-install-vs-update.html).
Preserve the Gemfile's existing constraints; `bundle install` resolves them.
Commit the resulting `Gemfile.lock` and `ios/Podfile.lock` when a commit is
requested. Native dependency resolution is not yet reproducible until those
locks are generated and validated on a Mac. Do not fabricate locks on Linux.

Ruby, Gem, Bundler, CocoaPods, Xcode and `xcrun` are absent on the inspected Linux
host. Installing Ruby here would not supply Xcode or verify iOS. Simulator builds,
physical-device installation, archive and signing require a Mac/Xcode; device and
release signing also require the appropriate Apple access. Audience packaging
and real release signing belong to P23.

## P01 baseline command history

| Directory | Command | P01 interpretation |
| --- | --- | --- |
| API | `npm run typecheck`, `npm run build` | Existing starter compile/type checks |
| API | `npm run setup:check-db` | Read-only local connectivity/topology |
| API | `npm test` | Exit 0 with **0 tests**; no API test coverage |
| API | `npm run test:types` | Fails: `tsconfig.test.json` absent; P03/P04 |
| API | `npm run seed:auth`, `npm run seed:dashboard` | Targets absent; do not run or claim seeded data |
| Mobile | `npm run typecheck`, `npm run lint` | Source checks only |
| Mobile | `npm test -- --runInBand` | One existing starter render test |
| Mobile | `./node_modules/.bin/react-native info` | Diagnostic observations, not build verification |

At the P01 baseline, API tests and Postman files were absent. P03 now repairs the
test/types configuration, adds 25 meaningful Node/Supertest checks and a current
foundation Postman collection; `npm run openapi:validate` validates the contract.
See [P03 guide](08-api-foundation.md) and [progress](PROGRESS.md). The table above
is historical P01 evidence. P24 adds the isolated [`seed:demo` command and role walkthrough](27-handover.md). Current API/mobile checks and exact dependency versions are in [acceptance evidence](29-acceptance-evidence.md).

## P04 database setup — 12 December 2026

For current transaction-capable API development, follow the
[P04 database runbook](09-database-foundation.md): `npm run db:dev`,
`npm run db:indexes`, `npm run db:verify`, then `npm run dev:replica` from the API.
The new persistent user-owned replica set uses loopback 27018 and its own data
directory. The existing standalone/3 items on 27017 and the original volume remain
untouched; existing ignored `.env` is preserved. Local OpenSSL 3 compatibility
libraries were extracted only for MongoDB children. Native/device observations
above remain their original evidence and are not changed by this API phase.

## P06 media

See the [media setup and access guide](11-media.md) for provider configuration, native picker setup and live verification. SDK Platform 35 is required by the image picker alongside the existing SDK 37 platform.

For P11 provider setup, the optional Android map key and platform location
permissions, see [Customer discovery on mobile](16-customer-discovery-mobile.md).

For audience-specific environment files, Firebase registrations, signing and
release builds, see the [P23 packaging and deployment runbook](26-packaging-and-deployment.md).
