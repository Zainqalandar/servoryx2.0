# Servoryx — implementation progress

Last updated: **11 December 2026**. Current state: **P01 setup/source work and baseline checks recorded; remaining native tooling/build checks blocked by host/download requirements**. P01 stays **IN_PROGRESS**, not complete. Next requested product prompt: **P02** from [step-by-step prompts](05-step-by-step-prompts.md); it has not been started. Available source work can proceed when requested, with native validation still outstanding.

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
| P01      | Existing project/development foundation         | IN_PROGRESS | Lock installs/source checks done; adb installed; remaining Android tooling/build and Mac/iOS resolution pending |
| P02      | Design system and mobile navigation shells      | PENDING  |                                            |
| P03      | API foundation and contracts                    | PENDING  |                                            |
| P04      | Replica set, schemas/indexes and DB tests       | PENDING  |                                            |
| P05      | Auth and mobile secure sessions                 | PENDING  |                                            |
| P06      | Public/restricted media                         | PENDING  |                                            |
| P07      | Company verification APIs                       | PENDING  |                                            |
| P08      | Business/branch/catalogue APIs                  | PENDING  |                                            |
| P09      | Manager invitation/access APIs                  | PENDING  |                                            |
| P10      | Discovery/profile APIs                          | PENDING  |                                            |
| P11      | Customer exploration mobile                     | PENDING  |                                            |
| P12      | Owner operations mobile                         | PENDING  |                                            |
| P13      | Manager access/workspace mobile                 | PENDING  |                                            |
| P14      | Atomic inquiries/messages REST                  | PENDING  |                                            |
| P15      | Inquiry/chat mobile                             | PENDING  |                                            |
| P16      | Secure real-time/reconnect                      | PENDING  |                                            |
| P17      | Durable notifications/push                      | PENDING  |                                            |
| P18      | Reviews/ratings                                 | PENDING  |                                            |
| P19      | Products/portfolio                              | PENDING  |                                            |
| P20      | Scoped analytics                                | PENDING  |                                            |
| P21      | Complete Admin/reporting                        | PENDING  |                                            |
| P22      | System quality/acceptance                       | PENDING  |                                            |
| P23      | App audiences/deployment/release                | PENDING  |                                            |
| P24      | Documentation/demo/handover                     | PENDING  |                                            |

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
| Maps                    | Proposed Google Android / Apple iOS display adapter; saved branch data drives search                       |
| Design                  | Proposed navy/teal/warm-neutral system; native system typography                                           |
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

## Update format for every implementation phase

Record phase/date, outcomes and changed areas, installed versions/reasons/native setup,
exact verification commands/results, platform/provider evidence, unresolved issues,
material plan changes and the next prompt. Never store credentials, invite links,
refresh tokens, personal data or private message/document contents here.
