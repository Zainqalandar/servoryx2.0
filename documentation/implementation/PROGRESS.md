# Servoryx — implementation progress

Last updated **26 December 2026**. P24 handover is complete. P22 implementation and local acceptance evidence are recorded in the [requirement matrix](29-acceptance-evidence.md); release acceptance remains open for the outstanding P22 native and participant checks and P23 release verification.

## Planning completed

- Reviewed Chapters 1–3 and supporting database/wireframe/sequence/state diagrams.
- Inspected current API/mobile source, native configuration, manifests and lockfiles.
- Read-only local DB review: standalone `servoryx_local`, only `items` with 3 records and `_id` index; field/type metadata inspected without outputting document values.
- Created master plan, schema/access/consistency plan, UI specification, dependency/setup plan, 24 implementation prompts and root/API/mobile AI rules.
- Recorded user-requested Android+iOS extension; proposed shared code with Customer/Company native audiences and protected embedded Admin module.
- Existing API and mobile TypeScript checks passed. No new dependencies installed, product features implemented, native builds run or deployment performed.

## Phase tracker

Statuses: `PENDING`, `IN_PROGRESS`, `IMPLEMENTED_AWAITING_VERIFICATION`, `COMPLETE`, `BLOCKED`. Use COMPLETE only after that phase's required outcomes/checks are satisfied. Record unavailable platform evidence separately; independent later phases may proceed when requested without claiming the missing check passed.

| Phase    | Description                                     | Status   | Evidence / remaining work                  |
| -------- | ----------------------------------------------- | -------- | ------------------------------------------ |
| Planning | Review, rules, full plan and sequential prompts | COMPLETE | This pack; docs/link checks recorded below |
| P01      | Existing project/development foundation         | IN_PROGRESS | Android toolchain/build/device preview now pass (12 December evidence below); API/device and Mac/iOS requirements remain |
| P02      | Design system and mobile navigation shells      | IMPLEMENTED_AWAITING_VERIFICATION | Pen.dev gallery, controls and role shells translated into the app. Remaining native accessibility/keyboard and iOS checks are open. |
| P03      | API foundation and contracts                    | COMPLETE | Validated config, HTTP/error/DTO boundaries, health/readiness and shutdown; 25 tests, build/types and OpenAPI pass; local standalone readiness correctly 503 |
| P04      | Replica set, schemas/indexes and DB tests       | COMPLETE | Persistent 8.2.11 replica on 27018; 24 typed validated collections; 16 DB + 25 API tests, real rollback/commit, preserved legacy data |
| P05      | Auth and mobile secure sessions                 | IMPLEMENTED_AWAITING_VERIFICATION | Pen.dev account flows translated into the app. Prior 50 API tests and ARM64 debug build plus 23 current mobile tests passed. Full device auth and iOS build checks remain. |
| P06      | Public/restricted media                         | IMPLEMENTED_AWAITING_VERIFICATION | Managed uploads, scoped access and preview. Live Cloudinary profile photo upload and download passed; live PDF/URL expiry and native iOS checks remain. |
| P07      | Company verification APIs                       | COMPLETE | Owner draft/history, Admin decisions, scoped evidence, fixtures, 7 P07 tests and 63 passing API tests overall. |
| P08      | Business/branch/catalogue APIs                  | COMPLETE | Verified-Owner profiles, scoped branches and catalogue, safe pricing, history-preserving deactivation. 7 P08 cases and 70 passing API tests. |
| P09      | Manager invitation/access APIs                  | COMPLETE | Single-use invitations, atomic enrollment, tenant grants, scoped catalogue/media; 8 P09 cases and 78 passing API tests. |
| P10      | Discovery/profile APIs                          | COMPLETE | Anonymous public DTOs, indexed saved-location search, scoped cursors, visibility and effective pricing. 7 P10 cases and 85 passing API tests. |
| P11      | Customer exploration mobile                     | IMPLEMENTED_AWAITING_VERIFICATION | Pen.dev flow, Android ARM64 build and USB discovery/profile checks pass. Live Google tiles, native location prompting and iOS runtime remain open. |
| P12      | Owner operations mobile                         | IMPLEMENTED_AWAITING_VERIFICATION | P07/P08 integration, Android build and USB workflow pass. Live Cloudinary, configured map pin and iOS runtime checks remain open. |
| P13      | Manager access/workspace mobile                 | IMPLEMENTED_AWAITING_VERIFICATION | Android build, enrollment, scoped pricing and revocation/Back smoke pass. Native iOS verification remains open. |
| P14      | Atomic inquiries/messages REST                  | COMPLETE | Scoped inbox/history, atomic writes and retry recovery. Nine P14 tests and 96 passing API tests overall. |
| P15      | Inquiry/chat mobile                             | IMPLEMENTED_AWAITING_VERIFICATION | Pen.dev, 50 mobile tests and Android Customer–Owner exchange pass. Native iOS verification requires macOS/Xcode. |
| P16      | Secure real-time/reconnect                      | IMPLEMENTED_AWAITING_VERIFICATION | 104 API and 52 mobile tests pass. Live delivery and foreground recovery verified on Android 14. Native iOS verification requires macOS/Xcode. |
| P17      | Durable notifications/push                      | IMPLEMENTED_AWAITING_VERIFICATION | Live FCM and signed iOS/APNs checks require configured Firebase apps and signing access. |
| P18      | Reviews/ratings                                 | IMPLEMENTED_AWAITING_VERIFICATION | Review APIs and weighted ratings verified. Android Customer and Owner smoke checks pass. Native iOS requires macOS/Xcode. |
| P19      | Informational products                              | IMPLEMENTED_AWAITING_VERIFICATION | Scoped publishing, media and Customer galleries implemented. Live Cloudinary and native iOS verification remain open. |
| P20      | Scoped analytics                                | IMPLEMENTED_AWAITING_VERIFICATION | Real activity, grant-scoped dashboards, API and mobile interaction checks pass. Android Owner dashboard and scope switching verified. Native iOS requires macOS/Xcode. |
| P21      | Complete Admin/reporting                        | IMPLEMENTED_AWAITING_VERIFICATION | Admin/reporter workflows implemented. 26 API and 68 mobile tests pass. Android Admin correction and report resolution verified. Live provider and native iOS verification remain open. |
| P22      | System quality/acceptance                       | IMPLEMENTED_AWAITING_VERIFICATION | Isolated cross-role integration, measured local API targets, Android Customer–Owner journey and live restricted storage checked. Native iOS and first-time participant acceptance remain open. |
| P23      | App audiences/deployment/release                | IMPLEMENTED_AWAITING_VERIFICATION | Both Android debug builds and device links verified. Local HTTPS/worker smoke passed. Release signing, hosted deployment, verified public links, live push and native iOS remain open. |
| P24      | Documentation/demo/handover                     | COMPLETE | Reproducible local setup, isolated demo seed, role guides, current versions, academic figures and 52 evidence mappings. Release blockers remain under P22/P23. |

## Planning verification evidence (historical)

Planning-pack validation passed: 13 Markdown documents, 35 local links, balanced
code fences, sequential prompts P01–P24, matching master/progress phase tables and
traceability for all 18 functional requirements. No implementation tests were added
for this documentation-only change.

| Check                                         | Result                                                                              |
| --------------------------------------------- | ----------------------------------------------------------------------------------- |
| API `./node_modules/.bin/tsc --noEmit`        | PASS, existing code                                                                 |
| Mobile `./node_modules/.bin/tsc --noEmit`     | PASS, existing code                                                                 |
| Local MongoDB metadata connection             | PASS; standalone, 1 existing collection/3 records                                   |
| Docker container inspection                   | UNAVAILABLE; socket permission denied; DB itself was reachable                      |
| Android native build/runtime                  | NOT RUN; Java/adb not found on current PATH; broader SDK inspection deferred to P01 |
| iOS native build/runtime                      | NOT RUN; Linux host, no Xcode                                                       |
| New provider integrations / release artifacts | NOT IMPLEMENTED                                                                     |

## Decisions to carry forward

| Decision                | Current plan                                                                                               |
| ----------------------- | ---------------------------------------------------------------------------------------------------------- |
| Platforms               | Android and iOS                                                                                            |
| Mobile packaging        | One shared codebase; Customer and Company builds; Admin in Company audience                                |
| Implementation language | Existing TypeScript                                                                                        |
| Owner cardinality       | One company per Owner account; planning assumption                                                         |
| Account roles           | Single role/account; conflicting-role invite acceptance rejected                                           |
| Manager inheritance     | Explicit action on business can cover child branches; branch grant never grants shared business operations |
| Currency                | Explicit branch currency; override required when base currency differs; no implicit conversion             |
| Maps                    | Google Android / Apple iOS display; saved branch data drives search; location is opt-in                    |
| Design                  | Editable Pen.dev canvases before React Native UI changes; shared navy/teal/warm-neutral tokens and native typography |
| Database                | Preserve existing data; transaction-capable replica set before atomic workflows                            |

## P01 — 11 December 2026

### Outcomes and changed areas

- Initial `git status --short` was empty; there were no staged/unstaged user changes in this execution. No reset, scaffold replacement, commit or database mutation was performed. Earlier planning observations about staged work describe that earlier review, not this starting tree.
- Selected the already available **Node 26.15.0 / npm 11.21.3**. Added root `.nvmrc`, both manifests' `packageManager`, `typecheck` scripts and API `setup:check-db`. Aligned mobile's Node engine with locked RN (`^22.13.0 || ^24.3.0 || >=26.0.0`). React 19.3.0 satisfies RN's `^19.3.0` peer.
- Reinstalled both projects from existing npm v3 lockfiles. No dependency/version upgrades or new npm dependencies. API lock is byte-identical to its initial hash; mobile lock changes only its root Node engine field. Full `npm ls --depth=0` passed in both projects.
- Added the API's read-only `scripts/check-db.cjs` diagnostic and `PORT=3000` to `.env.example`. Existing `.env` was preserved and never printed. The diagnostic emits metadata/counts/index names only and sanitizes driver failures.
- Installed checksum-verified Android Platform Tools **37.0.4**, adb **1.0.41 / 37.0.4-17106620**, at `/home/zainqalandar/Android/Sdk/platform-tools`. Added opt-in `scripts/android-env.sh`; no shell profile, system PATH, global CLI or user group modifications.
- Replaced misleading generic SPM/Yarn setup instructions with actual npm/CocoaPods instructions. Added [P01 local runbook](06-local-setup.md), corrected API/mobile/root READMEs and the dependency/setup plan. Documented API vs Metro forwarding, emulator `10.0.2.2`, physical-device LAN/USB routing and debug HTTP boundaries.
- Product source, API contracts, app screens, native build settings, Docker Compose and all existing data remain unchanged. No P02 or later feature work was started.

### Actual toolchain and availability

| Area | Exact observation |
| --- | --- |
| Host | Ubuntu 26.10 / Linux 7.3.0-15-generic, x86_64; user-local installation permitted |
| Node / npm | 26.15.0 / 11.21.3, `/usr/local/bin` |
| API | Express 5.3.0, Mongoose 9.13.4, TypeScript 5.9.3, tsx 4.23.15 |
| Mobile | RN 0.89.0, React/renderer 19.3.0, CLI 21.1.2, TypeScript 6.0.3; safe-area-context 5.11.1 |
| Existing mobile checks | Jest 29.7.0, ESLint 8.57.1, Prettier 2.8.8 |
| Gradle / AGP / Kotlin | Wrapper 9.4.1, locked RN plugin catalog AGP 9.2.1, Kotlin 2.3.21; execution blocked by missing Java |
| Required Android SDK | compile/target 37, min 24; repository package `platforms;android-37.0`, Build Tools 37.0.0, NDK 28.2.13676358, RN CMake default 3.30.5; all still missing |
| Installed Android tool | Platform Tools 37.0.4; `adb version` succeeds and daemon starts; no connected devices |
| Missing Android tools | Java/javac, Android Studio, sdkmanager/avdmanager, SDK platform/build tools, NDK, CMake, emulator and system image/AVD. Checked PATH, standard system/user SDK/JDK/Studio locations and snap/toolbox locations. No preexisting SDK/JDK found. |
| Permissions | `sudo -n true`: interactive authentication required. Docker 29.10.1 CLI exists but socket access denied; current groups lack Docker access. `/dev/kvm` exists and is writable; emulator acceleration cannot be checked without emulator. |
| MongoDB | mongosh 2.14.3; reachable server **9.0.8**, writable standalone, 3 `items`, `_id_` index. Compose declares `mongo:8`; runtime image/container ownership unverified due socket denial. No volume/image change or replica-set conversion. |
| iOS source | CocoaPods Podfile/Gemfile and `.bundle/config`; Pods xcconfig/library references and `[CP]` build phases; no SPM references/resolution. No Gemfile.lock, Podfile.lock or generated workspace. |
| iOS requirements | RN helper and Xcode project source minimum iOS 15.1; RN helper minimum Xcode 16.1. Ruby/gem/Bundler/CocoaPods and Xcode/xcrun absent; actual dependency resolution, simulator/device builds, signing/archive need Mac/Xcode. Existing Gemfile constraints preserved. |
| Other tools | Watchman absent; Metro's existing fallback works. No global Gradle or global React Native CLI; neither is required. |

### Installation attempts and checks

Commands below run from their named project unless marked root. No absent seed
command was executed and no tests ran against the local development DB.

| Command/check | Actual result |
| --- | --- |
| API `npm ci --no-audit --no-fund` | Interrupted with SIGTERM during optional MongoMemoryServer MongoDB 8.2.11 binary download (122.7 MB); not counted as success. |
| API `MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund` | PASS, 229 packages in 4s; optional test binary download deferred, not tests disabled. Existing install-script policy warnings recorded; no blanket approvals/bypasses added. |
| Mobile `npm ci --no-audit --no-fund` | PASS, 862 packages in 17s; existing transitive deprecation warnings, no upgrades. |
| Both `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` | PASS; metadata synchronized with no package-version churn. |
| Both `npm ls --depth=0` / lock-root consistency | PASS; installed direct deps match, manifests/lock root dependency and engine fields match. |
| API `npm run typecheck`, `npm run build` | PASS. |
| API `npm run setup:check-db` (before/after setup) | PASS, server 9.0.8, standalone, 3 existing items, `_id_`; no document content printed. |
| API `MONGODB_URI=mongodb://127.0.0.1:1/servoryx_p01_unreachable npm run setup:check-db` | Expected exit 1; sanitized `MongooseServerSelectionError` only, no URI/driver details or data printed. |
| Compiled API smoke: spawned `node dist/server.js` with `PORT=3100`, fetched `/api/test`, `/api-docs/`, `/api-docs.json`; `@apidevtools/swagger-parser.validate` | PASS, expected starter DTO, HTTP 200 and valid OpenAPI; only the temporary process was stopped. Existing host `GET http://127.0.0.1:3000/api/test` also HTTP 200. |
| API `npm test` | Exit 0, **0 tests / 0 suites / 0 passes**. No API test coverage; `tests/` has zero files. |
| API `npm run test:types` | FAIL, TS5058: `tsconfig.test.json` absent. Owned by P03/P04. |
| API seed/Postman inspection | `src/scripts/seed-auth-demo.ts`, `seed-dashboard-demo.ts` and `postman/` absent; seeds not run, no sample data claimed. |
| Mobile `./node_modules/.bin/tsc --noEmit` and new `npm run typecheck` | PASS. |
| Mobile `npm run lint` | PASS. |
| Mobile `npm test -- --runInBand` | PASS, 1 suite / 1 existing starter render test. No native/product interaction coverage claimed. |
| Metro smoke: spawned `node node_modules/react-native/cli.js start --port 8082` with `CI=1`, fetched `/status` | PASS, `packager-status:running`; temporary process group stopped. No device/Metro connection claimed. |
| Mobile `./node_modules/.bin/react-native info` | Exit 0; confirms locked versions, missing Java/Android Studio/SDK/Ruby/Watchman. Its iOS architecture/engine summary is not reliable build evidence on Linux; source enables New Architecture. |
| Root `source scripts/android-env.sh`; `adb version`, `adb devices -l` | PASS: adb version above; device list empty. |
| `adb reverse --list` | Cannot verify: no devices/emulators found. No forwarding/device reachability claimed. |
| Android `./gradlew --version` | FAIL, Java/JAVA_HOME unavailable; no Gradle distribution/native build run. |
| API `docker compose ps` | Permission denied on `/var/run/docker.sock`; no container/volume inspection or mutation. |
| iOS `bundle install` / `pod install` / build | NOT RUN: Linux, Ruby/Bundler/CocoaPods/Xcode absent. No resolved lock/build/signing claims. |
| Root `git diff --check`, `bash -n scripts/android-env.sh`, `node --check servoryx-api/scripts/check-db.cjs` | PASS. Shell defaults/custom path smoke passed; temporary API 3100 / Metro 8082 listeners closed. |
| Markdown/lock verification (Python metadata checks) | PASS: 12 Markdown files, 35 local links, balanced fences; all locked package versions identical to HEAD; API lock byte-identical to initial hash. |

Official documentation and locked source were checked before tooling selection:
[RN environment](https://reactnative.dev/docs/set-up-your-environment),
[AGP 9.2](https://developer.android.com/build/releases/agp-9-2-0-release-notes),
[Gradle Java compatibility](https://docs.gradle.org/current/userguide/compatibility.html),
[SDK Manager](https://developer.android.com/tools/sdkmanager),
[Google package metadata](https://dl.google.com/android/repository/repository2-3.xml),
[Adoptium](https://adoptium.net/installation/linux/),
[CocoaPods](https://guides.cocoapods.org/using/using-cocoapods.html).
Project versions override generic tutorial examples; no broad upgrades were made.

Rootless native-download attempts:

- Temurin Linux x64 `OpenJDK17U-jdk_x64_linux_hotspot_17.0.21.1_2.tar.gz` from the official Adoptium release, `curl --fail --location --connect-timeout 10 --max-time 240 --silent --show-error`: **exit 28**, 30,864,570 / 193,630,735 bytes. Partial archive not extracted or installed.
- Google `commandlinetools-linux-17093898_latest.zip` (CLI tools 24.0), same flags with `--max-time 180`: **exit 28**, 10,189,896 / 172,115,615 bytes. Official Google redirector retry with `--continue-at -` also timed out after 180s, adding 3,275,682 bytes. Partial archive not extracted or installed.
- Alternative user-local Ubuntu `apt-get download openjdk-17-jdk-headless openjdk-17-jre-headless` candidate `17.0.21.1+2-1~26.10.1` was interrupted (exit 143) during slow transfer; no package/system installation. No authentication or system permission was bypassed.
- Google `platform-tools_r37.0.4-linux.zip`, 9,562,182 bytes: download completed; verified repository SHA-1 `ea47cb02c83c6194957d618fe62c3d68bccd7f38`, extracted only into previously absent user-local `platform-tools/`; adb works.
- Downloaded/partial archives stayed in `/tmp/servoryx-p01-*`; no background download or build was left running. Exact candidates/checksums and installation paths are in the runbook. Large-tool downloads must finish before Android build verification.

### Remaining work and next prompt

P01 is **not complete**: finish/install JDK + Android command-line tools, SDK,
Build Tools, NDK/CMake and an emulator/image (or authorize a physical device),
then run Gradle compile, Metro/device and API/device checks. Resolve Ruby/Pods
locks and compile/run on an available Mac; signing requires Apple access.
Record those outcomes separately. Slow/incomplete downloads and absent Mac
capabilities are actual limitations, not passing native checks.

Next requested product phase: **P02 — design system and mobile navigation shells**.
Do not automatically start it. Its source work can proceed when requested, while
native verification remains tracked. API test/config work stays in P03/P04 and
seed commands stay unavailable until implemented in their owning phases.

## P02 — 11 December 2026

### Outcomes and changed areas

- Replaced `NewAppScreen` with the Servoryx mobile foundation. Shared light tokens match the navy/teal/warm-neutral design; semantic dark preview, native typography, spacing/radius/sizes, safe-area layouts and live reduced-motion handling are in `src/theme/` and `src/components/`.
- Added accessible minimum-size buttons/icon buttons, labelled/password/multiline/search/select fields, cards, headers, badges, chips, dividers, keyboard form and bottom action bar. Feedback includes static skeleton/loading, empty, retryable error, offline, unavailable, permission-changed and dismissible notice components.
- Added scrollable sheets with close/escape/Android-back handling, background accessibility isolation, heading focus and optional return focus. Component interaction tests exercise selection, cancellation and form retention; native portal/gesture/keyboard geometry still needs devices.
- Added typed Customer and Company tab foundations, with Owner/Manager/Admin layouts. Gallery previews are explicitly unauthenticated. Release registers only the public welcome route; no role selector, private workspace, API mock, account, fake statistics or auth implementation is shipped.
- Isolated all example values and preview routes in `src/development/`; conditional `__DEV__` require removes that graph from release bundles. Real controls and React Navigation are used in tests. Production/shared copy is centralized in `src/content/copy.ts`; no API/OpenAPI changes were needed.
- Installed exact P02 dependencies, reused Safe Area 5.11.1 and React/renderer 19.3.0, removed only the replaced `@react-native/new-app-screen`. No preexisting locked package version was upgraded; 60 package nodes added, one starter package removed.
- Configured Worklets Babel plugin last, GestureHandlerRootView/entry initialization, Android Screens fragment restoration and React Navigation 7's predictive-back opt-out. iOS retains CocoaPods autolinking; six native dependencies (including existing Safe Area) resolve for both platforms in RN CLI config.
- Added [mobile foundation guide](07-mobile-foundation.md), updated setup/dependency and root/mobile index documentation. Existing P01 work is preserved; this phase issued no staging, reset or commit commands. API, database, `.env`, P01 toolchain script and native scaffold identities were preserved. P03 has not started.

### Installed versions and compatibility decisions

| Packages | Versions / evidence |
| --- | --- |
| React Navigation native / native-stack / bottom-tabs | 7.5.3 / 7.21.2 / 7.22.1; stable v7, matching peers |
| Screens | 4.31.0; Fabric RN 0.86+ support and native-stack v7 from official table |
| Gesture Handler | 2.33.1; retains the 2.x APIs consumed by Bottom Sheet; peer/source/JS compatibility checked, native compilation pending |
| Reanimated / Worklets | 4.8.1 / 0.14.1; installed compatibility tables explicitly include RN 0.89 and this pairing; New Architecture already enabled |
| Bottom Sheet | 5.2.14; Reanimated 4 / Gesture Handler 2 peers satisfied |
| SVG / Lucide | 15.16.2 / 1.90.0; SVG ^15 peer satisfied; public per-icon subpaths avoid importing the full icon catalogue |
| RNTL (dev) | 13.3.3; Jest 29 and existing React/renderer 19.3.0 peers; no unnecessary v14 renderer migration |

Official setup/compatibility/exports sources and fuller reasons are linked in the
[foundation guide](07-mobile-foundation.md). Metadata and JS compatibility do
not constitute Android/iOS binary verification.

### Commands and actual results

From `servoryx-mobile` unless specified:

| Command / check | Result |
| --- | --- |
| `npm install --save-exact @react-navigation/native@7.5.3 @react-navigation/native-stack@7.21.2 @react-navigation/bottom-tabs@7.22.1 react-native-screens@4.31.0 react-native-gesture-handler@2.33.1 react-native-reanimated@4.8.1 react-native-worklets@0.14.1 @gorhom/bottom-sheet@5.2.14 react-native-svg@15.16.2 lucide-react-native@1.90.0 --no-audit --no-fund` | PASS, 45 packages added; no force/peer bypass. |
| `npm install --save-dev --save-exact @testing-library/react-native@13.3.3 --no-audit --no-fund` | PASS, 15 packages added. |
| `npm uninstall @react-native/new-app-screen --no-audit --no-fund` | PASS; starter replaced and unused import removed. |
| Clean lockfile reinstall: `npm ci --no-audit --no-fund` | PASS, 921 packages in 28s. Existing transitive deprecation warnings preserved; no broad upgrade. |
| `npm run typecheck` | PASS. RN 0.89's generated host ref types used for text/input refs. |
| `npm run lint` | PASS, no source warnings/errors in final run. |
| `npm test -- --runInBand` | PASS, **4 suites / 17 tests**, no snapshots. Covers duplicate/busy/disabled actions, field error/retention, password visibility, select/close/back, retry/refresh, local reset cancellation/confirmation, semantic theme contrast, live reduced motion, safe-area/large-text configuration, all four role tab layouts and release entry isolation. |
| `./node_modules/.bin/prettier --check App.tsx index.js babel.config.js jest.config.js jest.setup.js src __tests__` | PASS. |
| `npm ls --depth=0`, full `npm ls --all --json` | PASS; full tree exit 0, `problems: []`; no forced dependency resolution. |
| Installed Reanimated/Worklets `compatibility.json` check | PASS: Reanimated 4.8.x includes RN 0.89 and Worklets 0.14.x; Worklets 0.14.x includes RN 0.89. |
| `node node_modules/react-native/cli.js config` (parsed, summarized) | PASS: Gesture Handler, Reanimated, existing Safe Area, Screens, SVG and Worklets each have Android + iOS autolinking entries. |
| `./node_modules/.bin/react-native bundle --platform android --dev true --entry-file index.js --bundle-output /tmp/servoryx-p02-android.dev.bundle --assets-dest /tmp/servoryx-p02-assets/android-dev --max-workers 2` | PASS, gallery included; 8,651,427-byte JS bundle / 24 assets. |
| `./node_modules/.bin/react-native bundle --platform android --dev false --entry-file index.js --bundle-output /tmp/servoryx-p02-android.release.bundle --assets-dest /tmp/servoryx-p02-assets/android-release --max-workers 2` | PASS, 5,200,368-byte JS bundle / 19 assets. |
| `./node_modules/.bin/react-native bundle --platform ios --dev false --entry-file index.js --bundle-output /tmp/servoryx-p02-ios.release.bundle --assets-dest /tmp/servoryx-p02-assets/ios-release --max-workers 2` | PASS, 5,188,872-byte JS bundle / 15 assets. **JS only; not an Xcode build.** |
| Release bundle fixture-marker inspection (Python) | PASS on Android and iOS: gallery notice, DevelopmentNavigator, example validation notice, Manager preview and reset-form markers absent. |
| Root `source scripts/android-env.sh`; `adb devices -l` | Empty device list; no emulator/device runtime or screenshot evidence. |
| Android `./gradlew :app:assembleDebug --no-daemon` | FAIL before compilation: Java/JAVA_HOME unavailable. SDK platform/Build Tools/NDK/CMake/emulator remain missing from P01. |
| iOS dependency resolution/build | NOT RUN: Linux host, Ruby/Bundler/CocoaPods/Xcode absent; Mac required. No Pod/Gem locks fabricated. |
| Root `git diff --check`, Markdown/link/lock/index checks | PASS: 13 Markdown files / 43 local links / balanced fences; manifest-lock consistency; no existing package-version changes; captured index and unrelated P01/API files preserved. |

Jest uses official RN/Gesture/Safe Area setup, documented Reanimated/Worklets
resolver, real Lucide/SVG components and a test-only sheet/portal boundary. It
does not verify native dragging, animation, keyboard geometry or screen readers.
Gesture Handler's official Jest mock warns about deprecated DrawerLayoutAndroid;
the app does not use a drawer. Metro emitted terminal NO_COLOR/FORCE_COLOR
warnings; bundle commands still succeeded. No warnings were concealed by package
upgrades or blanket mocks.

### Remaining verification and next prompt

P02 stays **IMPLEMENTED_AWAITING_VERIFICATION**, not COMPLETE. Finish the P01
Android toolchain, compile/run the app and validate real safe areas, keyboard,
320–430 layouts, large accessibility text, sheet gestures/focus, TalkBack and OS
reduced motion. On a Mac resolve/install Pods, compile/run and validate Simulator/
device layouts, native back and VoiceOver. Source minimums and JS bundles do not
prove platform support. Android predictive back is opted out per current v7
guidance; actual target-37 native behavior remains to be checked. Light/dark
screenshots and visual review are unrun, with no fabricated evidence.

Next requested prompt: **P03 — API foundation and contracts**. Do not automatically
start it. Auth/session-gated production navigation and API state integration remain
P05; Customer/Company native audience packaging remains P23.

## P03 — 11 December 2026

### Outcomes and changed areas

- Initial working tree/index were clean. Preserved the index and unrelated/mobile files; no staging, commit, reset, scaffold replacement, database mutation or volume/container change. Existing ignored `.env` was never edited or printed.
- Added pure validated configuration, safe configuration failures and documented `.env.example` defaults. Only `server.ts` loads dotenv/registers process handlers. `createApp` import does not connect, listen, load env, log or register handlers; tests verify that boundary.
- Added UUID request correlation, JSON Pino/Pino HTTP logs with credential redaction and metadata-only serializers. Raw URL/path/query, headers, bodies, private content and exception message/stack/cause are excluded. Response completion logs retain the actual public error classification/severity; partial-response failures close the connection without Express fallback error disclosure.
- Configured strict bounded JSON, URL/header/time limits, exact browser origin allowlist, explicit proxy IP/CIDR trust (universal /0 rejected), Helmet and per-process/IP API rate limits with standard headers. Native/no-Origin requests remain supported; browser CORS is not authorization or device routing. Upload/auth-specific policies stay in their owning phases.
- Replaced the disconnected-database heuristic with typed cause-based errors: validation/cast 400, duplicate-key 409, actual Mongo connectivity/operation timeout 503, unknown exceptions 500, and stable 404/413/414/415/429 responses. Unknown routes and unrelated errors no longer become database 503s.
- Established `/api/v1/health` and `/api/v1/ready`, success/error DTOs, UTC millisecond timestamps, bounded decimal-string money and versioned cursor pagination helpers. No fake domain/list/auth endpoints were added. Existing `/api/test` response and `/api-docs`/`/api-docs.json` endpoints remain available.
- Readiness probes actual writable/session/topology capabilities; the current standalone intentionally returns 503 `NOT_READY` / `TRANSACTIONS_REQUIRED`. Startup validates configuration and writable DB before listening; graceful SIGINT/SIGTERM drains HTTP before disconnect, bounds stalled HTTP/DB shutdown and reports timeout/fatal exit 1.
- Repaired Node test types and added meaningful Node/Supertest tests, a separate test tsconfig and `openapi:validate`. Expanded OpenAPI to 5 current paths and shared error/money/page/date schemas, added a current 5-request Postman collection and [API foundation guide](08-api-foundation.md). Updated API/root/setup/dependency documentation. Mobile has no API consumer yet; P05 must consume these contracts.

### Dependencies and conventions

- Installed exact **pino 10.4.0** and **pino-http 11.0.0**, after official documentation/npm engine/dependency checks. Pino HTTP uses Pino ^10; the tree resolves one shared Pino. Transitive thread-stream 4.2.1 needs Node ≥20, satisfied by **26.15.0** / npm **11.21.3**. Existing Zod, Express middleware, Node/Supertest and Swagger Parser were reused.
- Lock comparison: **255 preexisting non-root package nodes retain their versions**, 15 nodes added, no removals or broad upgrades. Manifest/lock dependency and engine metadata agree; full npm tree has no problems.
- Money's documented initial allowlist is PKR/USD/GBP/EUR/AED/SAR, exactly two fraction digits, at most 12 integer digits, zero allowed; no float conversion or currency conversion. Other precisions/currencies require an explicit contract update. Decimal128 persistence remains P04.
- Pagination defaults to 20, rejects limits outside 1–100, repeated/unknown inputs and malformed/noncanonical cursors. Future repositories must reapply tenant/visibility/filter predicates with `createdAt DESC, _id DESC` and limit+1 lookahead. Codec tests do not claim an implemented tenant-safe repository.

### Commands and actual results

From `servoryx-api` unless marked root:

| Command/check | Actual result |
| --- | --- |
| `node --version`, `npm --version`; npm metadata and official middleware/logging docs | 26.15.0 / 11.21.3; compatible selected dependencies, no peer/engine bypass. References are linked in the foundation guide. |
| `npm install --save-exact pino@10.4.0 pino-http@11.0.0 --no-audit --no-fund` | PASS, 15 packages added. Existing install-script policy warnings for Scarf/esbuild/MongoMemoryServer remain; no blanket approval or policy bypass added. |
| `MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund` | PASS, clean lockfile reinstall, 244 installed packages in 8s. Optional MongoDB test binary remains deferred; P03 tests do not need it. |
| `npm run typecheck`, `npm run test:types`, `npm run build` | PASS. Node types explicit; test config checks source, tests and validation script without emitting them into dist. |
| `npm test` | PASS, **25 tests / 25 passes / 0 failures / 0 skipped** in 4 test files. Covers configuration failures/redaction, UTC/money/paging bounds, capability detection, preserved routes, DTO/request IDs, body/query limits, actual error causes and log severity/redaction, CORS/proxy/IP limits, import boundary, startup sequencing, HTTP drain and hung/failed disconnect deadlines. No development DB connections in tests. |
| `npm run openapi:validate` | PASS, **OpenAPI 3.0.3 / 5 documented paths**. Node contract test also validates the document and compares current operational examples with actual Supertest responses. |
| `npm ls --depth=0`, `npm ls --all --json`; Python lock/manifest/index comparison | PASS; full tree exit 0 / no problems; all preexisting lock versions and captured index preserved. Mobile, Compose and existing read-only DB diagnostic unchanged. |
| `npm run setup:check-db` before/after runtime work and clean install | PASS: MongoDB **9.0.8 standalone**, writable, **3 items**, only `_id_` index. Metadata only; no documents/URI printed and no writes. |
| Compiled runtime smoke: `node /tmp/servoryx-p03-runtime-smoke.cjs` (spawned `node dist/server.js` on ephemeral host-only ports) | PASS: health/smoke/Swagger/OpenAPI 200; real standalone readiness **503 TRANSACTIONS_REQUIRED**; both SIGTERM and SIGINT exit 0 with completed shutdown and closed temporary listeners. Existing port 3000 process not stopped. |
| Same compiled harness: invalid PORT with dummy credentials; unreachable isolated URI on 127.0.0.1:1 | Expected exit **1** before listening; structured configuration/startup failures contain no URI/credential/error detail. No connection to or write on a test database. |
| Existing mobile Prettier executable with `--single-quote --trailing-comma all --arrow-parens avoid` on changed API source/tests/validation script/test config | PASS; reused available formatter without adding API dependencies. |
| Root Python Markdown/local-link/fence checks, Postman JSON parsing, `git diff --check` | PASS; 13 Markdown files / 52 local links in the final check, balanced fences; 5 current Postman GET requests parsed. Postman GUI/runner itself was not executed. |

Initial test compilation exposed strict optional-header/example types, which were
fixed. An initial import assertion incorrectly included standard-output pipes in
network socket detection; it now checks TCP resources, process listeners, env and
output. Final checks above pass; no failing/zero-test result is presented as
coverage. Temporary compiled smoke processes exited and were not left running.

### Limitations and next prompt

P03 is **COMPLETE** for the requested foundation. Real replica-set commit/rollback,
isolated MongoMemoryReplSet tests, schemas and index constraints are **unimplemented
P04 work**, not verified by capability fixtures. The existing local standalone
must remain readiness 503 until a safe transaction-capable DB is configured;
Docker socket access/data ownership constraints from P01 remain unresolved.
No cleanup, migration, provider integration or auth/product behavior was added.

Both seed scripts still target missing files and were **not run**. Postman content
is provided/JSON-checked, with no Postman runner claim. Android/iOS source/device
verification gaps remain under P01/P02; no native check was run or claimed in this
API-only phase. No external credentials or Mac access is needed for the P03
checks completed here.

Next requested prompt: **P04 — replica set, schemas, indexes and DB tests**.
Do not start it automatically. Preserve the existing items collection/local volume;
resolve transaction-capable development/test infrastructure safely before atomic
product workflows.

## Android device preview repair — 11 December 2026

Status: **IN_PROGRESS**. This is the user's requested local Android setup and
physical-device preview repair, not authorization to start P04. Initial working
tree was clean. No dependency manifests, lockfiles, API/database data or release
settings have been changed.

- Reused system OpenJDK/javac **17.0.21.1** and the existing Gradle **9.4.1**
  wrapper; `./gradlew --version` passes with that JDK.
- Installed command-line tools **24.0** under `~/Android/Sdk/cmdline-tools/24.0`
  from the official archive, checking its full size and Google repository SHA-1.
  `avdmanager --help` passes. Its `sdkmanager` wrapper now bootstraps Android CLI;
  Android CLI **1.1.17123800** bootstrapped successfully. `--licenses` is a no-op
  in this version and must not be counted as acceptance.
- Recorded and checked the necessary `android-sdk-license` using the bundled
  Android repository library's `License.setAccepted` / `checkAccepted` methods
  against the license in Google's live repository metadata. No guessed license
  hashes or unrelated license acceptance were used.
- Created ignored, machine-specific `servoryx-mobile/android/local.properties`
  containing the SDK location. Preserved the existing Metro process and USB port
  forwarding. The authorized physical device reports Android **14 / API 34** and
  **arm64-v8a**. No device serial or credentials are stored here.
- Metro `/status` responds `packager-status:running`; its Android development
  bundle request succeeds and produces **9,090,118 bytes**. This is JavaScript
  evidence, not native compilation or a rendered screen.
- Installed NDK **28.2.13676358**, platform **37.0** (revision 2), Build Tools
  **37.0.0** and CMake **3.30.5** in the existing user SDK. Every complete archive
  matched the size/SHA-1 from Google's live repository before extraction;
  resumed Tencent mirror downloads were used when Google throughput stalled.
  CMake's actual `--version` check passes. No emulator/system image is needed
  for this physical-device preview, and none was installed.
- Started `npm run android -- --active-arch-only --no-packager --extra-params
  '--max-workers=2 --console=plain'`; CLI detects **arm64-v8a**, reuses Metro and
  starts Gradle. The connected-device result is recorded below.

### Physical-device run — 12 December 2026

- Connected Android device: **V2409**, Android **14 / API 34**, `arm64-v8a`;
  ADB state `device` (authorized). No serial is stored here.
- From `servoryx-mobile`, ran `source ../scripts/android-env.sh`, forwarded Metro
  with `adb -s <device> reverse tcp:8081 tcp:8081`, then ran
  `npm run android -- --active-arch-only --no-packager --extra-params
  '--max-workers=2 --console=plain'`.
- **PASS:** Gradle **BUILD SUCCESSFUL** in 8m 47s (208 actionable tasks; 47
  executed, 161 up-to-date). `app-debug.apk` installed on the connected device,
  and `com.servoryxmobile/.MainActivity` became the resumed activity. The app
  process remained running and a device screenshot showed the P02 design gallery.
- Gradle installed SDK **CMake 3.22.1** during this build for a native dependency;
  CMake 3.30.5 remains the RN Android default. The setup guide now lists both.
- The existing Metro server returned `packager-status:running`. This preview is
  the development gallery and explicitly has no account or live data connected;
  it does not verify API/device networking or product flows. iOS verification
  still requires macOS/Xcode.

P01/P02 retain their existing statuses; iOS Pods/build/device verification still
requires a Mac/Xcode. Next implementation prompt remains **P04**.

## P04 — 12 December 2026

### Outcomes and preserved work

- Starting tree contained unstaged user changes in this progress file and `06-local-setup.md`; index was empty. Captured both files, full working diff and index before implementation. User-added Android/toolchain/device evidence is preserved verbatim; setup file's initial content remains an exact prefix with a P04 section appended. No staging, commit, reset, native change or academic Chapter 3 edit.
- Inspected existing MongoDB read-only: **9.0.8 standalone**, writable, **3 items**, `_id_` index; only the existing namespace/data remained. Docker socket permission denied and `/var/lib/docker` inaccessible; actual image/mount/volume ownership could not be inspected. Existing Compose, named-volume declaration, read-only diagnostic and 27017 listener are unchanged. No migration, conversion, reset, document write or volume cleanup on that server. Read-only data/index fingerprints remained equal across final verification; no document values/URI/credentials were printed.
- Installed verified **MongoDB 8.2.11** as a separate user-owned persistent single-member WiredTiger replica set, **servoryx-rs**, loopback **27018**, database **servoryx_dev**. Data stays under `~/.local/share/servoryx/mongo-rs/data`; it is not the ephemeral test DB. Ownership/version/PID/config checks and startup lock prevent adoption/reconfiguration of unknown listeners/data. Scripts support safe start/status/stop and additive index creation; repeated start and stop/restart retain the same storage.
- Host had OpenSSL 4 only. Extracted Ubuntu **libssl3t64 3.5.5-1ubuntu6 amd64** to `~/.local/share/servoryx/mongo-libs`, supplying libraries only to MongoDB children. No sudo, system package/linker/profile changes or global environment overrides. Exact package hash, size, binary hash and setup commands are in [P04 runbook](09-database-foundation.md).
- Added all **20 Chapter 3 collections + authSessions/deviceRegistrations/mediaAssets/auditLogs** as typed, explicitly named Mongoose models with strict Zod record validation, bounded values/enums, required fields, timestamps, private field defaults, explicit indexes and optimistic concurrency. Definitions are grouped under `src/modules/`; shared values, reference/state guards and transaction/index helpers under `src/shared/persistence/`.
- Scope IDs/snapshots derive from referenced parents; inconsistent supplied IDs, dangling references, wrong roles, incompatible business/category/branch-service/media and unrelated report evidence fail. Document saves enforce immutable parents/evidence/message history, initial/transition graphs and append-only audit/activity access. Query/bulk/replacement/hard-delete bypasses are blocked at model middleware. Administrative raw Mongo access is not a foreign-key or authorization guarantee.
- Resolved one company per Owner; exact Manager business-to-child-branch inheritance/read dependencies; explicit branch currency/zero overrides and validation on currency edits; normalized city/area/category keys; timezone/overnight weekly hours; private media purpose/attachment/context binding; session rotation lineage, device audience/session binding and session-only TTL **at least 30 days after expiry**. No history/invitation/media cleanup enabled. Detailed contracts and limits are in the runbook.
- Existing ignored `.env` is unchanged. `.env.example` now selects the separate replica URI; `dev:replica` supplies it only to the existing API watcher's environment. Compatibility fallback remains 27017. API port 3000/IDE process is preserved; temporary smoke listeners used other ports. Device clients still reach the API, never MongoDB.
- Added isolated MongoMemoryReplSet fixtures/tests and an owned disposable development transaction probe. Updated OpenAPI MediaRef and 400/409 mapping for strict/version failures; corrected installed driver's deprecated/no-op `timeoutMS` probe to a supported abort signal. Preserved all operational URLs/DTOs; updated API/root/setup/dependency/database documentation and existing Postman description. No product routes or unrelated workflows added.

### Versions, commands and actual results

Commands run from `servoryx-api` unless marked root:

| Command/check | Actual result |
| --- | --- |
| Node/npm and installed metadata; official MongoDB/Mongoose/MongoMemoryServer/driver/Ubuntu documentation | **26.15.0 / 11.21.3**, Mongoose **9.13.4**, driver **7.9.1**, MongoMemoryServer **11.5.0**, TS **5.9.3**. Existing dependencies reused; npm lockfile byte-identical to initial HEAD, no package/version upgrades. |
| Downloader `MongoBinary.getPath({version:'8.2.11'})`, runtime `mongod --version`, MD5 | PASS; official 122.7 MiB archive download/MD5 check completed; binary reports **8.2.11**, executable MD5 `8f20a69afd078f0c5040752031796c05`. User cache retained. |
| `apt-get download libssl3t64=3.5.5-1ubuntu6`; `dpkg-deb --extract` into user-local directory; SHA-256 | PASS; 2,367,396-byte amd64 compatibility package, hash recorded in runbook. System remains unchanged. |
| `npm run db:dev`, `npm run db:indexes`, `npm run db:status` | PASS; primary **servoryx-rs / 27018**; all **24** collections and additive indexes created/verified without dropping existing indexes/data. |
| `npm run db:stop`; `npm run db:dev` twice; status/index commands | PASS; clean SIGTERM, retained persistent data/indexes, same replica configuration; repeated start is idempotent. Final development MongoDB remains running for use. |
| `npm run db:verify` | PASS; real two-collection abort leaves zero records, commit saves both, then only the owned random `servoryx_probe_*` DB is removed. No writes/cleanup in servoryx_dev or servoryx_local. |
| `npm run typecheck`, `npm run test:types`, `npm run build` | PASS with existing strict settings. Models expose typed stored values/timestamps; scripts and test fixtures typecheck. |
| `npm run test:db` | PASS in focused runs; **16 DB cases** after added content/media coverage. Fixtures own random process/path/port/database and clean only their disposable DB. No ignored/local/production URI is accepted. |
| Final `npm test` | PASS, **41 tests / 41 passes / 1 DB suite / 0 failures / 0 skipped**: 25 preserved API checks + 16 DB cases. Covers actual unique/partial indexes, 20 concurrent key collisions, cross-scope references, money/currency/hours, grants, state/immutability/CAS, session/device/media/report integrity, rollback/commit and bypass rejection. |
| `npm run openapi:validate` | PASS, OpenAPI **3.0.3 / 5 existing paths**; registered MediaRef component and correct strict/version error mapping. No new domain REST endpoint was fabricated. |
| `node /tmp/servoryx-p04-api-smoke.cjs` (spawned compiled `dist/server.js` on ephemeral ports) | PASS: readiness **200** against the separate replica and **503 TRANSACTIONS_REQUIRED** against preserved standalone; smoke/health/Swagger/OpenAPI 200 in both; SIGTERM exit 0, temporary listeners closed, no deprecated timeout warning. Existing API 3000 not stopped. |
| `node /tmp/servoryx-p04-watcher-smoke.cjs` (spawned `npm run dev:replica` on temporary port) | PASS: watcher selects owned replica without editing .env; readiness 200; temporary process group/listener closed. |
| `npm run setup:check-db` on existing selection; same with explicit 27018 replica URI | PASS: legacy 9.0.8 / 3 items / `_id_`; new 8.2.11 replica writable, `itemsCount:null` and no items indexes (collection intentionally absent there). No starter data was copied or replaced. |
| Read-only `/tmp/servoryx-p04-preservation.cjs` digest capture/comparison | PASS: original collection contents and indexes unchanged; no values printed. Digest comparison plus isolated/fixed URI checks verifies preservation; initial collection/count/index evidence also agrees. |
| `npm ls --depth=0`; root lock/index/user-change comparisons | PASS; no direct dependency issues, package/lock dependency metadata agree, entire API lock unchanged, captured index preserved, mobile/Compose/original DB diagnostic unchanged, original user documentation evidence retained. |
| Existing mobile Prettier on changed API files, root `git diff --check`, Markdown/local links/fences, Postman JSON | PASS; 14 Markdown files / 65 local links / balanced fences; changed API files pass Prettier. Five-request Postman JSON updated/parsed; no Postman GUI/runner execution claimed. |

Initial runtime attempts correctly failed for missing OpenSSL 3 and were repaired
with the compatibility extraction. Strict TypeScript declarations/negative enum
fixtures and Mongoose subdocument-to-Zod projections were corrected. A redundant
systemBinary version probe did not inherit the child-only library path; fixtures
now precheck the pinned cache executable and let the normal downloader/cache path
supply it. Those failed attempts are not passing evidence; final tests above pass.

### Limits and next prompt

P04 is **COMPLETE** for this development/schema phase. Docker image/actual volume
mapping remains unverified due permission; safe separation makes changing that
legacy instance unnecessary. Linux binary/lib runtime was checked; Windows/Mac
DB tooling variants, production multi-node/Atlas/failover/performance and native
mobile/API networking were not claimed. Prior Android device evidence remains
intact; full P01/P02 verification and iOS still have their own recorded requirements.

No auth/login, invite acceptance, registration/provisioning, retry-winner recovery,
private media delivery, pending-event worker, review aggregates or product flow
was implemented. Storage checks are not a substitute for current authentication/
grants and workflow transactions. Seed targets remain absent/unusable and were
not run. P05 must integrate sessions/auth and provision controlled accounts using
these models/indexes; P06/P09/P14/P17 retain their actual feature work.

Next requested prompt: **P05 — real authentication and mobile secure sessions**.
It has not started. For local work, use the [P04 runbook](09-database-foundation.md);
keep existing 27017 data/volume intact and run API against 27018 through the
provided launcher. No background test/probe/API process was left running; only
the intentionally persistent owned development DB remains alongside preexisting
processes.

## P05 — 12 December 2026

- Added strict Customer/Owner registration, normalized email uniqueness, salted Node scrypt, login, short-lived HS256 access tokens, opaque SHA-256-digested refresh credentials, real logout and protected current-account/name editing. Login binds audience to the stored role. Admin and Manager roles cannot self-register.
- Refresh rotation and replay revocation run in P04 MongoDB transactions. Existing access JWTs also require a live family and current account. Blocking increments a stored session version, so unblocking cannot restore old sessions. Session lifetime is absolute from issuance. P04's post-expiry TTL preserves replay evidence.
- Added environment-only `npm run admin:provision` with an explicit database and operation flag. It creates an Admin and an audit record atomically. Duplicate emails never promote an account. Tests and CLI smoke used disposable replica sets. No actual Admin credentials were created or stored for the operator.
- Added themed signup, sign-in, restoration and profile screens with real field errors, password visibility, keyboard-safe forms, loading, offline and retry feedback. Real account role and configured audience select the typed shell. Production profile data comes from the API. Development previews remain isolated.
- TanStack Query owns profile data, Axios uses one refresh coordinator, Zustand tracks session metadata, and React Hook Form/Zod validates forms. Keychain/Keystore stores refresh credentials by audience and origin. AsyncStorage stores theme and installation ID. NetInfo/AppState integrate connectivity and foreground refetch. Logout and session invalidation clear the cache, abort session work and dispose registered scoped subscriptions. P16 owns live socket attachment.
- Added mobile public environment example, Gradle dotenv integration, retained CocoaPods autolinking, Babel export-namespace transform for Zod and the [auth runbook](10-auth-and-sessions.md). Updated OpenAPI Bearer scheme, DTOs and all six auth/profile operations, plus Postman variables/requests.
- Preserved the initial working tree/index, legacy 27017 database and existing ignored environment files. Node **26.15.0**, npm **11.21.3**, RN **0.89.0**, React **19.3.0**. No API dependency changes. Mobile adds 20 lock nodes with no existing package version changes. Exact direct packages, native assumptions and commands are in the runbook.

| Check | Result |
| --- | --- |
| API `npm run typecheck`, `npm run test:types`, `npm run build` | PASS. |
| API `npm test` | **50 passed**, including 9 P05 cases on an isolated MongoMemoryReplSet. Covers role escalation, concurrent normalized duplicate signup, wrong credentials/audience, profile isolation, hashed refresh rotation, concurrent replay, logout, blocked/unblocked accounts, JWT/session expiration and audited Admin provisioning. |
| API `npm run openapi:validate` | PASS, OpenAPI 3.0.3 and **10 paths**. Postman JSON verified. |
| `node /tmp/servoryx-p05-runtime.cjs` from API | PASS. Disposable replica and temporary compiled server verified readiness, actual Admin CLI/login, Customer registration, refresh/profile/logout and denied access after logout. No secrets in captured logs. SIGTERM shutdown closed the listener. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand` | TypeScript/lint PASS. **23 tests across 6 suites**. Covers signup/prevalidation and profile save/signout, wrong-password UI, concurrent refresh/late responses, restore retry and cleanup on logout/revocation. |
| Existing API on 3000, read-only `curl` | Readiness 200 and unauthenticated `/api/v1/me` 401. Legacy diagnostic still reports **3 items** and **_id_**. |
| Root `git diff --check`, npm tree/lock, Postman JSON and Markdown | PASS. Full mobile dependency tree clean, 20 new lock nodes, API lock/index/Compose preserved. Checked 16 Markdown files and 76 local links. |
| React Native CLI `config` | Android/iOS autolinking entries present for Keychain, AsyncStorage, NetInfo and React Native Config. |
| Metro Android dev and iOS release JS bundles with `--max-workers 2` | PASS after adding the Zod export namespace transform. The iOS release bundle excludes development fixture markers. |
| Android `ENVFILE=.env.example ./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | **PASS**, BUILD SUCCESSFUL in 6m 46s (289 tasks, 123 executed). APK 77,465,833 bytes, com.servoryxmobile, min SDK 24, target 37, ARM64 verified using aapt. First offline attempt found uncached AGP 8.12 Keychain dependencies. Online retry resolved them and packaged the app. Existing Gradle Kotlin/DSL deprecation warnings remain. |
| `adb devices -l`, iOS | No device/emulator connected during P05. Linux has no Xcode. Native secure storage, rendering and logout still need platform runtime checks. |

Mobile stores access JWTs only in memory. Offline logout clears this device and
reports inability to revoke the server family. A refresh response lost after
commit can require sign-in again because the server rejects token reuse. The
planned single app identity uses build configuration to select audience until
P23. Manager invite enrollment remains P09. Seed scripts remain unavailable
and were not run. **Next prompt P06 — images, documents and restricted delivery.**

## P01–P05 Pen.dev UI catch-up — 12 December 2026

- Replaced the two Chapter 1 design-tool references with Pen.dev. Updated the reusable prompts and the mobile design instructions so future mobile changes start with editable canvas frames and end with a comparison against the running app.
- Saved [Servoryx mobile UI](../design/servoryx-mobile-ui.pen) with three Pen.dev pages. `Account access` covers both audiences, Customer/Owner registration, profile, form feedback and session states. `Role navigation` covers Customer, Owner, Manager and Admin shells and selected tabs. `Gallery and components` covers reusable controls, role entry points, light/dark examples, feedback and sheets.
- Applied the canvas to the existing mobile entry points. Sign-in now has a compact audience header and separate form, signup starts with the form, profile groups account details and appearance, and the development gallery surfaces role entry points. Shared buttons and tabs carry the same visual treatment. Existing session, route, validation and permission flows continue to drive UI behavior.

| Check | Result |
| --- | --- |
| Pen.dev in VS Code (`highagency.pencildev` 0.6.87) | Opened and rendered editable canvas frames using the connected Pen.dev MCP server. Reviewed Customer sign-in in light and dark, Customer registration/profile, Owner shell and the gallery. The saved canvas has 3 pages, 35 top-level frames/components and 67 valid component references. Seven foreground/background pairs met their contrast targets in both themes. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand` | PASS. 23 tests across 6 suites. Existing React Native Gesture Handler Jest deprecation warning. |
| Metro Android development bundle and iOS release JavaScript bundle | PASS. Android preview serves the updated UI bundle. iOS native Xcode compilation and simulator/device checks require macOS. |
| Android USB preview | On the V2409 device, compared the dark Customer sign-in with the canvas. Verified Customer registration and blank-form validation, the development gallery and the Customer, Owner, Manager and Admin layout previews. Live account workflows and the full native accessibility matrix remain open. |

Full device authentication and iOS checks remain open. **Next prompt P06 — images, documents and restricted delivery.**

## Update format for every implementation phase

Record phase/date, outcomes and changed areas, installed versions/reasons/native setup,
exact verification commands/results, platform/provider evidence, unresolved issues,
material plan changes and the next prompt. Never store credentials, invite links,
refresh tokens, personal data or private message/document contents here.

## 12 December 2026 — P06 public and restricted media

- Extended the existing API and RN CLI projects. The working tree and index were
  clean at phase entry. No user changes were staged or reset. Database tests
  used disposable replica sets. The existing databases and volumes were not reset.
- Pinned API dependencies `cloudinary@2.11.0`, `sharp@0.35.6` and
  `pdf-lib@1.17.1`. Reused `multer@2.5.0`. Added mobile
  `react-native-image-picker@8.3.0` and `@react-native-documents/picker@12.1.0`
  with their lockfile entries. Android SDK Platform 35 revision 2 installed
  alongside Platform 37.0. The resolved AndroidX Activity version is 1.10.1.
  Android uses the photo picker, its optional Google Play backport and system
  Files. iOS uses CocoaPods autolinking and a photo-selection purpose string.
- `src/modules/media` owns bounded multipart intake, static PDF validation,
  image normalization, idempotent staging, staged listing, revocation,
  publication checks and authorized access. The Cloudinary adapter always
  creates authenticated objects and signs 60-second original downloads.
  Scope and uploader checks protect attachment inside the parent transaction.
  Embedded media and money values use parent versioning to avoid a Mongoose
  rollback error when the parent contains embedded values.
- The Owner profile supports staging a verification file before company setup
  and recovering earlier uploads. Added reusable mobile pick, review, progress,
  cancel, failure, retry, delete and preview controls. Signed access is obtained
  on demand. The gallery uses local UI fixtures.
- Built seven editable Pen.dev frames before implementing mobile controls:
  file choice, selection review, upload progress, cancelled, failed and retry,
  private ready, and a dark catalogue image example. The existing three pages
  were preserved. The updated [canvas](../design/servoryx-mobile-ui.pen) has
  four pages and 79 resolved component references.
- Updated OpenAPI, the Postman Media folder and the [media runbook](11-media.md).
  Attachment of media to real company submissions, catalogue records and
  inquiries is integrated by the respective later phases using P06's internal
  transaction contract.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types`, `npm run openapi:validate` | TypeScript and OpenAPI 3.0.3 checked. The OpenAPI document has 13 paths. |
| API `npm test` | Pass. 56 tests, 3 suites, zero failures or skips. |
| API focused `tsx --test tests/media.test.ts` | 6 cases passed using the real MongoDB replica fixture, real Content-Type/content validation, mock provider, and offline Cloudinary signer. Covers provisional binding, wrong user/business, transaction rollback, visible and forbidden access, Manager permission changes, upload retry and provider compensation. |
| Mobile `npm run typecheck`, `npm run lint` | Pass. |
| Mobile `npm test -- --runInBand --silent --testTimeout=15000` | 27 tests passed, including four P06 interaction tests. The gallery test hit Jest's default 5-second limit during concurrent build work. Suite passed with the longer test timeout. |
| Android `ENVFILE=.env.example ./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass on RN 0.89 New Architecture. Both native packages registered. APK targets SDK 37, min SDK 24, ARM64. Gradle deprecation warnings remain. |
| Android device, V2409 API 34 | Installed the debug APK with `adb install -r` and loaded the development gallery over USB Metro. Reviewed the progress and cancellation cards against the Pen.dev states. The fixture showed 45% with the accessible progress value, then cancellation and retry back to progress. The failure preview showed the retry action. Native picker round-trips and real provider upload were not exercised on this device. |
| Metro JS bundles | Android debug and iOS release JS bundles built successfully. The iOS release bundle contains upload controls and excludes the media gallery fixture. |
| iOS autolinking and plist | `react-native config` resolves both Podspecs and the plist parses with the photo library purpose string. CocoaPods installation, build, signing and native tests require macOS/Xcode. |
| Postman JSON, Pen.dev references and `git diff --check` | Valid. |

**Live Cloudinary** remains unverified because the API has no configured
Cloudinary credentials. The mocked provider and offline signer do not verify
real provider delivery, raw PDF delivery settings, unsigned original or
derivative denial, or expired-URL rejection. The [runbook](11-media.md) records
the live checks to run with a test provider.

**Next prompt: P07 — Company verification APIs.**

## 12 December 2026 — P07 company profile and verification APIs

- Owners can create one company draft, edit permitted profile fields, attach
  staged company images, submit verification evidence, read status and history,
  and resubmit against the latest correction request. The submitted profile
  and evidence stay with their original revision. Owners may reuse available
  documents from the preceding correction.
- Active Admins can list pending submissions, view a submitted revision and
  approve, reject or request correction. Company state, submission state and
  the append-only audit entry commit within one transaction. New submission
  attachments commit with the revision. Decisions require an active pending
  company and the expected pending submission state. Pending uniqueness,
  revision constraints and request-key replay are enforced in MongoDB.
- Document delivery uses the P06 access endpoint. The tests use real role
  sessions and a provider mock to exercise Owner/Admin access and deny
  anonymous, blocked or unrelated actors. The shared company eligibility check
  requires verification and activation for public media, business setup and
  new inquiries. Public discovery routes remain in P10.
- Added deterministic verified and pending fixtures in
  `servoryx-api/tests/database/companies.ts` for disposable replica-set tests.
  The fixture takes no external database URI. Legacy revision records without
  a profile snapshot remain readable. The managed queue and decisions require
  a P07 revision.
- Updated OpenAPI, the Postman Company verification folder and the
  [company verification runbook](12-company-verification.md). P07 is API-only
  and uses the existing dependencies. Existing staged changes were preserved.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build` and `npm run test:types` | Pass on Node 26.15.0 and npm 11.21.3. |
| API `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 19 documented paths. |
| API `npm test` | Pass. 63 tests across 4 suites, with zero failures or skips. Includes 7 P07 cases on MongoMemoryReplSet 8.2.11 covering profile validation, partial-write rollback, correction lineage, concurrent submission and decision, tenant isolation, restricted access and eligibility. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand --silent --testTimeout=15000` | Pass. 27 tests across 7 suites. |
| Postman Collection v2.1 schema and OpenAPI comparison | Pass. All 12 Company verification examples match documented methods and paths. JSON bodies and sandbox scripts parse. Live Postman calls require test sessions and a configured Cloudinary provider. |
| `git diff --check` and staged snapshot comparison | Pass. P06 staged changes were preserved. |

Verification ran locally. This repository has no hosted CI workflow configured.
The prior P06 live Cloudinary checks are listed in [the media runbook](11-media.md).

**Next prompt: P08 — Business, branch and catalogue APIs.**

## 12 December 2026 — P08 Owner business, branch and catalogue APIs

- Verified Owners can create at most one Plumbing and one Electrical profile,
  update business profiles, manage branches and edit the shared service catalogue.
  Branch inputs validate normalized country, city and area data, phone, coordinates,
  IANA timezone, seven days of working hours including overnight overlaps, and
  branch currency. Services attach scoped staged P06 images and may reference an
  active category of the parent business type.
- Branch-service links expose availability, base/override price and effective price
  with an explicit source. Money is stored as Decimal128 and sent as a decimal
  string. Resetting or enabling a price requires a compatible currency. Business
  revision writes serialize price, link and deactivation changes. Deactivation
  retains branch/service records, links and previous inquiry snapshots.
- Added server-resolved business/branch scope checks and action hooks for P09
  Manager grants. P08 routes require an Owner session. No Manager routes,
  discovery routes, mobile screens or dependencies were added in this phase.
- Updated OpenAPI, the Postman Owner catalogue folder and
  [the Owner catalogue runbook](13-owner-catalogue.md).

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types` | Pass. |
| API `npm run openapi:validate` | Pass. OpenAPI 3.0.3, 28 documented paths. |
| API `npm test` | Pass. 70 tests across 5 suites, zero failures or skips. Includes 7 P08 tests on isolated MongoMemoryReplSet 8.2.11 covering uniqueness, scope, category and image references, hours and currency, zero prices, concurrent price writes, and preserved inquiry history. |
| Postman v2.1 schema and route comparison | Pass. All 18 P08 examples match OpenAPI; JSON bodies and sandbox scripts parse. |
| `git diff --check` and `git diff --cached --check` | Pass. |

Tests used a mock image provider against disposable databases. Live Cloudinary
checks remain a P06 follow-up. P08 adds no mobile or native platform changes.

**Next prompt: P09 — Manager invitation and access APIs.**

## 12 December 2026 — P09 Manager invitations and scoped access

- Added Owner invitation issue/list/revoke and Manager enrollment or acceptance.
  A 32-byte random token is returned once and stored only as a SHA-256 digest.
  The service matches the normalized intended email, rejects incompatible
  account roles and expires stale pending invitations before reissuing.
  Acceptance commits the invitation, account when needed, membership, grants,
  audit and outbox event together.
- Added membership listing/revocation, scoped grant replacement/revocation,
  and Manager views of their own memberships and grants. Revocation is scoped
  to that membership or grant and affects the next authorization check on an
  existing session. Re-invitation reactivates only the newly proposed grants.
- Centralized account, Owner, membership and scoped Manager authorization.
  Manager branch lists filter before pagination. Explicit business actions
  apply to child branches, and branch grants cannot reach shared catalogue
  or full-business analytics. Applied the policy to private catalogue and
  media routes. Manager catalogue writes serialize with membership/grant
  changes. Added reusable target, action and filtered-query checks for later
  modules.
- Updated OpenAPI, Postman's Manager access folder, and the
  [Manager access runbook](14-manager-access.md). No dependencies or mobile
  sources changed. Link handling and Manager screens remain part of P13.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build` and `npm run test:types` | Pass. |
| API `npm run openapi:validate` | Pass. OpenAPI 3.0.3, 45 documented paths. |
| API `npm test` | Pass. 78 tests across 6 suites, zero failures or skips. Includes 8 P09 tests on isolated MongoMemoryReplSet covering multiple companies/businesses/branches, dependent actions, expiry, normalized email and role conflicts, concurrent enrollment/acceptance, scoped lists and revocation on an existing session. |
| Postman v2.1 schema and route comparison | Pass. All 15 P09 examples match OpenAPI; JSON bodies and sandbox scripts parse. |
| `git diff --check` and index comparison | Pass. Original index preserved. |

P09's provider-facing tests reuse the isolated P06 media test path. Live media
provider verification and native invite link handling remain in their
respective phases.

**Next prompt: P10 — Public discovery and profiles APIs.**

## 12 December 2026 — P10 public discovery and profile APIs

- Added anonymous branch search by business type and country with optional city
  and service area. Exact normalized matches use stored coverage and branch
  coordinates. Map rendering and device location permission are independent.
  Keyset pages sort by creation time and ID, newest first, and bind their
  cursor to the normalized filters or parent. A search with no matches returns
  an empty page.
- Added public company, business, branch and branch-service projections. Every
  profile path checks active verified company, active descendants, same-tenant
  relationships and the presence of a compatible enabled offering. DTOs expose
  approved public company data, safe contacts, working hours, coverage, map
  coordinates and effective two-decimal prices, including zero. Public ratings
  use visible individual reviews with a null average for unrated profiles.
- Added active branch indexes for the four location filter shapes, and
  supporting branch-service and rating indexes. Startup creates them
  additively. Queries use a consistent snapshot and no external service.
- Updated OpenAPI, the Postman Public discovery folder, and the
  [public discovery runbook](15-public-discovery.md). P10 changes API source
  and contracts. Customer mobile exploration starts in P11.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build` and `npm run test:types` | Pass. |
| API `npm run openapi:validate` | Pass. OpenAPI 3.0.3, 52 documented paths. |
| API `npm test` | Pass. 85 tests across 7 suites, zero failures or skips. Includes 7 P10 cases on an isolated MongoMemoryReplSet 8.2.11. |
| P10 query-plan test | Pass. All four location filter shapes used their branch indexes on 1,600 seeded branches, examined at most 40 branch documents and showed no collection scan or blocking sort. Foreign offering lookup used a branch-service index. |
| Postman v2.1 schema and route comparison | Pass. All 9 P10 examples match the OpenAPI methods and paths, and their sandbox scripts parse. Runtime responses were tested with Supertest. |
| `git diff --check` and index comparison | Pass. |

**Next prompt: P11 — Customer discovery and profile mobile screens.**

## 12 December 2026 — P11 Customer discovery and profiles on mobile

- Designed and saved 11 editable Pen.dev frames on **Customer discovery and
  profiles** before implementing the React Native screens. Reviewed the
  rendered Explore, map, branch and service detail frames.
- Signed-in Customers land on Explore. Added keyboard-safe country/city/area/type
  filters, cursor-paged results, saved branch markers and typed stack navigation
  across company, business, branch and service screens. The API-backed profiles
  show public contact, employee count, ratings, coverage, local hours and
  decimal-string prices with explicit currency. The initial filter is Plumbing
  in `PK`, and filters are scoped to the current Explore stack.
- Installed and autolinked `react-native-maps@1.29.11` and
  `@react-native-community/geolocation@3.4.0` on RN 0.89.0. Android uses
  Google Maps with a restricted build key and action-triggered approximate location.
  iOS uses Apple Maps and requests When In Use access from the same action.
  Missing map setup, map timeouts, denied permission and offline state preserve
  manual filters and access to already-loaded results.
- Products and portfolio have empty states until P19. Review summaries reflect
  P10 data. Individual reviews are deferred to P18. Service detail has an
  availability notice, with the actual inquiry action pending P15 after P14.
- Added [Customer discovery setup and device checks](16-customer-discovery-mobile.md).
  The mobile consumer uses the existing P10 OpenAPI/Postman contracts.

### Verification

| Command or check | Result |
| --- | --- |
| Mobile `npm run lint` and `npm run typecheck` | Pass. |
| Mobile `npm test -- --runInBand --silent --testTimeout=25000` | Pass. 33 tests across 8 suites. Six discovery cases exercise filters, cursor pagination, profile navigation, zero prices, permission denial, map timeout, retry and unavailable states. The mobile tests mock transport and map/geolocation natives. |
| API `tsx --test tests/discovery.test.ts` | Pass. Seven P10 cases against an isolated MongoMemoryReplSet, including scoped cursors, saved markers, visibility and decimal pricing. |
| Mobile `npm ls --depth=0` and RN CLI `react-native config` | Pass. Compatible versions resolve from the lockfile. Both packages autolink on Android and declare podspecs on iOS. |
| Native manifest and plist checks | Pass. Android declares approximate location only and wires the Maps SDK manifest key. iOS declares When In Use access only. |
| Metro development bundles | Pass. Both `platform=android` and `platform=ios` bundled successfully. |
| Android `ENVFILE=.env.example ./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass after the CMake fix. The regular ARM64 APK was built. A separate test APK was installed and launched on V2409 running Android 14. Its merged manifest declares approximate location. |
| Android USB discovery against an isolated replica-backed API | Pass. Customer sign-in opened Explore. Manual Karachi/Clifton filters loaded 20 saved branches and cursor pagination loaded the final two. A keyless map switched back to the same list with location permission still ungranted. Reviewed the running results against the Pen.dev design. |
| Android USB public profiles against the isolated API | Pass. Opened branch and service details, verified the P15 notice and Android Back, and followed the branch-to-company-to-business links. The debug test build used a separate application ID and USB port forwarding. |
| `git diff --check` and staged index comparison | Pass. The original index was preserved. |

The first Android native build failed when the map package's generated JNI
called an RN 0.89 deprecated compatibility overload under `-Werror`.
Added an Android CMake setting to keep those warnings nonfatal only on
`react_codegen_RNMapsSpecs`.

Live Google tiles and native location prompting from a working map still need
an Android Maps SDK key restricted to the installed app. Apple Maps and iOS
runtime permission checks require macOS/Xcode and a simulator or device.

**Next prompt: P12 — Owner company and operations mobile screens.**

## 12 December 2026 — P12 Owner company and operations on mobile

- Designed, reviewed and saved 17 editable frames on the **Owner operations
  and verification** Pen.dev page before React Native implementation.
- The COMPANY Owner enters Overview with a checklist based on the saved
  company and verification state. Workspace uses a typed stack with scoped
  business, branch and service labels. Server authorization and the current
  company status govern access.
- Added company draft/edit with employee count and stage-and-attach logo/cover
  uploads, private evidence selection, revision detail and correction retry.
  The mobile app reuses P07 submission idempotency and shows the recorded
  Admin decision.
- Added business profiles, branch lists and forms for address, coverage,
  coordinates, local hours, timezone and currency. The optional pin editor
  reuses the P11 map dependency. Included catalogue images and optional scoped
  categories, branch availability, decimal-string overrides, reset feedback
  and explicit deactivation confirmation. On failed saves the editor retains
  its values and maps validation details to matching inputs when supplied.
- Existing P07/P08 OpenAPI and Postman routes are consumed without changes to
  their HTTP contracts. See [Owner workspace setup](17-owner-workspace-mobile.md).

### Verification

| Command or check | Result |
| --- | --- |
| API `tsx --test tests/owner-workspace.test.ts` | Pass. Real HTTP draft, multipart evidence, correction, approval, business, branch, catalogue image and enabled service. Verified decimal zero, reset and the public effective price. The database was isolated and the external storage provider was mocked. |
| API `npm run build`, `npm run test:types` and `npm run openapi:validate` | Pass. OpenAPI 3.0.3 has 52 paths. |
| API `tsx --test --test-concurrency=2 tests/*.test.ts` | Pass. 86 tests across 7 suites. The default-concurrency run hit the existing runtime test's 10-second subprocess timeout while native and mobile checks ran. The bounded-concurrency rerun passed that test and the full suite. |
| Mobile `npm run lint`, `npm run typecheck`, and `npm test -- --runInBand --silent --testTimeout=30000` | Pass. 40 tests across 9 suites, including 7 Owner cases covering duplicate save attempts, field errors, pending gates, correction replay, hours, currency, override and reset. |
| Android `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass. Both the regular debug build and the separately named COMPANY smoke build compiled. |
| Android 14 USB device with an isolated HTTP API | Pass. Owner sign-in and pending state, private evidence entry, refreshed Admin approval, company, business and branch navigation, service enablement at PKR 45.00, a PKR 0.00 override and reset to PKR 45.00. |
| Android 14 branch form and confirmation | Pass. Opened saved branch fields, displayed the keyless map fallback, checked timezone and currency, and cancelled deactivation with the branch still active. Android testing led to inline choices and confirmation in the Owner forms. |
| `git diff --check`, documentation links and staged index | Pass. Original index preserved. |

Cloudinary live delivery and native map pin placement remain unverified. The
physical Android test used a keyless build and an isolated storage adapter.
Android screen capture returned an empty file, so native evidence came from
UI interactions and the accessibility hierarchy. iOS native builds and
runtime verification require macOS and Xcode.

**Next prompt: P13 — Manager access editor and Manager mobile workspace.**

## 12 December 2026 — P13 Manager invitations and scoped operations

- Designed and reviewed 15 editable frames in **Manager invitations and scoped
  operations** before writing React Native screens.
- Verified Owners can list memberships and invitation states, review named
  business/branch grants and read dependencies, issue and share a one-time
  link, and edit or revoke a grant, pending invitation or membership. The
  editor explains business-to-child inheritance and branch-level limits.
- The Company app handles the P09 invitation link from cold or warm launch.
  Token data stays outside navigation state and caches. Enrollment and
  acceptance require explicit action. The app uses the existing session
  service and presents the API's role-conflict and unavailable-link outcomes.
- Managers switch company and business scope, view assigned branches, and
  edit branch details, availability, prices and the shared catalogue only
  for the corresponding current grant. Protected request denial or a
  refreshed grant change drops the private stack and scoped query data.
- Added minimal scoped target labels to P09 grant lists and two limited
  branch service-option reads for `BRANCH_SERVICE_MANAGE`. Those reads
  support unconfigured offerings with no shared catalogue access. Updated
  OpenAPI, Postman and the [mobile access guide](18-manager-workspace-mobile.md).

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types` and `npm run openapi:validate` | Pass. OpenAPI 3.0.3, 54 paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass. All 87 tests, including scoped service options, unassigned branches and post-revocation denial with the same token. The earlier concurrent run passed 86 tests and returned HTTP 415 for a media PDF fixture. All six media cases passed in isolation and the serial API run passed the PDF case. |
| Mobile `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent --testTimeout=30000` | Pass. 46 tests across 10 suites, including six invitation, grant authoring/sharing, scope switching and revocation cases. |
| Postman JSON, OpenAPI operation comparison and `git diff --check` | Pass. Both Manager service-option examples match the OpenAPI methods and paths, and their scripts parse. |
| Android COMPANY `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass for the isolated smoke application ID. |
| Android CUSTOMER `:app:processDebugMainManifest` | Pass. The merged CUSTOMER manifest disables the Company invitation alias. |
| Android 14 USB invitation flow | Pass. Cold link prompted Manager enrollment against the isolated API. The same link delivered to the running app returned already-used feedback after enrollment. |
| Android 14 USB scoped operations | Pass. The branch-only Manager enabled an unconfigured service at PKR 40.00. Revoking the membership while the pricing screen was open removed its routes. Android Back kept the revoked data closed. Android screen capture returned an empty image, so evidence came from interaction and accessibility hierarchy checks. |
| iOS source configuration | Pass. Parsed the URL scheme registration and checked existing scene forwarding. Native build and runtime require macOS/Xcode. |

The shipped invite entry uses the existing P09 custom scheme. Verified HTTPS
app links require a controlled domain and release associations. No dependencies
were added for sharing or link handling.

**Next prompt: P14 — Atomic inquiry and message REST workflows.**

## 12 December 2026 — P14 Atomic inquiry and message REST workflows

- Mounted authenticated inquiry create, scoped inbox/detail and message
  history/send routes under `/api/v1/inquiries`. Inquiry creation resolves
  the enabled branch-service and the verified active offering. The stored
  snapshot preserves the original names and effective Decimal128 price.
- Inquiry, first message, restricted media associations and one pending
  event commit together. A later text, image or company quotation commits
  with its own event. P09 checks live access and fences Manager writes
  against concurrent grant or membership changes. P06 chat upload and
  delivery use the same conversation rules.
- Canonical UUID request keys and fingerprints return identical saved
  data after replay. An operation-specific duplicate-key conflict rereads
  the committed winner after the aborted transaction. Changed content
  returns `409 IDEMPOTENCY_CONFLICT`. Inbox and history are bounded at 50
  with `createdAt` and `_id` cursors.
- An embedded Mongoose version setting initially masked write errors
  during transaction rollback. The snapshot and quotation now use the
  enclosing document's version, preserving the actual database error and
  the existing top-level optimistic concurrency.
- Added OpenAPI DTOs, Postman examples and the
  [inquiry and message REST guide](19-inquiries-and-messages.md).

### Verification

| Command or check | Result |
| --- | --- |
| `./node_modules/.bin/tsx --test --test-concurrency=1 tests/inquiries.test.ts` | Pass, nine P14 tests on an isolated `MongoMemoryReplSet`. Covers 20 concurrent creates, 20 concurrent sends, changed-key conflict, forced event insert rollback, restricted images with a mocked provider, historical offerings, scope revocation, cursor ties and actual runtime route registration. |
| `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass. All 96 API tests, including the existing chat media and Owner workspace regressions. The suite used isolated databases. |
| API `npm run test:types`, `npm run build` and `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 57 paths. |
| Postman contract comparison, Markdown links and `git diff --check` | Pass. Ten request examples match OpenAPI methods/paths and their bodies and scripts parse. Postman GUI/runner and live Cloudinary were not used. |

Socket delivery and pending-event processing belong to P16 and P17. The
mobile consumer belongs to P15.

**Next prompt: P15 — Inquiry composer, inbox and chat mobile UI.**

## 14 December 2026 — P15 Pen.dev design blocked

- Reviewed the mobile chat specifications, the P14 REST contract and the
  existing discovery, navigation, access and media components.
- Opened the existing mobile canvas. The Pen.dev skill reported the
  account's MCP design usage limit for the current billing period. P15
  requires editable Pen.dev designs before React Native changes.
- After the account update, Pen.dev MCP listed the canvas pages and
  created and removed a temporary test frame in one operation. Design
  access is restored. Resume P15 at the design step. P16 follows P15.

## 14 December 2026 — P15 Inquiry inbox and chat on mobile

- Created and reviewed eleven editable Pen.dev frames on **Inquiry inbox
  and chat** before React Native implementation. The frames cover branch
  and service choice, both inboxes, inquiry and quotation forms,
  conversation, pending/retry, photo failure and changed access.
- Wired public profile entry points to branch/service selection and the
  initial composer. The selected scope stays visible, and attachment upload
  uses the correct branch-service or inquiry scope from P14.
- Added Customer, Owner and Manager inboxes, paginated message history,
  restricted photo viewing and company quotation estimates. Manager
  history follows active inquiry grants, including authorized historical
  branches. Permission changes retire private routes and scoped queries.
- An unconfirmed draft keeps the same request key and payload through
  retry. Server-confirmed records merge by their saved ID. The draft lives
  in memory while its screen stays open. The
  [P14 contracts and mobile usage](19-inquiries-and-messages.md) guide covers
  REST refresh and historical context.

### Verification

| Command or check | Result |
| --- | --- |
| Mobile `npm run typecheck`, `npm run lint`, and `npm test -- --runInBand --silent --testTimeout=30000` | Pass, 50 tests across 11 suites. Tests cover chooser/back navigation, pending and retry deduplication, photo upload retry and delivery denial, paginated history, Owner quotation and Manager scope revocation. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/inquiries.test.ts` | Pass, 9 P14 tests on an isolated replica set. The real HTTP smoke also verified Customer create/replay, Owner inbox/history and quotation, Customer receipt, and wrong-account denial. |
| API `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 57 paths. The mobile consumer uses the existing P14 contracts. |
| Android debug builds | Pass for CUSTOMER and COMPANY, using `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` and separate disposable app IDs. |
| Android 14 USB device exchange | Pass on V2409. Customer opened the service, entered an inquiry and saw its confirmed conversation. Owner opened the same inquiry and sent a PKR 2,500.50 quotation. Customer refreshed and saw the saved quotation. Both apps used the same isolated REST server. A freshly served bundle verified the compact Pen.dev header, keyboard input and accessible send. |
| iOS native | Requires macOS/Xcode. iOS source uses the shared React Native screens and existing permission configuration. |

Image failure and retry ran against controlled test responses. Live Cloudinary
delivery remains subject to configured provider access. P16 owns real-time
updates and reconnect behavior.

**Next prompt: P16 — Secure real-time updates and reconnect.**

## 14 December 2026 — P16 Authorized live inquiry updates

- Pinned Socket.IO server and client at **4.8.4** and attached the gateway
  to the existing HTTP listener. The open conversation subscribes to one
  inquiry. Recipient authorization is checked on each delivery.
- REST create/send returns the authoritative saved DTO. A successful new
  write publishes only after commit. Membership/grant changes retire
  affected rooms, and logout/replay disconnect only the revoked session
  family. The gateway expires access tokens and periodically revalidates
  idle connections.
- Added forward `after` history pagination and a REST `syncCursor`. New
  messages advance their per-inquiry position in the same transaction,
  preserving cursor order under concurrent writers. The mobile app merges
  REST and live records by saved ID. It disconnects on background, blur,
  offline and logout, and drops private chat data when access changes.
- Updated OpenAPI and Postman reconnect examples. The [event and reconnect
  contract](20-realtime-inquiries.md) documents origin checks, session
  lifecycle and transient delivery.

### Verification

| Command or check | Result |
| --- | --- |
| Android `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass for the disposable CUSTOMER debug application. |
| Android 14 USB on V2409 | Pass. An Owner REST send appeared in the Customer's open conversation without refresh. A second reply saved while the app was backgrounded appeared when it returned to the foreground. The Android app and Owner client used the same isolated API. |
| Mobile focused reconnect and session tests | Pass, six tests. Checked duplicate packets, paginated catch-up, background cleanup, permission denial, and concurrent REST/socket refresh sharing. |
| Mobile `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent --testTimeout=30000` | Pass, 52 tests across 12 suites. |
| API `npm run test:types`, `npm run build` and `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 57 documented paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass, all 104 tests. Eight P16 tests cover two clients, origin and room denials, post-commit delivery, rollback and replay, connected revocation, forward history recovery, session expiry and shared-listener shutdown. |
| Postman catch-up contract and Markdown | Pass. Request parameter and path match OpenAPI, scripts parse, and local links and fences validate. |
| Native iOS | Shared source and JavaScript transport. Native runtime verification requires macOS/Xcode. |

**Next prompt: P17 — Durable notifications and Android/iOS push.**

## 14 December 2026 — P17 Durable notifications and Android/iOS push

- Designed six Pen.dev frames for notification history, unread/read status,
  permission, pending device registration, retry and changed access.
- Added an API worker with atomic leases, expired-lease recovery, retry/backoff
  and a unique history document per event and current recipient. Device attempts
  use a separate queue. Pending inquiry, message, invitation and permission
  events resolve current access before history is shown or an alert is sent.
- Added account-scoped history/read endpoints and authenticated device
  registration. Bindings follow session rotation and are revoked on logout.
  Push carries a generic message and a notification ID restricted to the target
  audience. The app verifies access before using the destination.
- Added history and device-alert controls on the account screen. Permission denial and
  missing native configuration leave REST history available. Updated
  OpenAPI, Postman and the [notification and push runbook](21-notifications-and-push.md).
- Installed `firebase-admin@13.10.0` and matching React Native Firebase
  app/messaging `27.2.0` for the existing React Native 0.89 New Architecture.
  Applied a targeted `@grpc/grpc-js@1.13.6` override to Firebase's transitive
  Firestore dependency. Existing package versions stayed pinned.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run test:types`, `npm run build`, `npm run openapi:validate` | Pass. OpenAPI 3.0.3, 61 paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass, 109 tests. Five P17 cases on an isolated replica set cover expired leases, concurrent deduplication/read, mocked delivery retry, ownership and revocation, invitations, grant events, refresh rotation and logout. |
| Mobile `npm run typecheck`, `npm run lint`, and `npm test -- --runInBand --silent --testTimeout=30000` | Pass. Full run passed 54 tests across 13 suites, including the notification history and protected-open screens. Two additional focused native-transport mock tests passed for consent, audience filtering and foreground/background routing. |
| Android `./gradlew :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass with both RNFirebase native modules linked on RN 0.89 New Architecture (Gradle 9.4.1, Java 17.0.21.1, compile SDK 37, NDK 28.2.13676358). Gradle and SDK deprecation warnings were emitted. |
| Android 14 USB device V2409 | Pass. An offline rebuild used a disposable Customer application ID and an isolated REST API/replica set. Signed in, opened notification history without Firebase configured, opened the authorized inquiry from a saved Owner reply, and confirmed its read state on the device and server. |
| Postman and Markdown | Pass. Six documented requests and their scripts parse. Local Markdown links and fences validate. |
| `npm audit --omit=dev` | Reports eight moderate API advisories and four moderate mobile advisories. Zero high or critical findings in either production dependency tree. |
| Live Android FCM and signed iOS/APNs | Unverified. No Android or iOS Firebase app configuration was present in this checkout. Live delivery needs a matching Firebase project and server credentials. Signed iOS checks also require macOS/Xcode, provisioning and APNs setup. |

**Next prompt: P18 — Inquiry reviews and ratings.**

## 14 December 2026 — P18 Inquiry reviews and ratings

- Designed and saved six editable Pen.dev frames on **Inquiry reviews and
  ratings**, including the form, validation/retry, submitted state, public
  summary, company feedback and unrated/access-changed states.
- Added one review per owned inquiry. The server derives scope, validates
  1–5 stars and written feedback, and returns the saved result for identical
  retries. An altered retry receives a conflict.
- Added paginated public reviews and Owner/Manager feedback. Public profiles
  and review lists use the same visible source records. Company feedback
  checks `REVIEW_READ` at the requested scope, with business grants inherited
  by child branches. Stable review IDs are ready for the P21 report contract.
- Wired review submission from Customer conversations and feedback links from
  public profiles and company workspaces. Updated OpenAPI, Postman and the
  [review contract](22-reviews-and-ratings.md). No new dependencies.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run test:types`, `npm run build`, and `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 66 documented paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass, 114 tests. Five P18 replica-set tests cover ownership, validation, concurrent duplicates, hidden/removed source reviews, 1.4 weighted rating, cursors, deactivation and Manager grant revocation. |
| Mobile `npm run typecheck`, `npm run lint`, and `npm test -- --runInBand --silent --testTimeout=30000` | Pass, 60 tests across 15 suites. Four review tests cover form validation and retry, submitted state, empty public ratings and private feedback removal after denial. |
| Postman and Markdown | Pass. Seven examples match OpenAPI operations, Postman scripts parse, and the edited Markdown links and fences validate. |
| Android `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass using disposable Customer and Company app IDs. |
| Android 14 USB device V2409 | Pass. Submitted a keyboard-entered review from an actual inquiry, saw confirmation and reopened the saved state. Explored the branch Reviews list and opened Owner feedback in the Company app. Both showed the saved review and 4.0 rating with one review. The Owner list showed the original branch and service. Compared the Customer form, submitted state and public list to the Pen.dev frames. |
| Native iOS | Shares the React Native screens. A native build and device verification require macOS/Xcode. |

**Next prompt: P19 — Informational products and scoped portfolio.**

## 14 December 2026 — P19 Products and scoped portfolio

- Saved six Pen.dev frames for product and post editors, scoped lists, Customer
  galleries, and media failure, empty and access-changed states.
- Added paginated business products and company/business/branch posts. Owner
  and Manager routes recheck exact current grants. Customers see published
  items under available profiles. Optional prices use Decimal128 and decimal
  strings with explicit currency.
- Added exact portfolio upload scopes and transactionally attached photos.
  Repeated create requests converge on one saved item. Unpublish, moderation
  and removal block new public reads and media tickets. Removal retains
  IDs and media metadata for P21. No new dependencies.
- Linked Owner and Manager editors from scoped workspaces and Customer
  galleries from the corresponding public profiles. Updated OpenAPI, Postman
  and the [publication contract](23-products.md).

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run test:types`, `npm run build`, and `npm run openapi:validate` | Pass. OpenAPI 3.0.3 with 71 documented paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/*.test.ts` | Pass, 118 tests. Four P19 replica-set cases cover staged media, provider failures, concurrent saves, grant inheritance/revocation, paging, public projections, Decimal128 zero, moderation and removal. |
| API discovery, reviews and showcase regression tests | Pass, 16 tests on isolated replica sets. Checks the shared public-parent eligibility rules and existing source ratings. |
| Mobile `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent --testTimeout=30000` | Pass, 63 tests across 16 suites. P19 cases cover required media, draft and key preservation across retries, public photo failure and Manager denial during paging. |
| Postman and Markdown | Pass. Ten examples match documented operations, scripts parse, and edited Markdown links and fences validate. |
| Android `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Pass for disposable Customer and Company app IDs. |
| Android 14 USB device V2409 | Customer opened a real branch gallery and post and confirmed missing-photo retry against an isolated API and replica set with a controlled media adapter. Owner opened the scoped product list and editor. A device save was not confirmed after the phone reported offline. Product saves and edits passed in the API and mobile tests. |
| Live Cloudinary | Unverified. This checkout has no configured Cloudinary credential set. Provider tests used a controlled adapter. |
| Native iOS | Requires macOS/Xcode. |

**Next prompt: P20 — Scoped analytics and useful dashboards.**


## 14 December 2026 — P20 Scoped analytics and useful dashboards

- Saved six Pen.dev screens covering the dashboard, scope and period selection,
  daily text values, no activity, retry and access changes.
- Successful public detail requests collect anonymous view events with derived
  scope. Inquiry and review events commit with their source and deduplicate
  retries. The dashboard counts committed inquiries and currently visible
  reviews from their source collections.
- Added account-scoped company, business and branch data with a bounded UTC
  period and daily totals. Every read applies current Owner or Manager policy
  before aggregation. Multiple branch grants retain separate branch totals.
  The enabled-services card shows currently available branch-service offerings.
- Linked analytics from Owner and Manager Overview. Added a paginated scope
  selector, three period presets, SVG activity charts, text values and empty,
  offline, retry and access-changed states. Analytics selectors and daily values
  use native modal panels. Updated OpenAPI, Postman and the
  [analytics contract](24-scoped-analytics.md). No new dependencies.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types`, `npm run openapi:validate` | Pass. OpenAPI 3.0.3 has 73 paths. |
| API `./node_modules/.bin/tsx --test tests/analytics.test.ts` | 4 tests passed on isolated MongoDB replica sets. Covered UTC edges, tenant/scope isolation, grant revocation, raw view attribution, eligible ratings and authoritative event deduplication. |
| API `./node_modules/.bin/tsx --test --test-concurrency=2 tests/inquiries.test.ts tests/reviews.test.ts tests/showcase.test.ts tests/runtime.test.ts` | 23 regression tests passed. The broader suite was interrupted by the command runner before completion. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand --silent --testTimeout=30000` | TypeScript and lint passed. All 65 tests across 17 suites passed with the native analytics panels. |
| Pen.dev and contracts | All six frames reported zero layout issues. Three Postman operations match OpenAPI and their test scripts parse. Updated Markdown links and fences validated. |
| Android `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Passed with a disposable Company app ID and the existing native SVG module. |
| Android 14 USB device V2409 | Owner sign-in, company metrics, a source rating, scoped branch selection, daily text values and Android Back verified against an isolated API and replica set. The analytics panels were switched to native modals after the shared sheet did not open in the USB test. |
| Native iOS | Requires macOS/Xcode. |

**Next prompt: P21 — Complete mobile Admin and reporting.**


## 14 December 2026 — P21 Mobile Admin and reporting

- Saved twelve Pen.dev frames for workload, verification, restricted previews,
  reports, case actions, record inspection, categories and decision history.
- Added Company Admin Overview and paginated queues. The verification UI uses
  the submitted profile and exact revision, existing pending-state decisions
  and context-bound document tickets. Platform records support inspection,
  audited state changes and service category create, rename and deactivate.
- Added Customer/Company report actions for reviews, listings and permitted
  conversation content, stable request keys and report receipts. Admin case
  decisions check the expected state and save the audit and target change
  together. Private message evidence is limited to the reported message and
  its exact attachment while the case is under review.
- Review decisions immediately change source ratings. Blocking invalidates
  existing sessions and disconnects affected sockets. Blocking an Owner also
  deactivates public company operations. Unblocking preserves verification and
  requires an explicit company reactivation.
- Kept PDF validation bounded and isolated from server and test preloads. The
  existing positive upload fixture now sends explicit file MIME types. Adjusted
  the analytics regression assertion to wait for cache removal.
- Updated OpenAPI, Postman and the [moderation contract](25-admin-and-moderation.md).
  Used existing navigation, media and native tooling.

### Verification

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types`, `npm run openapi:validate` | Passed. OpenAPI 3.0.3 has 85 paths. |
| API `./node_modules/.bin/tsx --test --test-concurrency=2 tests/moderation.test.ts tests/companies.test.ts tests/media.test.ts tests/reviews.test.ts tests/showcase.test.ts` | All 26 passed, including four P21 cases covering decision races, report retries, exact attachment authorization, revoked access, rating changes, account blocking and category rules. The six media tests also passed separately after the PDF worker fix. |
| Mobile `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent --testTimeout=30000` | Passed. 68 tests across 18 suites. The three P21 cases cover report validation and stable retry, report-bound preview and failure, and retaining a verification note after a stale decision. |
| Pen.dev and Postman | Twelve frames reported zero clipping. All 14 Postman operations match OpenAPI and their scripts parse. |
| Android Company debug `./gradlew --offline :app:assembleDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Passed with a disposable app ID. Existing Gradle deprecation warnings remain. |
| Android 14 USB device V2409 | Signed in as Admin against an isolated API and replica set, read workload and opened the submitted profile. Saved a verification correction, opened the exact reported message, then saved and confirmed the case decision. |
| Media delivery | Isolated tests use a controlled provider adapter. Live Cloudinary remains unverified. |
| Native iOS | Requires macOS/Xcode. |

**Next prompt: P22 — Full-system quality and measured acceptance.**

## 17 December 2026 — P22 Full-system quality and measured acceptance

- Extended the [isolated handover journey](../../servoryx-api/tests/seed-demo.test.ts) on the real runtime. Two Customers and two tenants verify private history; Owner invites a branch-scoped Manager, who enrolls once, joins the authorized socket room and replies. Revocation blocks both REST and room rejoin. The worker produces a saved reply notification; Customer submits a review; Admin correction keeps an unverified company hidden and moderation immediately removes a review from ratings. The unchanged API suites also exercise 20-way inquiry and message races, transaction rollback, refresh/invitation replay, failed uploads and bounded Admin evidence.
- Aligned Explore's offline notice with its [editable phone frame](../design/servoryx-mobile-ui.pen) and exposed its status and reconnect instructions to assistive technology. The Manager company switcher exposes the selected company as a control value rather than an optional hint. Added [accessibility assertions](../../servoryx-mobile/__tests__/Accessibility.test.tsx).
- API: `npm test -- --test-concurrency=2` passed 133 tests; `npm run typecheck`, `npm run test:types`, `npm run build` and `npm run openapi:validate` (89 paths) passed. Mobile: `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent` passed (19 suites, 82 tests on the final workspace snapshot, including concurrent media work). No new P22 dependency or client/server contract change.
- The [timing runner and matrix](29-acceptance-evidence.md#p22-measured-acceptance) record the dataset, thresholds, concurrency and p95/max. PER-01, PER-02 and PER-04 passed locally. PER-03 separately passed on Android: 20/20 Owner analytics opens showed relevant results under 3 s, p95 1,558 ms. Restricted Cloudinary smoke verified signed bytes, expiry and unsigned original/derivative denial for disposable synthetic files. Upload times were measured separately and both cloud objects removed.
- Built both ARM64 Android debug audiences with temporary `.p22` IDs and tested on the Android 14 V2409 over USB against a disposable replica set and isolated runtime. Customer opened a verified branch service, saw required-text validation, dismissed the keyboard and submitted. Owner replied, then Customer opened the saved notification and submitted a review. Existing app installations, sessions, local DB and demo volume were left intact.
- Compared native Explore (light, dark and offline), Choose a service, Customer Conversation and Owner Analytics with their editable references. Android Explore wrapped at 1.5× text; verified network loss/recovery, the offline label in the accessibility tree, and hardware Back with system animations off. Restored phone settings and removed the two test packages and temporary USB mapping. iOS production JavaScript bundle and static Info.plist/three shared scheme parsing passed; no native iOS build was run.
- Remaining: actual first-time participant results (USA-01/02/06), native iOS build/device and VoiceOver/Dynamic Type on macOS/Xcode, complete Android screen-reader/permission and live push coverage. An exploratory rapid force-stop series returned to sign-in; repeated cold restore needs a focused check separate from PER-03. The live restricted-provider smoke does not replace native picker/preview or FCM/APNs verification.

**Next numbered prompt: P23** continuation for platform/release checks. P22 stays **IMPLEMENTED_AWAITING_VERIFICATION** until its outstanding acceptance evidence is available; P24 is not restarted.

## 14 December 2026 — P23 App audiences, deployment and release configuration

- Added Android `customer`/`company` flavors and iOS `ServoryxCustomer`/`ServoryxCompany` schemes over the shared React Native code. Each audience has its own name, icon, IDs, links, public environment, and optional matching Firebase registration. Release uses `com.servoryxmobile.customer` and `com.servoryxmobile.company`. Debug IDs append `.debug`.
- Customer branch links resume after Customer sign-in. Company links feed Manager enrollment. The API can issue the corresponding HTTPS link with the one-time token in its fragment. Existing authentication and tenant policy continue to authorize access. Updated OpenAPI and Postman for both link forms.
- Added audience-specific run and release scripts. Android uses operator-provided signing inputs. Apple archives use a named distribution profile and team with separate optional push/link entitlements. No new project dependencies or lockfile changes.
- Added the API image, production Caddy/Compose configuration, mounted provider secrets, API and standalone outbox worker processes, readiness and graceful shutdown. Added GitHub Actions jobs for tests, image build, both Android debug builds and both unsigned iOS simulator builds. Wrote the [packaging, Atlas, backup/restore and deployment runbook](26-packaging-and-deployment.md).

### Commands and evidence

| Command or check | Result |
| --- | --- |
| API `npm run build`, `npm run test:types`, `npm run openapi:validate` | Passed. OpenAPI validates with 85 paths. Postman invitation assertions parse and pass for native and HTTPS test links. |
| API `./node_modules/.bin/tsx --test --test-concurrency=2 tests/*.test.ts` | All 128 tests passed across 14 suites. A separate 24-test deployment/contract regression also passed. The worker test observed a committed inquiry consumed by the standalone process on the same isolated replica set. Secret-file error mapping and graceful shutdown passed. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand --silent --testTimeout=30000` | Passed, 70 tests across 19 suites. Link tests exercise audience paths, saved IDs, malformed input and token placement. |
| Android `./gradlew --offline :app:assembleCustomerDebug :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a --max-workers=2` | Both passed using Gradle 9.4.1, Java 17.0.21.1, SDK `android-37.0`, Build Tools 37.0.0, CMake 3.22.1 and NDK 28.2.13676358. Existing Gradle deprecations remain. `aapt` confirmed labels and distinct application IDs, and `apksigner verify` passed with the debug certificate. |
| Android 14 V2409 USB device | Both debug variants installed side by side. The Customer branch link returned to its saved branch after sign-in and the Company link enrolled an invited Manager against the isolated API. OS link resolution selected the corresponding audience. Removed the two test installations and their USB forwards after verification. |
| `:app:validateCustomerReleaseInputs` and `:app:validateCompanyReleaseInputs` | Both deliberately rejected missing signing inputs after loading example HTTPS configuration. No signed AAB generated. |
| iOS Xcode project, schemes, Apple plists, entitlements and shell script | Static parsing passed for the project, all eight build configuration references, scheme XML, plists and entitlements. `sh` script parsed. Native Pods resolution, compilation, archive and installation require macOS/Xcode. |
| `docker build --tag servoryx-api:p23-verified servoryx-api` | Passed. Local Linux/amd64 image `sha256:81c3622105f8c080d43310eff407d1316579f47b20aa87d5210a9368ad8b0ccb` runs as `node`. |
| Local Docker Compose 5.8.1 / Docker 29.10.1 smoke | Production Compose and optional overrides passed `config -q`. Caddy 2.11.2 validated the production Caddyfile. The built image ran healthy API and worker processes with isolated MongoDB. Local HTTPS served both association files, `/api/v1/health` and `/api/v1/ready`. Readiness confirmed transaction support and WebSocket upgrade returned HTTP 101. Both processes completed graceful shutdown. This used a local CA and disposable signing identities. |

### Local APKs

Paths relative to `servoryx-mobile/android/app/build/outputs/apk/`. These are ARM64 debug APKs built with the default emulator API origin. The USB smoke used separately built variants pointing to the local API over `adb reverse`.

| APK | SHA-256 |
| --- | --- |
| `customer/debug/app-customer-debug.apk` | `97a06a1101b134fadc81c558d460f513b2e1743405470b4deda5e9d3949b04d9` |
| `company/debug/app-company-debug.apk` | `e17a18d792a875313a8e4e2b960fffc6a76960a8ba31e99be5e01b7757e17652` |

### Remaining verification

- Signed release artifacts require the Android upload keystore/passwords and Apple distribution certificate, profile and macOS/Xcode. Store delivery and public HTTPS link verification also require the final signing identities and owned domain.
- Hosted rollout and Atlas backup/restore rehearsal require authorized hosting, DNS and Atlas credentials. Live provider checks require Firebase app registrations, FCM server credentials, Apple APNs credentials, and Cloudinary credentials. No remote CI run, public deployment, store submission, or live push was performed.
- P22 acceptance remains pending. Existing repository data and persistent MongoDB volumes were preserved.

**Next prompt: P24 — Final documentation, demo and handover.**

## 14 December 2026 — P24 Final documentation, demo and handover

- Published the [handover](27-handover.md), [four role guides and demo walk-through](28-demo-and-user-guides.md), [acceptance evidence and artifact inventory](29-acceptance-evidence.md), and [resolved dependency inventory](30-dependency-inventory.md). The walkthrough covers text and quotations, persisted notifications, source-weighted ratings, two Manager scopes and an Admin review case. It records the actual Firebase, Maps and Cloudinary requirements for live provider demonstrations.
- Replaced the two missing legacy seed commands with `npm run seed:demo`. The CLI targets `servoryx_demo` on the fixed local replica and rejects production mode. It requires an operator-supplied local password, validates domain documents, and commits the seed marker and demo records together. Repeat runs preserve changes and collisions roll back writes. The demo has seven accounts, two verified companies and one pending company, both business types, four branches across three cities, mixed Manager grants, three reviews, and demo inquiry/report/catalogue data. Placeholder media references have no provider payloads or delivery URLs.
- Aligned the numbered academic chapters with Android/iOS, React Native/TypeScript, the 25 domain collections, Caddy/worker topology and actual tenancy/state rules. Regenerated editable Draw.io sources and PNG previews for Figures 3-3 and 3-4. Indexed the existing 13 Pen.dev pages and 132 frames. No change to the 18 FR or 10 use-case identifiers or the formal acceptance thresholds.

| Command or check | Result |
| --- | --- |
| API `./node_modules/.bin/tsx --test --test-concurrency=2 tests/*.test.ts` | **129 passed**, 14 suites, zero failures. The new seed test verified wrong databases are refused, collision rollback, concurrent/repeated runs, and the demo over real Express HTTP on an isolated replica set. It exercised saved branch search, effective pricing, weighted ratings, all four roles, allowed/denied Manager branches, pending Admin queue and a Customer → Owner quotation → in-app notification → review round trip. |
| API `npm run test:types`, `npm run openapi:validate` and `npm run build` | Passed. 85 OpenAPI paths validated. Cross-checked 124 Postman request paths and parsed 130 scripts. |
| `npm run db:status` and seed production guard | Existing independent development primary reported `servoryx-rs` on 27018. Production-mode seed invocation exited with the bounded error. The demo journey used a disposable replica set, with no demo credentials or records installed into the host’s persistent databases. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand --silent --testTimeout=30000` | Passed. **70 tests**, 19 suites. P24 had no native source changes. |
| Documentation and artifacts | Checked local Markdown targets, all 52 acceptance mappings, ten editable Draw.io sources and both updated PNGs. Parsed Pen.dev source to count 132 frames. Both P23 APKs remained available at their recorded paths and matched their P23 SHA-256 values. The P23 local image tag resolves to the recorded build. No new native build or release artifact was produced in P24. |

P22 participant tasks, timed performance runs and cross-platform accessibility/robustness acceptance remain open. P23 still needs signed Android release, macOS/Xcode with resolved Pods and Apple signing, both audiences' live push and public link verification, hosted rollout and Atlas restore rehearsal. P24 finishes the handover. Project release completion depends on that outstanding evidence.

**Next outstanding prompt: P22 — Full-system quality and measured acceptance.**

## 14 December 2026 — Customer Account redesign

**Status** `IMPLEMENTED_AWAITING_VERIFICATION` for the native photo selection round trip, native iOS and live media delivery.

- Added ten editable Customer Account frames to the **Account access** page of the [mobile canvas](../design/servoryx-mobile-ui.pen). The frames cover light and dark appearance, profile loading and recovery, editing the name, changing the photo and changing the password.
- Implemented the approved profile card, grouped settings and persisted header theme control in the Customer Account tab. Name editing reuses the existing profile form. Photo selection uses the existing native picker with a preview and retry. The password form checks confirmation and returns to sign-in after a successful change.
- Added private `ACCOUNT_PHOTO` uploads and transactional replacement. The media path checks the active Customer and the current reference before granting downloads. Password change verifies the current password and invalidates existing access, refresh credentials, connected sessions and push registrations. Updated OpenAPI, the Postman collection and the [account](10-auth-and-sessions.md) and [media](11-media.md) runbooks. Reused the existing dependencies and updated the Apple Photo Library usage text.

| Check | Result |
| --- | --- |
| Pen.dev phone frames | Reviewed the 390 × 844 light and dark Account designs and the photo/password form renders. Bounds check reported no clipped layers across the ten new frames. |
| API `./node_modules/.bin/tsx --test --test-concurrency=1 tests/auth.test.ts tests/media.test.ts` | 17 passed. Covers racing password updates, revocation on every device, private photo reads, replacement and retries. |
| API typecheck, build, test types and OpenAPI | Passed. 87 documented OpenAPI paths. The three new Postman requests match the contract and their scripts parse. |
| Mobile `npm run typecheck`, `npm run lint`, `npm test -- --runInBand --silent --testTimeout=30000` | Passed. 71 tests across 19 suites. Covers profile edit, theme switching, photo retry and password validation, update and sign-in handoff. |
| Android ARM64 debug | Customer test build compiled and installed under a disposable application ID. Reviewed Account in light and dark on the USB device against an isolated API and replica set. Dark mode survived relaunch. Password change returned to sign-in and the account accepted the new password. |
| Android photo picker | The native picker opened. The picker did not expose the synthetic test album by name, so selecting and saving a file in that device run remains unverified. Isolated API and mobile tests covered photo upload, retry, replacement and access with controlled provider responses. |
| iOS and cloud | Parsed the updated Info.plist. Native iOS build/runtime requires macOS and Xcode. Cloudinary is unconfigured locally and live upload and delivery remain open. |

### 17 December 2026 — Media upload and preview redesign (design only)

- Audited and rebuilt the seven original editable frames on Pencil page `p69lC`. The [redesign plan](../design/media-upload-redesign/plan.md) records the findings and links each 2× PNG. Preserved the page and frame IDs, verification/privacy boundaries and dark catalogue example.
- Reviewed all seven 384 × 844 dp renders. Checked layout at 360 and 414 dp, including narrow replacement labels and the photo/CTA boundary; checked key text/CTA contrast pairs and found no unresolved component references on the page. Verified seven decodable 768 × 1688 PNGs.
- No mobile, API, dependency or native changes. No Android/iOS or live provider checks were run; P06 verification status is unchanged.

#### React Native implementation follow-up

- Implemented all seven frames in the shared media flow. Owner verification opens the choose, review, progress, cancelled, failed and private-ready screens; the service catalogue shows the selected photo, its file details and publication visibility. Existing inline account, chat, company profile and showcase upload controls remain in place.
- Upload retry retains the selected file and request key. A staged document is not a verification submission; opening a PDF still requests authorized delivery before handing off to the device. The development gallery previews all seven states with synthetic fixtures only. No API contract, dependencies, native configuration or provider settings changed.
- Mobile `npm run typecheck`, targeted ESLint and `npm test -- --runInBand --silent` passed (19 suites, 82 tests). Coverage includes progress, cancellation with a late response, stable retry keys, offline/invalid input, scoped catalogue selection, session cleanup, and an authorized PDF preview retry with controlled responses. The iOS production JavaScript bundle passed; native iOS requires macOS/Xcode. Live raw PDF delivery was not exercised.
- Android `:app:assembleCompanyDebug` passed for ARM64 with an isolated review application ID. On the V2409 (Android 14/API 34), compared all seven rendered gallery states with Pencil, confirmed the 45% progress indicator and Cancel-to-Retry transition, and checked that the catalogue photo and bottom actions rendered. This was a fixture walkthrough, not a real native picker or live upload/PDF delivery test.

### 17 December 2026 — Inquiry inbox and chat redesign (design only)

- Audited and redesigned all 12 editable frames on Pencil page `okYQ4`. The [plan and PNGs](../design/inquiry-chat-redesign/plan.md) cover branch/service selection, new inquiry, both inboxes, chat, estimates, pending/unconfirmed sends, private photo failure and changed access. Kept the original page and frame IDs.
- Reviewed the 384 × 844 dp renders and checked layouts at 360 and 414 dp, including the quote card and bottom composer. No unresolved component references on the page. Verified all 12 distinct PNGs decode at 768 × 1688 px.
- No mobile, API, dependency or native changes for this redesign; no Android/iOS or live messaging checks were run. P15/P16 verification status is unchanged.

#### React Native implementation follow-up

- Implemented all 12 `okYQ4` designs in the existing inquiry routes: branch and service selection, the new inquiry form, both inboxes, chat and quotation layouts, sending and unconfirmed drafts, the private photo failure viewer, and the Manager access-change screen. Pickers, pagination, report/review actions, and saved messages still use the existing data sources.
- Kept server confirmation and stable retry keys, separated listed prices from quotations, and kept restricted photo bytes hidden until an authorized ticket succeeds. The photo viewer clears expired tickets. No API contract, dependency, native configuration, or production data changed.
- ARM64 Customer and Company debug builds passed. On V2409 (Android 14), an isolated seeded API and replica set verified branch → service → new inquiry, both inboxes, an Owner quotation received by the Customer, and the Manager scope selector. Live grant revocation removed the conversation and displayed **Refresh access**. Device review used synthetic records; pending/unconfirmed and private photo failure/retry were verified in component tests, not with a live private photo.
- Mobile TypeScript and targeted ESLint passed. The full mobile suite passed (19 suites, 84 tests); the final inquiry/discovery/live rerun passed (3 suites, 18 tests). OpenAPI validation (89 paths) and the 9 isolated inquiry API tests passed. The iOS production JavaScript bundle passed; native iOS still requires macOS/Xcode. Next numbered phase remains **P23**.

### 17 December 2026 — Scoped analytics dashboards redesign (design only)

- Audited and redesigned all six original frames on Pencil page `wLP4G`. Split the combined load failure and permission-change mockup into two mutually exclusive screens, for seven editable frames and [seven PNG exports](../design/scoped-analytics-redesign/plan.md). Preserved all original frame IDs and existing analytics scope rules.
- Reviewed the 384 × 844 dp renders and checked layouts at 360 and 414 dp. Confirmed the seven UTC date rows, bar scale and totals agree (64 views, 8 inquiries, 5 visible reviews in the sample). No unresolved component references; all seven PNGs decode at 768 × 1688 px.
- No application, dependency, native device or live analytics changes/checks; P20 implementation verification status is unchanged. The V2409 was not used for this redesign.

#### React Native implementation follow-up

- Converted all seven `wLP4G` frames in the existing [Analytics feature](../../servoryx-mobile/src/features/analytics/). Owner and Manager keep their existing entry points, exact authorized scopes and 30-day default. The scope picker groups listed branches using their real parent names; it does not invent locations. The 7-, 30- and 90-day choices show inclusive UTC dates.
- Dashboard cards distinguish period activity from currently enabled offerings. The chart uses a labeled zero baseline; the virtualized daily breakdown exposes all three counts, zero days and matching totals. Load failure keeps the period and offers retry; access changes hide the protected dashboard and daily values and discard cached records for the revoked scope.
- No API contract, backend logic, dependencies or native configuration changed.
- Mobile `npm run typecheck`, `npm run lint` and `npm test -- --runInBand --silent --testTimeout=30000` passed (19 suites, 84 tests). The three focused analytics tests passed, including an open daily panel closing on revocation. The four API analytics cases passed (`tsx --test tests/analytics.test.ts`) using isolated replicas. The iOS production JavaScript bundle passed; native iOS still requires macOS/Xcode.
- Android 14 V2409: compared the Company dashboard, scope picker and daily table against Pencil at 384 dp with the local demo API. Checked Owner company-to-branch selection, the seven-day UTC range, zero days and totals in the daily table, and hardware Back dismissing the period picker. The error and access-change states were exercised in mobile tests rather than forced on the device.

### 17 December 2026 — Admin queues and reporting redesign (design only)

- Audited and redesigned all 12 editable frames on Pencil page `nRfLM`, keeping the original IDs. The [redesign plan and exports](../design/admin-reporting-redesign/plan.md) cover workload, verification, restricted PDF preview, reporter intake and receipt, the moderation queue and evidence, records, categories, stale decisions and audit history.
- Reviewed 384 × 844 dp renders; verified layouts at 360 and 414 dp, shared component references, case and revision consistency, and key action/status contrast. All 12 distinct PNGs decode at 768 × 1688 px.
- No application, API, dependency, database or native device changes. P21 implementation verification status is unchanged.

#### React Native implementation follow-up

- Implemented all 12 `nRfLM` frames in the existing Admin and reporter routes: workload, verification queue and revision detail, dark protected document viewer, report form and receipt/history, moderation queue and evidence, platform records, categories, stale decisions and the saved audit trail.
- Restricted previews still obtain tickets only through the selected revision or report. Stale verification decisions retain the unsaved note and require reloading the record before another save. Reports keep the existing request key and DTO, and decision history does not reopen private evidence. No backend contracts, dependencies, native configuration or persistent data changed.
- Mobile typecheck, targeted ESLint, and the full Jest suite passed (19 suites, 85 tests). OpenAPI validation passed (89 paths), and 19 isolated moderation/company/media API tests passed. The iOS production JavaScript bundle passed; native iOS still requires macOS/Xcode.
- Android Customer and Company ARM64 debug builds passed. On V2409 (Android 14), the isolated demo verified Admin verification navigation, the protected viewer showing **Retry preview** when a ticket was unavailable, a report from open to resolved with its audit trail, and the platform record/category selectors. The Customer submitted a report, received the saved receipt and opened Your reports. Successful PDF handoff and stale-note recovery were verified in mobile tests, not with a live document provider. Next numbered phase remains **P23**.

### 17 December 2026 — Owner operations and verification redesign (design only)

- Audited and rebuilt all 19 editable frames on Pencil page `Ch1Cf`, retaining their original IDs. The [redesign plan and previews](../design/owner-operations-redesign/plan.md) cover Owner hubs, company profile, verification and revision history, business and branch tools, catalogue, branch prices, retry and deactivation.
- Checked layouts at 360, 384 and 414 dp, with representative rendered previews, and found no unresolved component references. Verified 19 distinct 768 × 1688 px PNGs, including the sample catalogue thumbnail.
- No React Native, API, dependencies, database, native device or GitHub changes were made for this design pass. P12 implementation verification status is unchanged.

#### React Native implementation follow-up

- Implemented all 19 `Ch1Cf` frames in the existing Owner routes. Updated Overview and Workspace, profile and image controls, the five verification views, business editing and tools, branch location and hours, catalogue and service editing, branch pricing and currency compatibility, save failure, and deactivation confirmation.
- The existing scoped APIs, private evidence checks, staged uploads, verification request keys and working-hour rules are unchanged. The branch price summary shows saved effective prices while edits remain in the form. A failed branch save keeps entered location and hours for retry. No backend contract, dependency, native configuration or persistent data changed.
- Mobile TypeScript, targeted ESLint and the full Jest suite passed (19 suites, 86 tests). The focused Owner, Manager and media rerun passed (22 tests), including the new overlap/save-retry interaction. The Android Company ARM64 debug build and Android/iOS production JavaScript bundles passed. OpenAPI validation passed (89 paths) and all 8 isolated Owner/verification API tests passed, including the draft-to-discovery journey.
- On V2409 (Android 14), the isolated demo verified Overview and Workspace, company image controls, revision history and snapshot/evidence navigation, business, branch and hours, and catalogue screens. A pending Owner saw editing and business tools locked and could still open the submitted revision. Resetting the PKR 1,250.00 override left the current price unchanged until Save, which applied the PKR 1,500.00 base price. Canceling deactivation kept the branch active. Native iOS still requires macOS/Xcode. Live provider uploads, PDF delivery and the configured map picker were not tested. Next numbered phase remains **P23**.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 15 December 2026 — Customer Explore redesign

**Status** `IMPLEMENTED_AWAITING_VERIFICATION` for the final Android hero crop capture, native iOS and live map rendering.

- Updated 27 editable Customer frames on the existing [Pen.dev canvas](../design/servoryx-mobile-ui.pen). The frames are on **Customer discovery and profiles**, **Inquiry inbox and chat**, **Inquiry reviews and ratings**, **Products and scoped portfolio**, and **Admin queues and reporting**. They cover the 23 approved screens and states plus dark, offline, denied location and quotation previews.
- Implemented the Explore and List/Map layouts, profile actions and branch pricing, public reviews and galleries, service selection, new inquiry, Customer chat and report form in React Native. Search uses saved branch filters and coordinates. The app bundles the Explore hero and reads listing photos and company logos through the existing media contract.
- Reused the existing route parameters, query keys, cursor paging, scoped visibility, inquiry submission keys, quotation behavior, moderation targets, anonymous public review data and native permissions. Updated the [Customer discovery runbook](16-customer-discovery-mobile.md).

| Check | Result |
| --- | --- |
| Pen.dev visual review | Rendered the hero in light and dark, map, company and branch profiles, product detail, conversation and quotation. The individual frames keep editable controls and use project-relative image assets. |
| Mobile TypeScript, ESLint and Jest | TypeScript and lint passed. All 19 mobile suites recorded passing results across runs. The six Discovery tests passed on the final rerun, including saved location labels, overnight hours, map fallback, cursor paging and branch/service links. |
| Android USB on V2409, Android 14 | ARM64 Customer debug build passed. On the isolated test API, signed in, opened Explore, loaded branch results, recovered from the keyless Map to List, selected a branch and service, and sent a new inquiry. Confirmed the selected offering and first text message directly against the isolated API. The first device capture exposed the hero crop. The app now sizes the image to the measured card. Follow-up screenshot capture returned an empty file, so visual confirmation of the corrected crop remains open. |
| iOS JavaScript production bundle | Passed. Metro generated the bundle and copied the Explore hero asset. Native build/runtime needs macOS and Xcode. |

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 15 December 2026 — Meridian catalogue images in the local demo

- Enabled public WebP delivery from the generated Meridian image directory for
  the local `servoryx_demo` API. The server verifies the current company or
  service attachment on every download. The debug mobile client resolves the
  returned image path against its configured API origin. The OpenAPI contract
  and Postman collection include the local download endpoint.
- Compared all 13 live downloads against their workspace files. On the USB
  Android Customer app, confirmed the logos on both new Plumbing branch cards
  and the photo on the Rawalpindi Exposed pipe joint repair service detail.
- All eight isolated media tests passed, including public demo attachment
  revocation. Mobile typecheck, lint, and the ten Media and Discovery tests
  passed. API build, test typecheck and OpenAPI validation with 88 paths passed.
  Live Cloudinary and native iOS checks remain open.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 15 December 2026 — Explore to Company Profile

- Used the approved [Explore and Company Profile PNG](../design/company-first-explore/explore-to-profile.png)
  and [map and service chooser PNG](../design/company-first-explore/map-to-services.png)
  directly as the implementation reference. Explore highlights, result cards
  and the selected result on the map open the company with the branch selected.
- Added one cursor-paged public company branch route and OpenAPI/Postman examples.
  It returns exact eligible branch, city and service counts and independently
  validates the entry branch under the same company. No schema migration or
  dependency installation was needed.
- Reused the native maps, branch service details and inquiry routes. Company
  List and Map share category and branch selection. Nearby map pins can be
  opened as a group. Company Profile uses the available public logo and cover.
  When the company has no cover, the compact identity header is used.
- Android USB verification on V2409 covered Electrical Explore → Company
  Profile with Karachi Saddar selected, the four eligible Meridian branches,
  map fallback, Plumbing → Lahore Johar Town → Exposed pipe joint repair at
  `PKR 1,800.00` with its photo, and Back to the Electrical search results.
- All 7 isolated API Discovery tests and all 11 targeted mobile Discovery and
  Media tests passed. The map test covers grouping and selecting nearby saved
  locations. API build and test types, OpenAPI validation with 89 paths,
  mobile typecheck and lint, and the iOS production JavaScript bundle passed.
- Live Android map tiles still require the Maps SDK key in the Customer debug
  build. Native iOS map and layout verification still requires macOS/Xcode.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 15 December 2026 — Demo Meridian About, Reviews and Portfolio

- Enriched the company description and demo office address in the local
  `servoryx_demo` database. Added five visible reviews backed by five synthetic
  inquiry histories and three company-scope portfolio posts with five images.
  Imported history is marked processed to avoid triggering live notifications.
  Repeating the import created zero extra reviews or posts.
- Live public company and review responses agreed on `4.6` across five reviews.
  The public portfolio returned all three posts and five matching WebP files.
  Local demo delivery rechecks the current published portfolio attachment on
  every request. The eight isolated media tests passed, including rejection
  after a demo portfolio post is unpublished. API test types and OpenAPI with
  89 paths passed.
- On the USB Android Customer app, reopened the company and checked the updated
  About address, the five-review list, and a visible portfolio photo.
- Prepared PNG proposals for [About](../design/company-profile-tabs/about.png),
  [Reviews](../design/company-profile-tabs/reviews.png) and
  [Portfolio](../design/company-profile-tabs/portfolio.png). About groups the
  company description, businesses and contact. Reviews and Portfolio propose
  recent content previews inside the tabs. The mockups are for design review.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 15 December 2026 — Company Profile About, Reviews and Portfolio tabs

- Implemented the approved PNG layouts directly with the existing React Native
  theme and components. About displays business branch counts and public contacts.
  Reviews shows the public score and up to three recent reviews. Portfolio
  features the latest published project and up to two compact project cards.
- The previews use the existing public review and portfolio APIs with `limit=3`.
  The full lists and project details use the existing routes. Portfolio cards
  show a location only when a caption provides it. The layout wraps at larger
  font sizes. The company profile handles loading, empty, retry and unavailable
  states for both preview requests.
- Passed all 20 targeted Discovery, Reviews, Showcase and Media tests. These
  include preview request bounds, loading recovery, empty states and navigation
  to the full lists and project detail. TypeScript, lint and the iOS
  production JavaScript bundle passed.
- Verified the three tabs on the USB Android Customer app using Meridian data,
  including its 4.6 rating, five-review list, project thumbnails, project
  detail and the full gallery. Native iOS still requires a macOS/Xcode run.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 16 December 2026 — Live Cloudinary check for Customer profile photos

The API accepted the three configured Cloudinary settings, but the live
Cloudinary ping returned HTTP 401 (`cloud_name` mismatch). A synthetic PNG
submitted as `ACCOUNT_PHOTO` through the real API on an isolated MongoDB
replica also received HTTP 401 from Cloudinary. Servoryx returned HTTP 503
`MEDIA_UNAVAILABLE`; no media row was created and the profile was unchanged.
After the local settings were edited, the authenticated ping still returned
HTTP 401 (`cloud_name` mismatch). A direct synthetic WebP upload through the
Servoryx adapter also returned HTTP 401; no live download was issued.

- API `tsx --test --test-concurrency=1 tests/media.test.ts`: 8 passed, including
  private photo access, replacement and idempotent attachment with a controlled
  provider. The SDK signer test was offline.
- Mobile Jest `auth-ui.test.tsx` and `media.test.tsx` (in-band): 7 passed,
  including the Customer photo selection, save and retry flow with controlled
  API responses.

After another credential update, the live Cloudinary ping passed. The real API
on an isolated replica set uploaded a synthetic photo, saved it to a Customer
profile, and downloaded the normalized WebP after a fresh sign-in. Repeating the
same upload key reused the asset. Anonymous and unrelated accounts could not
request access, and unsigned Cloudinary URLs for both the original and a
transformation were blocked. A second upload replaced the photo, persisted on
reload and prevented new links for the previous photo. Both synthetic
Cloudinary assets were removed.

The existing mobile upload and profile save already use the server's Cloudinary
adapter; no application code changed. The local API was ready and had already
started after the settings update. This run did not change persistent MongoDB
data or exercise the native photo picker. Live raw PDF delivery, signed URL
expiry, and native iOS verification remain open.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 16 December 2026 — OpenStreetMap in Company Profile

- Replaced the Customer **Company Profile → Branches → Map** renderer with
  MapLibre React Native 11.5.2 and OpenFreeMap's OpenStreetMap-based tiles.
  No Maps API key or backend change is required for this tab.
- Kept the approved map card, branch filters, grouped pins, zoom controls,
  selected branch and View services flow. Added visible map attribution and
  kept retry and list fallback. Explore and the Owner's branch pin picker
  retain their existing provider and setup.
- The 10 Discovery tests passed, including keyless company map selection,
  nearby group selection, and failure/retry/list recovery. Mobile TypeScript,
  ESLint, and the iOS production JavaScript bundle passed.
- Android Customer ARM64 debug APK built and installed on the V2409. Without
  a Google Maps key, live map tiles and attribution rendered for Demo Meridian
  Electrical. Opened the Islamabad/Rawalpindi pin group, selected Islamabad
  F-10, and reached its service chooser. Native iOS remains unverified; run
  CocoaPods and build on macOS/Xcode.

### Company map camera and service chooser follow-up

- The company overview fits all loaded branches in the chosen category and
  labels their cities, including labels for nearby groups. **All locations**
  restores the overview. Zoom-in controls stay anchored to the selected
  branch until a manual map gesture, and repeated taps accumulate.
- The selected-branch card under **Choose a service** opens the existing
  Company Profile map centered on that branch's validated, stored
  coordinates. Back returns to the same service chooser. No new API or
  native dependency was required.
- Mobile TypeScript, ESLint and all 11 Discovery tests passed. On the Android
  14 V2409 Customer debug app, the Meridian overview showed all four cities
  (Rawalpindi and Islamabad grouped). Verified the Rawalpindi service card
  opened its street-level marker, **All locations** restored the overview,
  two quick zoom taps kept the selected branch in view, and Back returned to
  its service chooser. This follow-up did not run native iOS.

### Branch names and pins in the all-locations view

- Replaced city-only overlays with branch names and location-pin icons. The
  selected pin and label use the primary color. A tight two-branch group
  shows both names on separate lines; larger groups show one branch and the
  remaining count. Either the label or the pin can be tapped.
- Mobile TypeScript, ESLint and all 11 Discovery tests passed. Android V2409
  live tiles showed all four Demo Meridian Electrical branch names. Tapping
  the Lahore Johar Town label selected it; tapping the Rawalpindi/Islamabad
  labels opened the nearby branch choices. Native iOS not run.

### Explore and Choose a service refresh

- Implemented both PNG mockups directly in the mobile app. Explore uses a
  compact location picker, category switcher, search banner and branch-first
  cards with real company logos, ratings and service preview prices.
- Choose a service groups the selected branch's actual service photos and
  effective prices. The Map action opens the selected OSM pin; Back preserves
  the search. Service-name search filters the full eligible branch catalogue
  before pagination. Updated OpenAPI, Postman and the discovery notes.
- Mobile TypeScript, ESLint and all 12 Discovery tests passed. API and test
  TypeScript, OpenAPI validation (89 paths) and all 8 public Discovery tests
  passed. The iOS production JavaScript bundle built; native iOS was not run.
- Verified both screens on the Android 14 V2409. Opened Rawalpindi Satellite
  Town from Explore, searched for `pipe`, saw its PKR 2,000.00 service, opened
  the map at the correct pin and returned to the filtered list. No new
  dependencies or design-file edits were needed.

### Company app Account, Overview and Workspace refresh

- Implemented the [approved Owner and Manager PNGs](../design/company-role-refresh/plan.md)
  directly in React Native. Company Account now groups identity, appearance and
  personal settings. Both roles use the existing profile editor; only the Owner
  gets the verification documents destination. Customer and Admin keep their
  existing Account/More layouts.
- Owner Overview and Workspace put live company and verification status first,
  followed by company tools, setup progress and actual business profiles.
  Manager Overview and Assigned put current company, scope, branch and exact
  grants first. Existing route gates, revocation handling and API rules remain
  in place. No API, dependency, native configuration or Pen edits.
- Mobile ESLint and TypeScript passed. The full mobile Jest suite passed
  (19 suites, 79 tests), including Company Account for both roles and Manager
  scope switching and revocation. The iOS production JavaScript bundle built;
  native iOS was not run.
- On Android 14 V2409, checked the installed Company debug app against the
  mockups using the existing Demo Meridian Owner session: Overview opened
  Workspace; Account opened Edit profile and Verification documents.
  Manager was verified through mobile tests, not a native Manager session.

### Owner Workspace Company tools refresh

- Documented the [384 dp preview baseline](03-mobile-design.md#visual-acceptance)
  without fixing React Native layout widths. Created and implemented four
  [PNG boards](../design/company-tools-refresh/plan.md) for the company profile,
  verification and revision history, Manager/invitation lists, and the access
  grant editor, review and share screens. No Pen, API, permission, or dependency
  changes.
- Grouped the profile fields and media actions, bounded long multiline inputs
  by visible lines while preserving native scrolling, moved correction notes
  ahead of evidence, and made revisions, memberships and grants easier to scan.
  Kept validation, saved drafts, private evidence, invite expiry, required
  grant actions and revoke confirmations.
- Verified the Company tools on the Android 14 V2409 with the existing Owner
  session. Profile opened at 360, 384 and 414 dp, plus 384 dp with 1.3× text.
  Checked the verification overview/history, memberships, invitations and
  invitation form at the default width; no live invitation or revision was
  submitted. Restored the device's original density and font size.
- Mobile ESLint, TypeScript and all 79 Jest tests across 19 suites passed.
  The iOS production JavaScript bundle built; native iOS was not run.

### Editable mobile canvas refresh

- Rebuilt the approved [Explore and company profile flows](../design/company-first-explore/),
  [profile tabs](../design/company-profile-tabs/),
  [latest Explore and service chooser](../design/explore-service-refresh/),
  [company-role screens](../design/company-role-refresh/) and
  [company tools](../design/company-tools-refresh/) as editable Pen.dev layouts.
  The newer Explore and service chooser layouts supersede the earlier versions
  shown in the combined flow boards. The PNGs remain available as references.
- Added 27 editable frames and removed 23 superseded frames, including the
  legacy Customer profile and profile-saved layouts. Kept the redesigned
  Customer Account frames, unique workflow states and shared components.
- Saved [the canvas](../design/servoryx-mobile-ui.pen) in Pen.dev. Reviewed all
  27 refreshed frames in rendered previews; all fit their layer bounds, and
  no component references were broken. The canvas now has 144 design frames
  and 9 reusable components across 13 pages. No app code changed.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 17 December 2026 — Local demo marketplace expansion

- Ran [the additive marketplace seed](../../servoryx-api/scripts/seed-demo-marketplace.ts)
  against `servoryx_demo`. Added seven verified synthetic companies with their
  own Owner accounts and logos. Four offer both businesses, two offer only
  Plumbing and one offers only Electrical. Added 11 businesses, 25 branches,
  44 catalogue services and 75 enabled offerings across Pakistani cities.
  Every new branch has three enabled services, including one branch-specific
  PKR price. No Manager, inquiry or review fixtures were added.
- The optional seed is restricted to the fixed local replica, writes all data
  and its replay marker in one transaction, and preserves the base demo.
  Documented the [company logins and setup](28-demo-and-user-guides.md#optional-expanded-marketplace).
  Updated OpenAPI, Postman and the debug mobile media client to support the
  bundled logo and catalogue WebP images through the existing publication
  checks. No dependency or native configuration changes.
- Live checks found 10 companies total and confirmed the original three
  companies and related records were unchanged. All 25 new branches appeared
  in public discovery with three valid offerings each. All 51 public asset
  references decoded as WebP. Existing Meridian media still works; missing and
  restricted marketplace image references returned 404. Demo Owner sign-in
  returned 200 and sign-out returned 204. Seed replay made no writes.
- API build, test typecheck, OpenAPI validation (89 paths) and nine isolated
  seed/media tests passed, including rollback on a late Owner collision and
  concurrent retries. Mobile typecheck, ESLint, 18 Discovery/Media Jest tests,
  and Android and iOS development JavaScript bundles passed. On the Android
  V2409 Customer debug app, Flowline logos and prices rendered in Explore
  and Search branches showed both Flowline and Bluewell. Native iOS was not
  run on Linux.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 17 December 2026 — Marketplace company logos and catalogue photos

- Generated [seven original logos and 44 service-specific photos](../../servoryx-api/demo-media/marketplace/artwork-v2/README.md)
  with the built-in ImageGen tool, one output per asset. Reviewed all 51
  compositions and exported distinct WebP files at 384×384 for logos and
  720×450 for service photos.
- The [artwork upgrade](../../servoryx-api/scripts/refresh-demo-marketplace-artwork.ts)
  stages new versioned attachments in the marketplace seed. It replaces only
  stock fixtures, preserves Owner-edited media, and never modifies the
  original three companies. No API contract or mobile changes were required.
- Applied the upgrade to the live local demo: all 51 attachments succeeded.
  Compared every live public image response byte-for-byte with its WebP.
  Verified the new access ticket, 404 for the superseded Cedar logo, and
  continued delivery of the original Meridian logo. Counts remained at 10
  companies, 31 branches and 101 branch offerings. The second seed run made
  no writes.
- API build, API test typecheck, OpenAPI validation (89 paths), and nine
  isolated marketplace/media tests passed, including preservation of a
  customized company logo. No new native device run for this media-only update.

**Next outstanding numbered prompt** P22, full-system quality and measured acceptance.

## 17 December 2026 — Explore Pakistan branch search plan

- Planning only. The [Explore Pakistan plan](../design/explore-pakistan-search/plan.md)
  specifies a shuffled nationwide feed, one city/company/branch-name field,
  a map above the list, and city markers that load independently of card pages.
- Reviewed the existing Explore, discovery API and Company Profile map.
  Checked Markdown whitespace and all 10 local links in the plan. No Pen.dev,
  app, API, database or dependency changes; no runtime checks run.
- Added two ImageGen design boards: [Explore and city search](../design/explore-pakistan-search/01-explore-and-city-search.png)
  and [search interactions](../design/explore-pakistan-search/02-search-interactions.png).
  Visually reviewed all six mockup states and checked both PNGs and their links.
  These are design previews, not native screenshots or editable Pen.dev frames.
- **Follow-up implementation prompt:** `Explore Pakistan search plan implement karo`.
  Existing numbered phase P22 remains unchanged.

## 17 December 2026 — Explore Pakistan implementation

**Status:** `IMPLEMENTED_AWAITING_VERIFICATION` for native iOS. The Customer Explore
layout, image banner, cards, category controls, and bottom navigation were kept.

- Reviewed eight editable Search branches states on the existing
  [Pen.dev canvas](../design/servoryx-mobile-ui.pen), including light/dark,
  loading, selected branch, no matches and map fallback. The existing Explore
  frames were not modified.
- The [public directory](15-public-discovery.md#pakistan-branch-directory)
  enforces Pakistan-only eligibility. Its feed uses a fixed-seed shuffle across
  pages, with optional Explore category refinement and refresh reshuffling.
  Exact city searches return branches across companies and business types;
  other terms match literal city, company or branch names only. Published
  pricing is unchanged. Updated OpenAPI and the Postman collection.
- The [new search screen](../../servoryx-mobile/src/features/discovery/BranchSearchScreen.tsx)
  pairs a single field with a [native clustered map](../../servoryx-mobile/src/features/discovery/DirectoryMap.tsx)
  above the results. Pins page independently of cards; tile and pin-data retries
  leave the list usable. No new dependency, key, native configuration, GPS
  permission or database migration was needed.

| Check | Result |
| --- | --- |
| API build, test types, OpenAPI, isolated discovery | Passed. 90 documented OpenAPI paths; 10/10 discovery tests, including invalid coordinates, PK visibility, legacy eligibility, cursor scoping, and index plans with 800 additional PK fixture branches. |
| Local demo API, read-only | 31 unique branches from nine public companies across feed pages. One-item paging returned matching card and pin sets: Karachi 5, Demo Meridian Electrical 4 across four cities, and Karachi Saddar 1. |
| Mobile typecheck, ESLint, Jest | Passed. 88/88 tests across 19 suites, including marker pagination/retry, no GPS request, tile retry, and restoring selected branch and camera position on Back. |
| Android native build and USB | `:app:assembleCustomerDebug --no-daemon` passed. On the Android 14 V2409 Customer app with current Metro code, verified the preserved Explore layout, live tiles, Karachi (five results), a company name (four), a branch name (one), cluster expansion and pin → matching company profile. Back kept the Karachi map and selected branch. Also observed the usable list and a successful retry when the map fell back. |
| iOS | Production JavaScript bundle and asset copy passed on Linux. Native build, device rendering and gestures remain unrun; macOS/Xcode required. |

**Next outstanding numbered prompt:** P22, full-system quality and measured acceptance.

## 17 December 2026 — City-first Customer Explore service feed plan

- **Planning only.** The [city-first Explore plan](../design/explore-city-feed/plan.md)
  proposes manual city selection, optional coverage area, a local branch slider,
  and a paginated feed generated from eligible branch services. Nationwide branch
  search and the existing company/inquiry flows stay separate and compatible.
- Reviewed the existing Pakistan plan and design reference, RN Explore/search,
  discovery filters/pricing and portfolio contracts. The proposed scale targets
  and acceptance checks are not measured results.
- `git diff --check` and Markdown validation passed: 10 local links, seven
  plan sections, table rows and whitespace.
- No app, API, database, Pen.dev, image or dependency changes. No runtime/native
  checks run for this planning task.
- **Next focused prompt:** `Customer Explore City Feed ke 3 UI pictures banao`.
  Numbered phase statuses are unchanged.

### City-first Customer Explore — design mockups

- Generated three built-in ImageGen review images: [Karachi Explore](../design/explore-city-feed/01-karachi-explore.png),
  [city/area picker](../design/explore-city-feed/02-city-and-area-picker.png),
  and [service detail to inquiry](../design/explore-city-feed/03-service-to-inquiry.png).
  The last board shows both screens and keeps service, branch and price consistent.
- Visually reviewed labels, city selection, branch context, and primary actions.
  Removed a duplicate inquiry affordance from the final board. Images are
  illustrative and not native screenshots. No app/API or editable Pen.dev changes.
- **Next focused prompt:** `Customer Explore City Feed ke approved mockups Pen.dev mein banao`.
  Numbered phase statuses are unchanged.

### City-first Customer Explore — API and mobile implementation

**Status: `IMPLEMENTED_AWAITING_VERIFICATION` for native iOS.** Implemented directly
from the approved mockups. The editable Pen.dev canvas was left unchanged at
the user's request.

- Customer Explore stores the manually selected city and optional coverage area
  per account on the device. Both categories can be browsed together or filtered.
  The local branch slider has a same-filter **See all** list. Paginated posts are
  generated from real eligible branch services; the detail and inquiry keep the
  exact branch context and price. Nationwide search/map and Portfolio are unchanged.
- Added [four public Explore reads](15-public-discovery.md#city-first-explore),
  matching mobile DTOs, OpenAPI and Postman examples. Feed reads use a stable
  session cursor and current availability. City-first filtering and the ordered
  offer index avoid downloading or hydrating nationwide pages on the phone.
  No new package, native permission or stored-data migration.
- **Checks:** API build, TypeScript/test types and OpenAPI validation passed
  (94 paths). Discovery and inquiry API suites passed 20/20, including the
  dense-city cursor/scope case. The full API run passed 136 tests; the separate
  marketplace seed test timed out at 60 seconds in that run and passed when
  rerun alone. Mobile TypeScript, ESLint and 89 tests across 19 suites passed;
  the targeted discovery/inquiry rerun passed 20/20. The iOS production JS
  bundle and 18 asset copies passed on Linux; no native iOS build was run.
- **Android V2409 / Android 14:** ARM64 Customer debug build passed. With a
  separate test application ID and isolated replica-backed API, verified
  manual Karachi selection, slider, scoped **See all**, offer detail,
  sending an inquiry and seeing the saved message, Lahore switching, and
  opening and returning from nationwide search without changing the home city.
  Also selected Clifton coverage, verified the scoped list, force-stopped the
  test app, and confirmed that Karachi · Clifton restored. Removed the test app
  and its temporary USB mapping without changing the existing app installations.
  The isolated run showed the photo fallback; the feed's public image ticket
  and image rendering were exercised in the mobile test, not with live Cloudinary.
- **Scale:** Local replica-backed HTTP, Core i5-6200U, 40 samples per endpoint
  at 20 simultaneous reads across two waves. With 100 synthetic companies,
  2,404 offers total and 32 Karachi branches, p95 was **284 / 283 ms**
  (branch rail / service feed). With 1,000 synthetic companies, 24,004 offers
  total and 2,147 Karachi branches, p95 was **201 / 338 ms**; first requests
  after seeding were **24 / 33 ms**. Responses were about 3 KB / 8.3 KB
  without media bytes. The dense service stream used the ordered partial
  index and looked up 37 branch records and 13 services for the first page.
  These are local fixture results, not a production or throttled-phone SLA.
- **Remaining:** native iOS run, VoiceOver/Dynamic Type, and measured
  first-results timing on a throttled phone. The design canvas can be updated
  separately when requested. Existing numbered phase statuses are unchanged.

## 17 December 2026 — Five-company demo marketplace expansion

- Added five verified synthetic companies to the local `servoryx_demo` database:
  Beacon, Atlas and Indus offer both categories; Clearstream offers Plumbing
  and Voltline offers Electrical. The new batch includes five Owner profiles,
  eight businesses, 18 branches in 14 cities, 32 catalogue services and 54
  enabled offerings. Each branch has three services and one price override.
- Generated [five logos and 32 dedicated service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/EXPANSION.md)
  with built-in ImageGen. Visually reviewed all 37 compositions, validated each
  unique WebP and compared every public image response byte-for-byte.
- The [marketplace command](28-demo-and-user-guides.md#optional-expanded-marketplace)
  uses a separate transaction and replay marker for the new batch. Live
  fingerprints of the previous companies and related records remained
  unchanged; the second run made no seed writes. The resulting demo contains
  15 companies and 49 branches. No new reviews or Manager access were seeded.
- The local HTTP verification found all 18 new listings and their 54 priced
  offerings, all 37 image tickets/downloads and a successful new Owner
  login/logout. Full runtime startup initially encountered an existing
  discovery index with the same name but a different key pattern. The current
  pattern now has a versioned name; confirmed both indexes remain and normal
  startup, readiness, the Jhelum listing and its Atlas logo return successfully.
- API build, test typecheck, OpenAPI validation (94 paths), nine isolated
  marketplace/media tests and 11 discovery tests passed. No mobile code,
  dependencies or API contract changes; no new Android or native iOS run.

**Next outstanding numbered prompt:** P22, full-system quality and measured acceptance.

## 18 December 2026 — Ten-company regional demo batch

- Added ten verified synthetic companies to the local `servoryx_demo`: four
  dual-category providers, three Plumbing-only providers and three
  Electrical-only providers. Added 10 Owner profiles, 14 businesses, 34
  branches across 30 supported cities, 42 services and 102 enabled offerings.
  Each new branch offers three services with one branch-specific PKR override.
  The database now has 25 companies and 83 branches.
- Generated and reviewed [ten logos and 42 dedicated service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/REGIONAL.md)
  with the built-in ImageGen tool. All 52 WebP outputs are unique and match
  the live HTTP response bytes.
- Reused the [marketplace seed](../../servoryx-api/scripts/seed-demo-marketplace.ts)
  with a separate batch marker and one transaction. Compared record
  fingerprints across the prior companies and related collections, confirmed
  replay made no seed writes, and checked that all 34 new branches are
  discoverable. Normal API runtime, readiness, all 102 priced offerings,
  all 52 media tickets/downloads, and Owner sign-in/sign-out passed.
- API build, test typecheck, OpenAPI validation (96 paths) and all eight
  media tests passed. The expanded isolated seed case exceeded its previous
  60-second budget when run alongside media tests and live import; it passed
  in 27 seconds on an isolated rerun with a 120-second allowance. This update
  changed no mobile code, dependencies or API contract. Native Android and
  iOS were not rerun.

**Next outstanding numbered prompt:** P22, full-system quality and measured acceptance.

## 18 December 2026 — Ten additional demo marketplace companies

- Added ten verified synthetic companies to `servoryx_demo`: two offer both
  business types, four offer Plumbing, and four offer Electrical. The batch
  adds ten Owner profiles, 12 businesses, 32 branches in 29 supported cities,
  36 services, and 96 enabled branch offerings. Each branch has three services
  with one branch-specific PKR rate. Live totals are 35 companies and 115
  branches.
- Generated [ten original logos and 36 service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/FRONTIER.md)
  with built-in ImageGen. Visually reviewed the results and verified the
  dimensions and unique WebP bytes of all 46 assets.
- Added the batch to the existing [demo marketplace seed](../../servoryx-api/scripts/seed-demo-marketplace.ts)
  under its own transactional replay marker. Verified prior records were
  preserved and a repeat run made no writes.
- Verified normal API startup and readiness, all 32 new public branches and
  their 96 offerings, all 46 public media tickets/downloads against the
  bundled files, and new Owner sign-in/sign-out. API build, test typecheck,
  OpenAPI validation (96 paths), and all nine isolated seed/media tests
  passed. No API contract, mobile code or dependencies changed. Native
  Android and iOS were not rerun.

**Next outstanding numbered prompt:** P22, full-system quality and measured acceptance.

## 18 December 2026 — Ten-company community demo batch

- Added ten verified demo companies on `servoryx_demo`: two dual-category,
  four Plumbing-only, and four Electrical-only. The batch adds ten Owner
  profiles, 12 businesses, 32 branches in 30 supported cities, 36 catalogue
  services, and 96 enabled offerings. Each branch has three offerings with
  one branch-specific PKR rate. The live database now contains 45 companies
  and 147 branches.
- Generated and reviewed [ten logos and 36 dedicated service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/COMMUNITY.md)
  with built-in ImageGen. The 46 WebPs are unique and all media ticket and
  download responses were checked against the bundled files.
- Reused the existing marketplace command with a separate transactional
  batch marker. Verified prior scoped records remained unchanged, replay
  wrote nothing, and normal API startup, readiness, all 32 listings and
  96 priced offerings, and Owner sign-in/sign-out passed.
- API build, test typecheck, OpenAPI validation (96 paths), and all nine
  isolated seed/media tests passed. No API contract, mobile code or
  dependency changes. Native Android and iOS were not rerun.

**Next outstanding numbered prompt:** P22, full-system quality and measured acceptance.

## 19 December 2026 — Customer Explore feed and pinned header

- Reviewed the two revised designs and added editable `Explore · Local branches`
  and `Explore · Service cards` frames under Customer discovery and profiles
  in `documentation/design/servoryx-mobile-ui.pen`. Implemented them in
  `ExploreHeader.tsx`, `SearchScreens.tsx` and `CityExploreCards.tsx` with
  bundled shortcut photos, a skyline, theme tokens and the Customer tab style.
- The full search field and city row scroll away. The pinned bar keeps the
  title, city picker, search and bell available. Narrow screens can show the
  location pin alone. Scrolling back or tapping the active tab restores the
  full header. The compact controls respect reduced motion and leave the
  accessibility focus order at the top.
- Branches use the selected city and coverage area when present. Service
  recommendations keep the existing location priority and national shuffle.
  Cards use the actual branch's price, public photo and eligible review summary.
  Unrated branches have no numerical score. Ratings do not change the ordering.
- Connected `BranchSearchScreen.tsx`, typed navigation, query hooks and
  `discoveryApi.ts` to service search alongside the existing branch map.
  The discovery API applies literal `q` and trade-specific service name
  matches for `issue` before paging, scopes cursors to those filters and
  returns `branchRating` from visible individual reviews. Updated OpenAPI,
  Postman and the [API](15-public-discovery.md) and [mobile](16-customer-discovery-mobile.md)
  guides. No dependencies or database migrations were added.
- On V2409 with Android 14, a separate Customer debug install and isolated
  demo API verified the city picker, shortcut results, header collapse and
  restore, notifications, search for a leak, Clifton service details, the
  Start inquiry button and return to the same feed position. No inquiry was
  sent. A separate visual check used public Explore reads and media from
  the local demo catalogue. The [branch cards](../design/explore-feed-kits/problem-and-budget-v2/android-branches.png)
  and [scrolled services](../design/explore-feed-kits/problem-and-budget-v2/android-services.png)
  show the app view captured on the phone, excluding system overlays.
  Removed the test packages, temporary port mapping and isolated services.
- API checks passed with `npm run build`, `npm run test:types`,
  `npm run openapi:validate` (96 paths), Postman JSON parsing and
  `node_modules/.bin/tsx --test --test-concurrency=1 tests/discovery.test.ts tests/reviews.test.ts`
  (17 tests on isolated MongoDB).
- Mobile `npm run typecheck`, ESLint on all changed mobile TypeScript files,
  `npm test -- --runInBand --silent` (91 tests in 19 suites) and
  `git diff --check` passed. Coverage includes pinned actions, empty first
  sign-in, shortcuts, branch scope, filtering and offer navigation.
- Android `./gradlew :app:assembleCustomerDebug -PreactNativeArchitectures=arm64-v8a --no-daemon --max-workers=3 --console=plain`
  passed. `react-native bundle --platform ios --dev false --entry-file index.js`
  produced a bundle and 23 assets, including all five new Explore assets.
  Native iOS build and device verification still require macOS and Xcode.

**Next outstanding numbered prompt** remains P22, full-system quality and measured acceptance.

## 19 December 2026 — Direct demo feedback data for 45 companies

- Added the idempotent `seed:demo:feedback` command and wrote its records directly to the local `servoryx_demo` replica set. Existing companies, reviews and the preserved `items` collection were not altered. The command uses model validation and per-company transactions, with seed markers for safe reruns.
- Created 24 synthetic Customer accounts, 294 inquiry/first-message pairs and 294 visible reviews, with matching pending events and activity records. The local database now has 303 reviews across 45 companies: nine unrated, 15 with 1–3, 14 with 4–15 and seven with 16–32 reviews. The pending company remains unrated. The observed company rating range is 1.0–5.0; the highest review count is 30.
- Verified all 294 new reviews have a matching inquiry, first message and Customer account with matching company/business/branch/service scope; zero broken references, duplicate inquiry reviews or out-of-range stars. The public review service returned Harbor at 2.2/20 and unrated verified Nova at null/0. A rerun added zero reviews. `npm run typecheck` and `git diff --check` passed. Native builds were not part of this data-only change.
- Updated the demo guide to distinguish the base seed rating example from the expanded feedback fixture. The next outstanding numbered prompt remains **P22**; its native and participant acceptance checks and P23 release verification remain open.

## 19 December 2026 — Service details company card

- Added the editable `Service detail · long company` variant to the Customer discovery Pen.dev page. The provider card shows one-line truncation, a verified badge and a profile chevron.
- The Service details provider card now truncates long company and branch labels, exposes the full company/branch name to assistive technology and opens the company profile with the current branch selected. Back returns to the same service.
- Mobile `npm run typecheck`, targeted ESLint and `npm test -- --runInBand --silent __tests__/discovery.test.tsx` passed (19 tests, including 320dp/large-text navigation). On V2409 Android 14 with live Metro and the demo API, the Demo Copperleaf card showed the ellipsis, opened its company profile with Sahiwal Farid Town selected, and Back returned to Service details. `git diff --check` passed. The optional Prettier check reported formatting differences in the already modified screen and test files; no whole-file reformat was applied. No new native build or iOS device check was run.
- No client/server contract or dependency changed. The next outstanding numbered prompt remains **P22**.

## 19 December 2026 — More services from the selected branch

- Added the image-reference **More from [branch]** horizontal card rail below the Service details report action. It loads the existing public branch-services endpoint, excludes the current service and keeps cards scoped to that company, business and branch. Cards show the public service photo, name and effective price and open the selected service details. Empty or unavailable listings hide the rail; loading, offline and retry states are handled.
- **View all** opens `InquiryServices` with `browse: true` and the selected company, business and branch, matching the company profile's **View services** action. No API contract, dependency or Pen.dev file changed.
- Mobile `npm run typecheck`, targeted ESLint and `npm test -- --runInBand --silent __tests__/discovery.test.tsx` passed (20 tests). On V2409 Android 14 with live Metro and the demo API, verified the rail's layout and photos, **View all** opening **Choose a service** for Lahore Iqbal Town, and a rail card opening its service details. No new native build or iOS device check was run. The next outstanding numbered prompt remains **P22**.

## 19 December 2026 — Messages concept images

- Created [four paired mockups and their ImageGen prompts](../design/messages-branch-chat/image-prompts.md) for the proposed Customer, Owner and Manager flows. They illustrate separate chats per branch, service cards and estimates, Manager visibility and switching service discussions.
- Reviewed all eight screen concepts. Corrected the pipe repair price and the optional photo hint. Verified all four 1254 × 1254 PNGs with byte comparisons, CRC and decompression checks, and checked the image links. No app, API, database or Pen.dev changes were made. Android and iOS tests were outside this design preview. The next outstanding numbered prompt remains **P22**.

## 19 December 2026 — Messages and branch conversations

- Implemented the [approved messaging flow](../design/messages-branch-chat/image-prompts.md) directly in the React Native Customer and Company apps and the TypeScript API. No Pen.dev files, dependencies or lockfiles changed. The five new REST paths, socket events and six Postman requests are covered in the [chat contract](19-inquiries-and-messages.md) and [reconnect guide](20-realtime-inquiries.md). Updated the database and design plans, demo guide and local role checks.
- The Messages tab and icon replace Inquiries. Each customer has one chat per branch. Service details and the company profile open **Message company**. An existing service discussion resumes, a new discussion starts with required text and an attached service card, and switching preserves each inquiry’s own replies, estimates and review. The company inbox uses customer initials to protect account photos. Team names and roles appear only to company viewers.
- In the API, `modules/inquiries/conversations.ts` groups authorized records and returns searchable, paged chats, a timeline, discussion history and branch filters. Owners cover branches with or without Managers. Managers need current grants for each action. The new `inquiryReads` collection tracks a forward-only position per account and inquiry. Existing history is preserved and incoming messages count as unread until seen. Company replies clear the shared Unanswered state. Socket hints carry no message content. Corrected demo feedback script collection typing and missing lookup checks that blocked test typechecking.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths), Postman JSON parsing and `node_modules/.bin/tsx --test --test-concurrency=2 tests/*.test.ts` passed (139 tests, 14 suites). Rechecked the inquiry and realtime suites after formatting (18 passed). Coverage includes multiple services, isolation, concurrent read updates, search, revocation and authorized delivery.
- Mobile `npm run typecheck`, ESLint on changed TypeScript files and `npm test -- --runInBand --silent` passed (97 tests, 19 suites). Production JavaScript bundles for Android and iOS passed with `react-native bundle --dev false` for each platform. Both Android arm64 debug variants built with `./gradlew :app:assembleCustomerDebug :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a --no-daemon --max-workers=2 --console=plain`.
- On V2409 Android 14, used separate QA app IDs, a temporary API and an isolated replica set with demo data. Checked separate branch chats, new and resumed discussions, opening the service card, a saved Customer message, an Owner reply, personal unread counts and the Manager switch between Saddar and Clifton/Gulberg access. Fixed and rechecked narrow cards on short messages and unread updates after dismissing the discussion picker. Added a regression check for an incoming message at the same visible list index. Removed both test apps and temporary port mappings after the check. The existing debug apps and development ports remain.
- Native iOS builds, signing and device testing require macOS and Xcode. Live provider photo uploads and push delivery were not exercised on the phone in this pass. The next outstanding numbered prompt remains **P22**, followed by P23 release verification.

## 19 December 2026 — Long names in Messages

- Updated the shared `ChatName` in `servoryx-mobile/src/features/inquiries/ChatViews.tsx` to truncate long names with a trailing ellipsis on one line in inbox rows and chat headers. No tests or device checks were run for this change at the user's request. The next outstanding numbered prompt remains **P22**.

## 19 December 2026 — Explore header spacing

- In `SearchScreens.tsx`, extended the header color behind the upper list area, disabled automatic content insets and suppressed Android overscroll stretch. Pull-to-refresh stays wired to the feed. In `ExploreHeader.tsx`, enlarged the skyline beside the location and aligned it closer to the right edge using the existing demo as reference. No tests or native device checks were run for this visual adjustment. The next outstanding numbered prompt remains **P22**.

## 19 December 2026 — 15-company neighborhood demo batch

- Wrote 15 verified demo companies directly to the local `servoryx_demo` replica set through `npm run seed:demo:marketplace`. Six companies offer Plumbing, six offer Electrical and three offer both. The batch adds 15 Owner profiles, 18 businesses, 48 branches across 43 supported cities, 54 catalogue services and 144 enabled offerings. Each branch has three services with one branch-specific PKR rate. The local database now has 60 companies, 195 branches and 303 reviews.
- Generated and visually reviewed [15 logos and 54 service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/NEIGHBORHOOD.md) with built-in ImageGen. Validated all 69 unique WebPs and checked their downloads byte-for-byte through the public media API.
- Verified the new Owner, company, business, branch, service, price and approved verification references. Compared prior record fingerprints across 27 collections and checked all 48 new branches, 144 offerings and 69 media tickets over HTTP. A marketplace replay made zero record changes. The standalone database still has three `items` records. The [feedback fixture](28-demo-and-user-guides.md#optional-expanded-marketplace) still selects the original 45 companies. The 15 new profiles start unrated.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths), and `tsx --test tests/seed-demo-marketplace.test.ts tests/media.test.ts` (nine isolated tests) passed. Native Android and iOS were outside the data update. The next outstanding numbered prompt remains **P22**.
- On follow-up, both demo listeners were stopped. Restarted the existing replica set and started the local demo API on port 3000 as the transient user service `servoryx-local-demo-api.service`. The DB still contained all 15 companies and the readiness and public branch endpoints confirmed all 48 new branches. A sample logo download matched the bundled asset. No second import was required.

## 19 December 2026 — 15 more demo marketplace companies

- Added 15 verified companies directly to `servoryx_demo` under a new transactional marker using `npm run seed:demo:marketplace`. Six offer Plumbing, six offer Electrical and three offer both. The batch includes 15 Owner accounts, 18 businesses, 48 branches in 37 supported cities, 54 catalogue services and 144 enabled offerings. Each branch has one PKR rate override. The database now has 75 companies, 243 branches, 311 services, 737 offerings and 303 reviews.
- Generated and visually reviewed [15 logos and 54 service photos](../../servoryx-api/demo-media/marketplace/artwork-v2/TRADE-AREAS.md) with built-in ImageGen. Confirmed 69 distinct WebPs and compared every public image ticket and download against the local assets.
- Verified the new approved companies, Owner and tenant references, price sources and visibility of all 48 branches on the live port 3000 API. Compared record fingerprints across 27 collections and repeated the import with zero record changes. The feedback seed now explicitly selects the original 45 demo Owner profiles. The new companies begin unrated.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths), and the marketplace seed and media test files (nine isolated tests) passed. Native Android and iOS were outside the data update. The next outstanding numbered prompt remains **P22**.


## 21 December 2026 — Business profile design and branch services navigation

- **IMPLEMENTED_AWAITING_VERIFICATION.** Applied the approved image directly in `BusinessProfileScreen.tsx`: company cover with a trade-icon fallback, business identity, published rating, description, Products/Portfolio/Reviews shortcuts and reusable branch cards. The existing screen export now points to this dedicated component. The user's current instruction explicitly skipped Pen.dev; no `.pen` file changed.
- Added a compact mode to the existing `CompanyBranchMap`: a short full-content-width map above **Available branches**, saved business branch coordinates, provider attribution, grouped markers, offline fallback and retry. Pan/zoom controls are disabled in the small preview. Paginated branches remain usable without map tiles; a note identifies when the map contains only the loaded page(s).
- Branch cards, their **View services** label and individual map pins now open the existing `InquiryServices` route with `browse: true` and the actual branch/company/business IDs, matching the company profile action requested in annotation 1. Products, Portfolio and Reviews retain their business-scoped destinations. Native stack Back preserves the source business/company screens.
- Reused existing public business, company, company-branch and business-branch queries for photos, ratings and available counts; no invented data, API/DB changes, OpenAPI changes, new dependencies or native configuration changes. Updated the customer discovery guide.
- Verification: source and installed MapLibre prop declarations reviewed; formatting applied to the two new/updated design components; `git diff --check` passed. At the user's request, no tests, typecheck, lint, build or Android/iOS device checks were run. This update is implemented in source, not native-verified; iOS runtime/build verification still requires macOS/Xcode. Next outstanding numbered prompt remains **P22**, followed by P23 release verification.


## 21 December 2026 — Company tabs and business profile media

- Removed the Company Profile **Reviews** and **Portfolio** tabs, their company-only preview components, preview queries and refresh handling. **Branches** and **About** remain. Business Profile's **Reviews** and **Portfolio** buttons retain the existing shared screens with `BUSINESS` scope; no published records or shared feature routes were deleted.
- Replaced the Business Profile's fixed trade-icon identity tile with the actual public company logo. The header uses the full company's cover and logo, with the business response's logo available during loading; an absent cover falls back to the real company logo. The banner has explicit full content width and image retry, and failed company-media lookup has a retry action. An icon remains only when no logo exists.
- Updated the customer discovery guide and the existing company-tab test expectations to remove obsolete company preview assertions. Source review and `git diff --check` passed. No tests, typecheck or lint were run, following the user's continuing request. No Pen.dev files, dependencies, APIs, database content or native configuration changed. Android/iOS builds and runtime checks remain unrun; next outstanding numbered prompt remains **P22**.

## 21 December 2026 — Portfolio retired

- Removed Portfolio from the Customer and Company apps, including business and branch shortcuts, publishing, Manager grants, Admin moderation and analytics. Business profiles retain Products and Reviews. The [product contract](23-products.md), Postman collection, OpenAPI paths, media validation, models, seed and fixtures now support business products only. FR-10 is outside the revised release scope.
- Ran `node_modules/.bin/tsx scripts/remove-portfolio.ts` for inventory and then with `--apply` against the local development replica. Removed four posts, six demo media records, three view events and five local demo WebPs. There were no provider copies, reports, grants or invitations to remove. Dropped the dedicated collection in `servoryx_demo` and `servoryx_dev`. A readback confirmed no retired collection, associated media or view events in either database. Retained counts were unchanged, including one product and 303 reviews in the demo database. The standalone legacy database was outside the cleanup.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths), Postman JSON parsing, mobile `npm run typecheck` and `git diff --check` passed. The running local demo API returned 404 for the old public business Portfolio URL and 200 for the matching Products URL. Automated suites and native Android/iOS builds were not run. The next outstanding numbered prompt remains **P22**.

## 21 December 2026 — Company profile branch map

- Created the [Branches preview and prompt](../design/company-profile-tabs/branches-inline-map.md). Updated `CompanyProfileScreen.tsx` and `CompanyBranchMap.tsx` to show the map directly above **Company branches**. The list and map now share a single view, category filter and selected branch. Selecting a row brings the map and selected card back into view. The service chooser can still open a focused map and return to the same branch.
- The map scales to the list width, groups nearby pins, preserves provider credits and offers retry without blocking the branch list. Updated discovery expectations and the mobile design and discovery guides. No API, native configuration or Pen.dev changes were needed for this layout.
- Mobile `npm run typecheck`, ESLint on the 23 changed mobile source and fixture files and `git diff --check` passed. Automated suites and Android/iOS device or build verification were not run. Native iOS verification requires macOS and Xcode. The next outstanding numbered prompt remains **P22**.
- Follow-up in `CompanyProfileScreen.tsx` moved the map below the category filters, immediately above the selected branch card. The original preview shows the earlier placement. No checks or tests were run for this move at the user’s request. Next prompt remains **P22**.
- Added tappable branch names beside Company Profile pins. A pin, name, list row, nearby choice or selected branch detail now centers the map at zoom 18, including repeated taps after panning. **All locations** returns to the filtered overview. Updated the service chooser zoom expectation and discovery guide. No tests, builds or device checks were run for this follow-up. Next prompt remains **P22**.
- Reduced automatic branch focus in `CompanyBranchMap.tsx` from zoom 18 to 14 to show the surrounding neighborhood. Manual zoom still reaches 18. Updated the chooser expectation and guide. No tests run at the user's request. Next prompt remains **P22**.
- Moved **All locations** into the map as a floating control. Redesigned the selected branch in `CompanyProfileScreen.tsx` with a trade icon, recenter action, two-line name and separate full-width **View services** button. Long map labels shorten while accessible names remain complete. Formatted both components with Prettier. Tests and device checks were not run. Next prompt remains **P22**.

## 21 December 2026 — Branch catalogue, details sheet and service viewer

- **IMPLEMENTED_AWAITING_VERIFICATION.** Implemented the three supplied references directly in the shared React Native app. `InquiryChooser` now separates the message picker from `BranchCatalogueScreen`. Company and business entry points share the branch summary, search, photo cards, effective prices and map navigation.
- `BranchDetailsSheet` uses the existing modal provider. It offers a map link, local opening status, expandable week, service areas, phone when published, reviews and reporting. `branchHours.ts` accounts for overnight intervals. The sheet leaves the list and search in place.
- `BranchServiceViewer` and `BranchServiceSlide` page through the selected branch results by swipe, arrows or indicator. The viewer starts on the chosen offering, hides bottom tabs, loads further pages near the end and checks the active branch service before opening a discussion. Explore retains its original details and recommendations. Updated the mobile design and discovery guides. No Pen.dev files, API contracts, dependencies, native configuration or database changes were required.
- Mobile `npm run typecheck`, targeted `node_modules/.bin/eslint` on the changed TypeScript files and `npm test -- --runInBand --silent __tests__/discovery.test.tsx` passed (21 tests). Updated two map assertions to target the nearby branch button and the standalone map fallback. Coverage includes an overnight week boundary, selected slide and inquiry price, rejection of a mismatched offering and search retention on return from the map. `git diff --check` passed. Native appearance, swipe feel and the phone dialer remain unverified on Android and iOS. No native builds were run. iOS verification requires macOS/Xcode. Next outstanding prompt remains **P22**.

### Branch details sheet on Android

- Reproduced the invisible sheet on the connected Android device. Branch details and the service viewer options now use a React Native modal with a bottom-aligned panel. The viewer switches to branch details inside the same modal.
- Verified on Android with the live Metro bundle that the catalogue button opens the sheet, **Full week** expands, dragging down on the handle returns to the catalogue, and Android Back dismisses the viewer sheet. Also verified the service menu opens the branch details. Two targeted discovery tests, mobile typecheck, targeted ESLint and `git diff --check` passed. iOS runtime verification remains open. Next outstanding prompt remains **P22**.

### Branch service transitions

- Updated `BranchServiceViewer` and `BranchServiceSlide` so the heading, paging controls and message action stay in place. The photo, text and page indicator follow the horizontal scroll. The company card stays in place on regular layouts and scrolls with content on short displays. Arrow taps respect reduced motion. The active offering changes when the slide settles, and repeated taps during movement cannot start a chat on the previous offering.
- Updated public photo selection in `parts.tsx` to check expiry when accepting a download ticket. A previously loaded public image stays visible across viewer re-renders. Added coverage for rapid taps, inquiry selection, reduced motion and expired download links.
- Verified arrow navigation and a horizontal swipe on the connected Android device with Metro. Reviewed the transition frames and adjusted the rounded panel edge afterward. Mobile `npm run typecheck`, ESLint on the changed viewer, slide, public photo and test files, `npm test -- --runInBand --silent __tests__/discovery.test.tsx` (22 passed) and `git diff --check` passed. Native iOS review remains open. Next outstanding prompt remains **P22**.

### Shared service details from Explore and search

- Routed direct customer service links from Explore, search, branch profiles and chat to `BranchServiceViewer`. `useViewerServices` checks the selected offering independently of the first catalogue page. The catalogue viewer keeps its search order and omits suggestions.
- Updated `BranchServiceSlide` and `MoreFromBranch` so the rounded panel scrolls over the photo and shows up to four other offers from the same branch. The title fades before reaching the fixed controls. Updated the mobile design and discovery notes.
- Verified the Explore entry, upward scroll, header legibility, related offer, **View all**, Back with scroll position retained and next arrow on the connected Android device using Metro. Mobile `npm run typecheck`, targeted ESLint on changed TypeScript and test files, `npm test -- --runInBand --silent __tests__/discovery.test.tsx` (23 passed) and `git diff --check` passed. Tests include search entry, an offer outside the initial page and exclusion of other branches. No new native build was required. iOS device review remains open and requires macOS/Xcode. Next outstanding prompt remains **P22**.

### Direct branch viewer and searchable service sheet

- Company and business profile actions now open `BranchServiceViewer` at the first available offering. Removed the separate `BranchCatalogueScreen` and the inquiry chooser's browse flag. The dedicated inquiry flow remains available for starting discussions.
- Added `BranchServiceList` in the shared native bottom sheet. **All services** opens from the related offers or three-dot menu. Search supports pagination, shows the active offering and switches the current viewer on selection. The options menu retains branch details and reporting. An empty branch still provides access to its details and map.
- Verified company profile entry, scrolling to related cards, searching and selecting the third offer, the branch details menu and Back to the company on a connected Android device with Metro. The tests cover business card entry, no services, map return, off-page search selection and inquiry identity. Mobile `npm run typecheck`, targeted ESLint on the modified mobile files, `npm test -- --runInBand --silent __tests__/discovery.test.tsx __tests__/inquiries.test.tsx` (32 passed) and `git diff --check` passed. No new native build was run. iOS runtime verification requires macOS/Xcode. Next outstanding prompt remains **P22**.

### Demo Meridian Electrical products

- Added `npm run seed:demo:meridian-products` for the local `servoryx_demo` database. It added six Electrical and six Plumbing listings with illustrative PKR prices and 12 original 1254 × 1254 WebP photos. A second run added zero. Readback confirmed 12 active Meridian products, 12 attached product images and 13 products across all companies.
- The local media reader serves bundled product photos with publication and attachment checks. Updated the OpenAPI and Postman descriptions and the demo guide. On Android, verified both Products lists, found the breaker image cropped on the detail page and verified the full photo after changing the product detail image to a square frame with contain sizing.
- Compared all 12 public API downloads with their distinct source files. API `npm run test:types`, `npm run openapi:validate` (101 paths), Postman JSON parse and `node_modules/.bin/tsx --test tests/seed-demo-meridian-products.test.ts tests/media.test.ts tests/showcase.test.ts` (13 passed) succeeded. Mobile `npm run typecheck`, ESLint for `ShowcaseScreens.tsx`, `npm test -- --runInBand --silent __tests__/showcase.test.tsx __tests__/media.test.tsx` (9 passed) and `git diff --check` passed. Android used the existing debug app and Metro. iOS runtime review requires macOS/Xcode. Next outstanding prompt remains **P22**.

### 21 December 2026 — Explore service card design review

- Created [two taller card previews and their prompts](../design/explore-service-cards/image-prompts.md). Option A pairs **View service** with a separate chat icon. Option B puts the company above the photo and labels the chat button.
- Reviewed both images against the Android feed reference and checked the service, company and messaging routes in source. Both PNG copies matched the originals with `cmp`. These are visual proposals only. No app code changed or device tests ran. Next outstanding prompt remains **P22**.

### 21 December 2026 — Explore service card implementation

- Implemented [option B](../design/explore-service-cards/02-chat.png) directly in React Native at the user's request. `CityExploreCards.tsx` now shows the company and branch above the photo, a gradient behind the service title and separate price, **View service** and **Chat** controls. The feed and service search use the same card. The viewer keeps its existing selection and navigation. No dependencies or API changes were needed.
- The card passes IDs to `NewInquiryScreen`. It checks the current public branch and offer before looking up the conversation, uses the latest price for a draft and blocks mismatched listings. Updated the [discovery guide](16-customer-discovery-mobile.md).
- On V2409 Android with the existing Customer debug build and Metro, corrected wrapping and clipping in the footer. Checked the [final screenshot](../design/explore-service-cards/android-service-card.png) and Android accessibility bounds for a single aligned row with separate controls. **View service** opened the viewer with paging and **Message company**. Back restored the same card at the same position.
- Mobile `npm run typecheck`, ESLint on changed TypeScript and test files, `npm test -- --runInBand --silent __tests__/discovery.test.tsx __tests__/inquiries.test.tsx` (38 passed) and `git diff --check` passed. Tests covered Chat routing, refreshed prices, unavailable and replaced offers, mismatched company, offline and retry behavior. Chat was checked in tests only. iOS runtime verification requires macOS/Xcode. Next outstanding prompt remains **P22**.

### 22 December 2026 — Service loading and company chat previews

- Added `ServiceViewerSkeleton` for the initial online load. It shares photo height, header and bottom spacing with the loaded service viewer, leaves Back available and respects reduced motion. During testing, an inactive options button could be found before the service was ready. Replaced it with a noninteractive placeholder.
- Mobile `npm test -- --runInBand --testTimeout=15000 --silent __tests__/discovery.test.tsx __tests__/inquiries.test.tsx __tests__/Accessibility.test.tsx` passed all 46 tests, including loading, cancellation, retry and unavailable states. `npm run typecheck`, ESLint for the viewer, slide, skeleton, tokens and discovery tests, and `git diff --check` passed. Compared against the loaded Android viewer. The transient skeleton itself still needs visual confirmation on Android and iOS.
- Saved [two customer chat mockups and prompts](../design/company-chat-preview/image-prompts.md). Verified both PNG copies with `cmp`. Inline images, voice recording and the redesigned composer are proposals only. No chat implementation or API change was made for this design request. Next outstanding prompt remains **P22**.

### 22 December 2026 — Messages conversation and voice notes

- Implemented the [conversation previews](../design/company-chat-preview/image-prompts.md) directly in React Native. The header uses a compact back chevron. The chat identity opens details. The Service chip keeps the current discussion accessible and company staff with reply permission have an Estimate action. The composer shows progress inside Send, preserves text across attachment sends and opens the native photo picker directly. Bubbles show authorized inline images, a full-screen photo action and playable voice notes. The first inquiry still requires text.
- Added native recording and playback in `VoiceNoteModule.kt` and `ServoryxVoice.m`. The microphone request runs on tap. The two-minute cap stops capture and leaves send or discard to the user. Temporary files are local to the app. No additional library was installed.
- Added scoped `CHAT_VOICE` uploads and `VOICE` replies to media, inquiry, persistence and report evidence handling. The server validates WAV data, strips metadata and derives duration and waveform. Updated the mobile consumers, OpenAPI, Postman, [media setup](11-media.md), [message contracts](19-inquiries-and-messages.md), database and design plans.
- API checks passed with `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths) and `node_modules/.bin/tsx --test --test-concurrency=2 tests/{database,inquiries,media,moderation,notifications,openapi,realtime}.test.ts` (53 passed). The additional WAV signer check passed in a repeat run of `node_modules/.bin/tsx --test tests/media.test.ts` (8 passed). The tests used isolated MongoDB fixtures, injected storage and the offline signer. The local API exposed the updated voice contract.
- Mobile `npm run typecheck`, `node_modules/.bin/eslint --max-warnings=0` on the chat, media, admin, icons, tokens and inquiry test changes, and `npm test -- --runInBand --testTimeout=15000 --silent __tests__/{inquiries,inquiry-live,moderation,media,discovery,Accessibility,notifications}.test.tsx` passed (62 tests). Tests cover picker cancellation and immediate send, upload failure with a retained draft, pending controls, permission denial, discard, retry with one uploaded asset and ticketed playback with a simulated native module.
- Android `./gradlew :app:compileCustomerDebugKotlin :app:compileCompanyDebugKotlin --offline --max-workers=2` and `./gradlew :app:assembleCustomerDebug :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a --offline --max-workers=2` passed. Checked the running chat controls through the Android accessibility hierarchy on V2409. Updated both debug apps using `adb install -r`, launched Customer and confirmed its tabs. Microphone permission remained ungranted for both apps.
- Metro served both Android and iOS debug JavaScript bundles with HTTP 200. Parsed the iOS Info.plist and checked that the native source is referenced by the Xcode build phase. `git diff --check` passed. iOS build, signing and device checks require macOS and Xcode. A physical microphone recording, live Cloudinary transfer and playback between two accounts remain unverified. No private chat was sent during the device checks. Next outstanding prompt remains **P22**.
- Follow-up composer adjustment: added 12 dp below the safe-area inset. The microphone occupies the action slot while the composer is idle. Send takes the same slot when the keyboard opens, or when text is present. Voice recording keeps its explicit send action. Mobile inquiry tests (11 passed), mobile typecheck and `git diff --check` passed after this adjustment.
- In `NewInquiryScreen.tsx`, closing the service preview in a first-time company chat keeps the composer open with the same selected service and any typed text. Tests, builds and device checks were skipped at the user's request. Next outstanding prompt remains **P22**.

### 25 December 2026 — Chat receipts and send progress

- Added one tick for server-confirmed sends, two ticks when the other side’s foreground app acknowledges the chat through that message, and blue double ticks when the other side views it. Delivery and read positions are durable, separate and scoped to the exact inquiry. Delivery preserves personal unread counts. Receipt events refresh the authorized branch timeline and reconnect restores saved states.
- Background refreshes no longer activate the inverted list’s pull-to-refresh spinner. The first-message and existing chat composers keep progress on Send during upload and confirmation. Failed sends preserve drafts and stable retry keys. Updated the OpenAPI, Postman and chat guides. Changes were made directly in code as requested. No dependencies or native configuration were added.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths), and `node_modules/.bin/tsx --test --test-concurrency=2 tests/{inquiries,realtime,openapi}.test.ts` (20 passed) verified scoped receipt transitions, retries, unread counts, realtime delivery and contract validation. The running local API exposed the updated receipt contract.
- Mobile `npm run typecheck`, targeted ESLint with `--max-warnings=0`, and `npm test -- --runInBand --testTimeout=15000 --silent __tests__/{inquiries,inquiry-live,Accessibility}.test.tsx` passed (19 tests). Android and iOS Metro debug bundles returned HTTP 200 on the final check. Postman JSON parsing and `git diff --check` passed.
- Native device interaction remains unverified on Android and iOS. iOS build and device verification require macOS and Xcode. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Reopen chats from cached history

- Cached branch history, chat details and the live inquiry cursor in session memory for 15 minutes after leaving the conversation. The previously loaded timeline renders on return. The existing inquiry cursor recovers newer messages, while recent branch pages reconcile other discussions and receipt updates without reloading the older pages. The initial loader is reserved for a chat whose history is absent. Logout and permission changes still clear scoped chat data.
- Updated the chat guides. Automated checks and live Android/iOS verification were skipped at the user's request. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Restore recent chats after app restart

- Added a bounded, encrypted snapshot for the default inbox and recently loaded conversation pages using the existing iOS Keychain and Android Keystore-backed storage. Restores the snapshot once the account session is verified. The saved timeline cursor and existing background synchronization recover new messages. Cache entries expire after seven days and are cleared for logout or scoped access changes.
- Inbox foreground refresh, realtime invalidations and revalidation now run silently. Only a manual pull activates the top refresh indicator. Updated the chat and session guides using the existing mobile dependencies.
- Automated checks and Android/iOS device checks were skipped at the user's request. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Pending clock and recipient delivery

- Replaced Send-button progress with a local outgoing clock bubble. Saved messages show a single tick, delivered messages show neutral double ticks and seen messages show blue double ticks. Failed requests retain their existing draft and retry key.
- Authorized inbox sockets receive incoming messages for delivery acknowledgement even when another screen is open. The app also acknowledges recent incoming entries returned by the inbox after reconnect. Unread counts and seen receipts still depend on viewing the conversation.
- Checked a live Android preview with a synthetic conversation. Visually confirmed the pending clock with the Send icon visible, single tick, neutral double ticks and blue double ticks. Fixed an inverted empty message shown under the pending bubble and checked the updated preview. Restored the normal app entry point after the preview. Automated suites, iOS device and real two-account delivery were outside this preview. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Chat refresh and tick latency

- Implemented the requested performance fixes for existing P15–P16 chat. The previous app could refresh the inbox, filters, badge and timeline repeatedly for the same send, socket hint and read. The local API advertises 120 requests per minute. No trace of the user's original error was available to confirm its HTTP status.
- Updated the inquiry service, gateway, OpenAPI, Postman and guides 19–20. Authorized `receipt:changed` events carry the committed message position and status. The mobile live hook advances ticks per inquiry without a timeline GET or the previous 150 ms delay. The app retains REST recovery for reconnects and older servers. Delivery uses a shared request across the inbox and chat. The chat schedules delivery immediately and checks visible messages for seen after 60 ms instead of 350 ms.
- Updated mobile inbox, conversation, badge, query and HTTP handling. Hidden inbox queries pause, related refresh hints share an 800 ms window, and chat queries retry transient failures once with numeric Retry-After support. The initial history request no longer immediately triggers a second fetch before joining. Permission loss clears scoped data. No new dependencies or native configuration changes.
- API checks passed with `npm run typecheck`, `npm run build`, `npm run test:types`, `npm run openapi:validate` (101 paths) and `node_modules/.bin/tsx --test --test-concurrency=2 tests/{inquiries,realtime,openapi}.test.ts` (20 tests). The running local API exposed the updated schema. Postman JSON parsing passed.
- A temporary two-client probe using the realtime test fixture and isolated MongoDB replica set sent 20 alternating Customer and Owner messages. All 40 receipt payloads matched. From starting the receipt POST to the sender's socket event, delivery median was 31.8 ms (p95 43.5 ms) and seen median was 30.5 ms (p95 60.1 ms). These local measurements exclude mobile visibility detection, rendering and device network delays.
- Mobile `npm run typecheck`, ESLint on changed TypeScript files with `--max-warnings=0`, and `node_modules/.bin/jest --runInBand --testTimeout=15000 --silent __tests__/{inquiries,inquiry-live,Accessibility}.test.tsx` passed (22 tests). Scenarios include transient network and 429 recovery, 20 refresh hints coalesced, one delivery POST for duplicate inbox/room events, and out-of-order receipts. The pending-send assertion now covers the existing clock bubble and failed draft restoration.
- Android and iOS Metro debug bundles returned HTTP 200 and contained the updated receipt code on the final check. `git diff --check` passed. Two physical devices and iOS native build/device checks remain unverified. iOS requires macOS and Xcode. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Company branch setup

- Updated the shared Owner and authorized Manager branch editor with city search, coverage multi-select, a MapLibre/OpenFreeMap pin picker and an expandable weekly schedule. Changing the city clears the draft's areas and pin. Creating a branch defaults its country and currency to PK and PKR on the API. Existing edits omit those fields. The coordinates fallback and overnight intervals remain available.
- Added a public branch coverage endpoint independent of existing branch inventory. It uses a bundled 25 December 2026 GeoNames Pakistan locality snapshot grouped approximately by city. The API returns the city's own name as a coverage label where neighbourhood detail is limited. The city list supplies map centres. Updated OpenAPI, Postman and the Owner guide. Used the installed MapLibre dependency and existing native configuration.
- API typecheck, test typecheck, build and OpenAPI validation passed (102 paths). Catalogue, discovery, Owner workspace and OpenAPI integration tests passed (21 tests on isolated MongoDB). The running local API returned the expected Karachi and Lahore coverage. The OpenFreeMap style endpoint responded successfully.
- Mobile typecheck, targeted ESLint, Postman JSON parsing and `git diff --check` passed. Mobile Owner and Manager workspace suites passed (17 tests), covering changing city, selecting multiple areas, pin selection with a simulated map, opening hours, overlaps and save retries. Android Company ARM64 debug assembly passed. Both Android and iOS Metro bundles included the updated branch flow.
- Pen.dev was blocked by the workspace plan usage limit. The changes use the existing React Native owner design and shared controls. Android interaction with the new form and live tile rendering remain unchecked on device because a branch draft was already open. Native iOS verification requires macOS/Xcode. Next outstanding numbered prompt remains **P22**.

### 25 December 2026 — Hosted Lahore coverage fix

- The connected Company build uses the hosted API, where the new branch coverage endpoint returned `404 NOT_FOUND`. The existing Explore endpoint was live and returned 15 published Lahore areas. The Company selector uses that endpoint with the same city and search query when it receives this specific 404. The GeoNames directory remains the primary endpoint where available. New branch requests send PK and PKR automatically for compatibility with the hosted API.
- On the connected Android device, selected Lahore and opened Coverage areas. The picker loaded the published list and displayed Johar Town. No branch was saved during verification. The Android Metro bundle included the fix. Mobile typecheck, targeted ESLint and all 51 Discovery, Owner and Manager tests passed. Native iOS verification remains open. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Single-page business product gallery

- Implemented the selected [photo slider](../design/business-products/01-photo-slider.png) directly in the Customer React Native app. The business profile now opens a full product with a swipeable photo, arrows and a thumbnail strip. Selection stays on one route. The options menu offers refresh and reporting for the selected product. The Owner and Manager screens retain their existing management workflow.
- `ProductGallery.tsx` and `usePublicProducts.ts` use the business-scoped public catalogue, product detail and media endpoints. Cursor pages merge by product ID. The viewer rechecks the selected product and refreshes the catalogue if it is withdrawn. Updated the [products guide](23-products.md).
- Mobile `npm run typecheck`, targeted ESLint with `--max-warnings=0` and `git diff --check` passed. The showcase and discovery suites passed with `node_modules/.bin/jest --runInBand --silent --testTimeout=18000 __tests__/showcase.test.tsx __tests__/discovery.test.tsx` (38 tests). Checks cover swipe, arrows, thumbnail selection, one-step Back, photo retry, zero and missing prices, cursor overlap and a product withdrawn during browsing.
- Android `./gradlew :app:assembleCustomerDebug -PreactNativeArchitectures=arm64-v8a --offline --max-workers=2 --console=plain` passed. On the [connected Android Customer device](../design/business-products/android-product-gallery.png), opened **Products** from the live demo business, saw eight products, moved from 1 to 2 with the arrow, swiped to 3, tapped the thumbnail for 2, opened and closed the product options, then used Back to return to the business. Both Android and iOS Metro bundles returned HTTP 200 and contained the new gallery. Native iOS verification requires macOS/Xcode. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Owner business deactivation

- Added Owner-only `DELETE /api/v1/owner/businesses/{businessId}` to the catalogue API and documented it in OpenAPI, Postman and the Owner guides. Deactivation keeps the business and its Plumbing or Electrical slot. The business and its offerings disappear from public discovery, new inquiries are blocked, and existing conversations remain available to authorized participants.
- Implemented **Edit business profile → Delete business** directly in React Native at the user's request. A native warning identifies the business and explains the consequences. Confirmation uses the API, failed requests can be retried, and success returns to the workspace with **Inactive business** status. Existing dependencies support the flow.
- API `npm run typecheck`, `npm run test:types`, `npm run build` and `npm run openapi:validate` passed (102 paths). `node_modules/.bin/tsx --test --test-concurrency=4 tests/{catalogues,discovery,inquiries,openapi}.test.ts` passed all 32 tests. The isolated replica-set scenario covered concurrent confirmations, tenant and role isolation, discovery removal, blocked new inquiries and accessible existing chats. Postman JSON and `git diff --check` passed.
- Mobile typecheck and ESLint on changed TypeScript passed. `node_modules/.bin/jest --runInBand --silent --testTimeout=15000 __tests__/{owner-workspace,manager-workspace}.test.tsx` passed all 18 tests. The warning, failed request, retry and inactive workspace test also passed individually.
- Android Company ARM64 debug assembly passed. On the connected Android Company device, opened the warning, checked the consequences and cancelled back to the edit form. The connected-device check stopped at Cancel. Android and iOS Metro debug bundles both returned 200 and included the delete flow. Hosted API deployment and native iOS build and device verification remain pending. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Company branch profile design proposal

- Planning only. Reviewed the Owner flow from the branch rows above Add branch, shared branch editor, service availability, Manager grants, feedback and review reporting. The [plan and PNG index](../design/branch-profile/plan.md), [editable browser frames](../design/branch-profile/design.html) and [PDF](../design/branch-profile/branch-designs.pdf) contain 39 illustrative views and states across 13 boards. All names, maps, prices and feedback are examples.
- Chrome layout checks found no horizontal overflow at 320, 360, 384 or 414 CSS px. Nine views use vertical scrolling at 320. The local frame targets and icon references resolved. Reviewed the PNG previews and rendered PDF pages 1 and 13. No application, dependency, API or database changes.
- Pen.dev usage was capped. Its canvas remains unchanged and still needs review before mobile implementation. No Android or iOS runtime, build or accessibility checks were performed for these mockups. The next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Company branch profile implementation

- At the user's request, implemented the [branch designs](../design/branch-profile/plan.md) directly in React Native, leaving the Pen file unchanged. No database, API, dependency or native configuration changes. Updated the [Owner](17-owner-workspace-mobile.md) and [Manager](18-manager-workspace-mobile.md) guides.
- Updated the business workspace and its branch rows. `BranchProfile.tsx`, `BranchUI.tsx` and the branch editor now share headers, sheets and navigation. Plumbing uses the shop illustration and Electrical uses a lightning icon. The profile shows local hours, a weekly schedule, contact details and the saved MapLibre pin. Details, Location and Hours share one draft with validation, retry and discard handling. Pin, coverage and weekday changes stay local until the full form is saved. Deactivation requires Owner confirmation.
- `AvailabilityScreens.tsx`, `ServiceRow.tsx` and `ManagerWorkspace.tsx` separate configured services and catalogue prices, preserve branch pricing scope and gate actions by grants. Branch feedback and reporting use account-scoped pages, clear restricted data on denial, keep the retry key and wait for a server receipt. Report route metadata stays on the client.
- Mobile `npm run typecheck`, `node_modules/.bin/eslint --max-warnings=0 $(git ls-files -mo --exclude-standard -- '*.ts' '*.tsx')` and `git diff --check` passed. `node_modules/.bin/jest --runInBand --silent --testTimeout=18000 __tests__/{owner-workspace,manager-workspace,reviews,moderation,Accessibility}.test.tsx` passed all 36 tests. The first combined run exposed an empty query entry after feedback access was revoked. The report screen now disables the observer before removing the query, and the regression test passed.
- The discovery suite initially left Jest running after its assertions passed. Added test-only query cache cleanup after the last test. The final `node_modules/.bin/jest --runInBand --silent --testTimeout=18000 __tests__/discovery.test.tsx` run exited normally with 34 tests passed. The two final runs cover 70 tests across six suites.
- Android `./gradlew :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a --offline --max-workers=2 --console=plain` passed. On the connected Android Company debug app, checked Workspace → business → branch, weekly hours, direct Hours editing, Location, Details, Android Back, Services & prices and the pricing form. No live save, deactivation or report was submitted. Metro returned HTTP 200 for Android and iOS with the new screens. Native iOS build and interaction checks require macOS and Xcode. The next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Admin service category deletion

- Added Admin-only `DELETE /api/v1/admin/service-categories/{id}` and **Overview → Service categories → category → Delete category** in the Company app. Confirmation permanently removes an unused category, records one audit entry and refreshes the category list. A linked category returns `409 category_in_use` in the error details. Existing deactivation is available for linked categories. Concurrent assignment and deletion share a transaction write on the category. Updated the OpenAPI contract, Postman and Admin guides.
- Recorded the implementation rule in the root and mobile `AGENTS.md` files and the implementation README. Apply UI changes in React Native and leave `.pen` files untouched during implementation.
- API `npm run build`, `npm run test:types`, `npm run openapi:validate` (102 paths) and `node_modules/.bin/tsx --test --test-concurrency=3 tests/{catalogues,moderation,openapi}.test.ts` passed (14 tests). The isolated MongoDB tests covered role checks, linked categories, concurrent assignment and deletion, retry, single audit entry and reusing the name after deletion. Postman JSON parsed and `git diff --check` passed.
- Mobile `npm run typecheck`, targeted ESLint with `--max-warnings=0` and `node_modules/.bin/jest --runInBand --silent --testTimeout=18000 __tests__/moderation.test.tsx` passed (5 tests). The category test covered confirmation, the linked-service error, retry and list refresh after success.
- Android Company ARM64 debug assembly passed with `./gradlew :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a --offline --max-workers=2 --console=plain`. Android and iOS Metro bundles included the delete flow. Native device interaction was not exercised.
- The Company debug and release configurations point to the hosted API. Its public OpenAPI document does not yet expose the category DELETE route. Hosted rollout and a live deletion remain pending. The existing Bolling category was not modified. Native iOS build and device verification require macOS and Xcode. Next outstanding numbered prompt remains **P22**.
- Local Android follow-up. Verified that the previously installed Company debug APK still contained the hosted API origin. Set the ignored `.env.company.debug` configuration to `http://127.0.0.1:3000`, rebuilt the ARM64 debug APK, verified its compiled origin, and installed it with `adb install -r`. The connected Android phone reached the local readiness endpoint with HTTP 200 through USB forwarding. The updated app opened to Sign in. A read-only database check found one active Plumbing category named Bolling with zero service assignments. Deletion requires an Admin to sign in and confirm.

### 26 December 2026 — Admin platform record totals

- Added the selected type's record total above its list in Platform records and Service categories. The scoped Admin list API reports `data.total` for the matching kind and parent across pages. The Company app accepts older responses without a total and displays it when the server provides it. Updated OpenAPI, Postman and the Admin guides. No database migration or native configuration changes were required.
- API build, test typecheck, OpenAPI validation (102 paths) and the moderation/OpenAPI suites passed (6 tests). Checks covered Admin authorization, pagination, scoped totals and zero results. The running local API exposed the updated contract.
- Mobile typecheck, focused ESLint with `--max-warnings=0` and the moderation suite passed (6 tests). The connected Android Company debug build showed 313 total records for Services and 16 for Categories when switching types. Postman JSON and `git diff --check` passed. Hosted rollout and native iOS verification remain pending. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Search Admin platform records

- Added search below the record type selector and in scoped record lists. The server searches names, plus email for Accounts, city for Branches and business type for Businesses and Categories. The total and cursor use the same search scope. Switching type clears the previous search. Updated OpenAPI, Postman and the Admin guides.
- API build, test typecheck, OpenAPI validation and the moderation/OpenAPI suites passed (7 tests). Tests covered literal, case-insensitive matching, email search, parent scope, filtered totals and rejecting a cursor for a different search. Mobile typecheck, targeted ESLint and the moderation suite passed (6 tests), including switching record types, filtering, clearing and the empty state.
- Android and iOS Metro bundles included the search field. On the connected Android Company debug app, a cold restart cleared a Fast Refresh hook-order error. Verified one Account match by exact email, the Categories filter reset to 16 records on switch, and a Lighting search found one category. Postman JSON and `git diff --check` passed. Hosted rollout and native iOS verification remain pending. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Admin record details and More design proposal

- Prepared the [design plan and PNG gallery](../design/admin-record-details/plan.md) and [four-page review PDF](../design/admin-record-details/admin-designs.pdf). The 12 previews cover all seven record types, both Company tabs, Admin More, owner blocking, audit history and product actions.
- Reused the Customer company map, trade filters, About and business profile patterns. The plan records how Admin lists include disabled records and where authorized media fields are still required. The More design proposes shortcuts to the existing records and categories lists.
- Checked sample content bounds for all 12 layouts in headless Chrome at 360, 384 and 414 CSS px. Decoded 12 distinct 768 × 1688 PNGs and reviewed all four PDF pages rendered with pdftoppm. Design only. No app, API, dependency, database or native project changes. Android and iOS interaction checks remain pending implementation. Next outstanding numbered prompt remains **P22**.

### 26 December 2026 — Admin record details and More implementation

- Implemented the [approved layouts](../design/admin-record-details/plan.md) in the Company app. RecordScreens, OrganisationProfile, RecordProfiles and RecordDecision cover all seven record kinds, parent and catalogue navigation, recent audit history and confirmed decisions. The Admin More tab opens the shared profile editor, notifications, saved theme, scoped records and sign out. Customer and Admin share the company tabs, map and photo renderer.
- Added branch coordinates, scoped related names, business summaries, catalogue totals and public image references to the Admin API and mobile schemas. Media delivery rules are unchanged. Updated OpenAPI, Postman and the [Admin guide](25-admin-and-moderation.md). No dependency, native configuration or database migration was required.
- API checks passed with npm run build, npm run test:types, npm run openapi:validate (102 paths) and tsx --test tests/moderation.test.ts tests/openapi.test.ts (8 tests on isolated fixtures). Verified Postman JSON and inspection test syntax. The running local API advertised the new fields.
- Mobile npm run typecheck, ESLint on changed TypeScript files with --max-warnings=0 and npm test -- --runInBand passed (19 suites, 132 tests). Tests cover disabled branches and paged totals, overnight hours, product publication, a conflicting decision with draft recovery, terminal removal and protected Admin accounts. Both production Metro bundles built with the shield artwork. Android :app:assembleCompanyDebug -PreactNativeArchitectures=arm64-v8a passed.
- On the connected V2409 Company debug app, checked More, the edit profile route, all seven record detail types, company logo and map, About → business → service, branch hours, History, product photo and opening and cancelling product actions. A render error occurred during Fast Refresh. After a cold restart, checked company navigation again, including returning to the selected About tab. Device checks made no moderation or account changes. Native iOS requires macOS/Xcode. Hosted rollout and release acceptance remain pending. Next outstanding numbered prompt remains **P22**.
