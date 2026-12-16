# Dependencies, installation responsibility and platform setup

The [P24 dependency inventory](30-dependency-inventory.md) records the current installed/locked direct versions. Phase tables below describe the choices made during implementation.

## Installation policy

Planning phase mein koi package install/update nahi hua. P01 mein existing lockfiles se dono projects install aur baseline-check kiye gaye; runtime aur exact commands [local setup runbook](06-local-setup.md) aur [progress](PROGRESS.md) mein hain. Future selected phases ki required npm dependencies, native configuration, lockfiles aur checks AI handle karega.

Use npm in the relevant project; preserve separate API/mobile lockfiles. Existing reproducible installs use `npm ci` only when needed. New dependencies use a compatible selected version with `--save-exact`, and dev tools also use `--save-dev`. Before installation inspect official setup instructions, `peerDependencies`, `engines`, New Architecture support, Android/iOS minimums and native integration requirements. Install only packages needed by the selected phase.

Do not guess future exact versions. Current versions below come from the existing lockfiles; new exact versions are resolved and recorded when their phase runs. Never use blanket upgrades, global React Native CLI, `--force`, `--legacy-peer-deps`, lockfile deletion or an unreviewed `npm audit fix --force`.

## Already installed — API

| Dependency                       | Current installed version | Intended use / phase                                                         |
| -------------------------------- | ------------------------- | ---------------------------------------------------------------------------- |
| express, cors, helmet            | 5.3.0 / 2.8.6 / 8.3.1     | REST and baseline middleware; P03 hardens configuration                      |
| dotenv, zod                      | 18.0.10 / 4.6.7           | Validated environment and request DTOs, P03                                  |
| mongoose                         | 9.13.4                    | Schemas, indexes, transactions, P04 onward                                   |
| bcryptjs, jsonwebtoken           | 3.0.3 / 9.0.3             | JWT signs P05 access tokens. Node scrypt hashes passwords. Existing bcryptjs is unused.                    |
| express-rate-limit               | 8.7.6                     | Auth/write endpoint abuse limits, P03/P05                                    |
| multer                           | 2.5.0                     | Bounded validated uploads, P06                                               |
| swagger-ui-express               | 5.0.1                     | Existing docs endpoints, continued through all API phases                    |
| pdfkit                           | 0.20.2                    | Already present; no required PDF feature in current scope, do not invent one |
| typescript, tsx                  | 5.9.3 / 4.23.15           | Build and existing Node test runner                                          |
| supertest, mongodb-memory-server | 7.3.2 / 11.5.0            | API tests and isolated `MongoMemoryReplSet`                                  |
| @apidevtools/swagger-parser      | 13.1.0                    | OpenAPI validation                                                           |

Existing matching `@types/*` packages remain in devDependencies. Scripts mentioning absent tests/seeds do not mean those features exist.

## Already installed — mobile

| Dependency                     | Current installed version | Action                                                                       |
| ------------------------------ | ------------------------- | ---------------------------------------------------------------------------- |
| react / react-native           | 19.3.0 / 0.89.0           | Preserve pairing; verify peer compatibility for additions                    |
| @react-native-community/cli    | 21.1.2                    | Use local project CLI                                                        |
| react-native-safe-area-context | 5.11.1                    | Reuse; no duplicate installation needed                                      |
| @react-native/new-app-screen   | Removed in P02            | Starter screen replaced by the Servoryx foundation/gallery                   |
| TypeScript                     | 6.0.3                     | Keep current compatible config unless verified tooling issue                 |
| Jest / ESLint / Prettier       | 29.7.0 / 8.57.1 / 2.8.8   | Reuse existing tooling, avoid unrelated version churn                        |
| react-test-renderer            | 19.3.0                    | Preserve React compatibility; validate selected testing-library requirements |

## P02 installed additions

Installed with exact versions in the mobile project; no existing locked package
version was upgraded. Safe-area-context 5.11.1 and React/renderer 19.3.0 were reused.
Full decisions, native setup and verification limits are in the
[mobile foundation guide](07-mobile-foundation.md).

| Package | Installed version |
| --- | --- |
| `@react-navigation/native` | 7.5.3 |
| `@react-navigation/native-stack` | 7.21.2 |
| `@react-navigation/bottom-tabs` | 7.22.1 |
| `react-native-screens` | 4.31.0 |
| `react-native-gesture-handler` | 2.33.1 |
| `react-native-reanimated` / `react-native-worklets` | 4.8.1 / 0.14.1 |
| `@gorhom/bottom-sheet` | 5.2.14 |
| `react-native-svg` / `lucide-react-native` | 15.16.2 / 1.90.0 |
| `@testing-library/react-native` (dev) | 13.3.3 |

Installed Reanimated/Worklets compatibility tables explicitly include RN 0.89.
Gesture Handler 2 retains the APIs used by the selected sheet; testing-library 13
retains the existing renderer rather than migrating to v14's separate renderer.
Peer checks, TypeScript, JS bundles and interaction checks are recorded separately
from pending native compilation/device validation. Worklets Babel plugin is last;
Android screen restoration and React Navigation 7 back configuration are applied.

## Planned additions — mobile

Phase choices below cover the native packages used by the current app. See the current inventory for resolved versions.

| Packages                                                                                                              | Why needed                                                  | Install phase / native work                                                           |
| --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `@react-navigation/native`, `@react-navigation/native-stack`, `@react-navigation/bottom-tabs`, `react-native-screens` | Typed navigation, native stack and role/audience tabs       | P02; Android activity and iOS native setup per selected releases                      |
| `react-native-gesture-handler`, `react-native-reanimated`, `react-native-worklets`, `@gorhom/bottom-sheet`            | Filter/scope sheets and restrained native motion            | P02; confirm compatible Reanimated/Worklets pair, Babel setup and native builds       |
| `react-native-svg`, `lucide-react-native`                                                                             | Consistent icons and simple accessible analytics visuals    | P02; native SVG linking; use documented exports for selected Lucide version           |
| `@testing-library/react-native`                                                                                       | Meaningful component interaction verification               | P02 devDependency; match React/Jest/renderer support                                  |
| `@tanstack/react-query`, `axios`, `zustand`                                                                           | Server state, one HTTP/refresh path and minimal local state | P05; no duplicate server-state persistence                                            |
| `react-hook-form`, `@hookform/resolvers`, `zod`                                                                       | Consistent form validation and errors                       | P05; mobile project needs its own direct Zod dependency                               |
| `react-native-keychain`                                                                                               | OS secure credential storage                                | P05; native setup and secure-storage adapter                                          |
| `@react-native-async-storage/async-storage`                                                                           | Non-sensitive location/theme preferences                    | P05; never store auth tokens or private history here                                  |
| `react-native-config`                                                                                                 | Public API origin and audience/build configuration          | P05, expanded P23; native config and sample file, no embedded secrets                 |
| `@react-native-community/netinfo`                                                                                     | Connectivity feedback and reconnect-triggered query sync    | P05; does not itself prove backend availability                                       |
| `react-native-image-picker@8.3.0`, `@react-native-documents/picker@12.1.0`                                                         | Chat/listing images and verification document selection     | P06; MIME limits, iOS purpose strings and platform permissions as needed              |
| `react-native-maps@1.29.11`                                                                                           | Branch map markers and selected branch card                 | P11; Google Maps SDK for Android, Apple Maps on iOS, [setup](16-customer-discovery-mobile.md) |
| `@maplibre/maplibre-react-native@11.5.2`                                                                               | Keyless vector base map in Customer Company Profile        | New Architecture, Android and iOS; [OpenFreeMap setup](16-customer-discovery-mobile.md#company-profile--branches--map) |
| `@react-native-community/geolocation@3.4.0`                                                                           | Optional current-location assist                            | P11; action-triggered approximate Android or When In Use iOS location                 |
| `socket.io-client`                                                                                                    | Live committed-message updates                              | P16; align protocol/version with backend Socket.IO                                    |
| `@react-native-firebase/app`, `@react-native-firebase/messaging`                                                      | Device push token, foreground/background handlers           | P17 pins both at `27.2.0`. Use RN 0.89 New Architecture, Android Firebase BoM `35.2.0` and iOS Firebase SDK `13.1.1`. Supply the matching Firebase app configuration and iOS APNs signing for live push. |

No UI kit, utility-CSS framework, full chat framework, heavy chart library or second state library is required. Build simple labelled charts with existing SVG primitives and text summaries. Use native system typography, built-in date/Intl formatting and standard RN list/image controls until measured needs justify additions. Use an OS share sheet for invite links; no sharing library is automatically required.

For RN 0.89, Reanimated's current [compatibility table](https://docs.swmansion.com/react-native-reanimated/docs/guides/compatibility/) lists compatible 4.8/4.9 lines; exact patch and Worklets pairing still require phase-time verification. Do not copy an older Reanimated 3 or Babel plugin recipe. [React Navigation setup](https://reactnavigation.org/docs/getting-started/) covers required native dependencies. Selected icon API comes from [Lucide's React Native guide](https://lucide.dev/guide/react-native).

## P03 installed API additions

Exact **pino 10.4.0 / pino-http 11.0.0** are installed in the API. pino-http
uses Pino ^10; npm resolves one shared Pino. Transitive thread-stream 4.2.1
requires Node ≥20, satisfied by Node 26.15.0. No existing lockfile package
versions changed. Structured serializers omit private request/error content;
configuration, limits and verification are in the [API foundation guide](08-api-foundation.md).
Existing Zod, Helmet, CORS, rate-limit, Node/Supertest and Swagger Parser were reused.

## Planned additions — API and delivery tools

| Package / tool                             | Purpose                                                   | Phase                                               |
| ------------------------------------------ | --------------------------------------------------------- | --------------------------------------------------- |
| `cloudinary@2.11.0`                        | Authenticated storage and short-lived signed downloads    | P06 installed                                       |
| `sharp@0.35.6`, `pdf-lib@1.17.1`          | Bounded image decoding, WebP normalization and PDF parsing | P06 installed                                     |
| `socket.io`                                | Authorized live update gateway                            | P16                                                 |
| `firebase-admin`                           | Server push integration                                   | P17 pins `13.10.0` within the API's supported Node range. |
| `k6` CLI or equivalent focused HTTP runner | Repeatable Chapter 2 concurrency/performance measurements | P22; external tool, not backend runtime dependency  |
| Maestro CLI                                | Device end-to-end smoke flows for both platforms          | P22; install/use only with compatible device runner |

Node `crypto` covers random tokens, hashes and request IDs. Existing Node test runner/Supertest/Mongoose are sufficient; no Jest/Vitest migration is planned for the API. No Redis/BullMQ/cloud queue initially: the persisted pending-event worker handles bounded demo/deployment load, with leasing and retries.

## P01 toolchain checklist

1. Selected shared runtime: Node **26.15.0** (`.nvmrc`) / npm **11.21.3** (`packageManager` in both manifests). Locked RN requires `^22.13.0 || ^24.3.0 || >=26.0.0`; mobile manifest/lock root now match. Existing API minimum alone does not select the workspace runtime.
2. Check JDK, Android Studio, SDK/platform/build tools, NDK, emulator and `adb` in PATH and standard installation locations. Install/configure compatible missing tools when available to the agent; record host access restrictions.
3. Match the existing Gradle wrapper/Android plugin/RN project values first: checked-in minSdk 24, compile/target 37, Build Tools 37.0.0, NDK 28.2.13676358, Kotlin 2.3.21. Determine actual JDK and SDK requirements from these versions and versioned official docs. Do not downgrade to a generic tutorial's values.
4. Validate emulator/device networking and Metro connection. Android emulator host API usually uses `10.0.2.2`; physical device uses configured LAN address or an explicit `adb reverse` setup. An API bound to `0.0.0.0` is already present, but reachability must be checked.
5. CocoaPods is confirmed in source: Podfile/Gemfile, Pods xcconfigs/library and `[CP]` build phases; no SPM package references. Gemfile.lock, Podfile.lock and generated workspace are absent. Resolve/install on a Mac with `bundle install` then `bundle exec pod install`; the scaffold's SPM instructions have been replaced.
6. Android minSdk 24 and iOS deployment target 15.1 are checked-in observations. Locked RN's helper declares iOS 15.1 / Xcode 16.1 minimums. Resolved Pods and actual builds remain required before promising platform/device support. See the runbook for JDK 17, AGP 9.2.1, Gradle 9.4.1, exact SDK package IDs and current tool availability.

The official [React Native environment guide](https://reactnative.dev/docs/set-up-your-environment) describes the required native toolchains. iOS compilation, simulator, archive and signing need macOS/Xcode; this Linux host cannot complete those checks. Use a user-provided Mac or configured macOS runner when available, and record missing verification without blocking unrelated development.

## Local networking and environment contract

API proposed keys, added when their phase is implemented:

| Phase | Configuration names / rule                                                                                                 |
| ----- | -------------------------------------------------------------------------------------------------------------------------- |
| P03   | `NODE_ENV`, `HOST`, `PORT`, `MONGODB_URI`, `CORS_ORIGINS`, `TRUST_PROXY`, log level, JSON/rate/shutdown bounds; upload limits P06                              |
| P05   | Access JWT secret/issuer/audience/TTL, opaque refresh-session TTL; server-side only                                        |
| P06   | Cloudinary cloud name/API key/secret and restricted-delivery configuration; never put secret in mobile                     |
| P17   | `FCM_PROJECT_ID` enables server push using Application Default Credentials. Keep service-account material outside the repo. The [notification runbook](21-notifications-and-push.md) covers mobile Firebase configuration and APNs. |
| P23   | Hosted API/worker origins, HTTPS/proxy configuration, production DB and signing/runtime secret references                  |

Mobile public keys are `API_ORIGIN`, `APP_LINK_ORIGIN`, optional matching `APP_AUDIENCE` and optional `ANDROID_MAPS_API_KEY`. Socket.IO uses the same API origin. The [packaging guide](26-packaging-and-deployment.md) lists per-variant files. Mobile bundles expose their public values.

Native map/Firebase identifiers must match Customer/Company bundle/application IDs. API auth secrets, provider API secrets, refresh tokens, signing keys and service-account JSON never belong in a mobile build or committed docs.

For development HTTP use narrow debug-only platform exceptions where required. Production uses HTTPS/WSS and validates origin/proxy behavior. Do not set global iOS arbitrary loads or ship Android release cleartext access. iOS simulator host address and device LAN routing are verified separately from Android.

## Each dependency change is finished when

- Selected compatible version, reason, official setup source and phase recorded in `PROGRESS.md` or the feature's setup notes.
- Manifest/lockfile updated in correct project; no hidden peer conflict or gratuitous upgrade.
- Required native configuration, permission text, app audience variants and development examples updated.
- Relevant TypeScript/lint/tests pass; native compile/runtime evidence recorded per available platform.
- External credentials/device limitations are explicit. A mock provider test is not reported as a successful live Cloudinary/FCM integration.

## Check commands and when they become valid

| Check                   | Current/planned command                                  | State                                                                  |
| ----------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------- |
| API types               | `npm run typecheck` from API directory                   | PASS in P03                                                            |
| Mobile types            | `npm run typecheck` from mobile directory                | PASS in P02                                                            |
| API build               | `npm run build`                                          | PASS in P03                                                            |
| API tests               | `npm test`                                               | P04: PASS, **41 tests** (25 API + 16 isolated replica-set cases)                  |
| API OpenAPI            | `npm run openapi:validate`                               | P03: PASS, OpenAPI 3.0.3 / 5 paths                                   |
| API test types          | `npm run test:types`                                     | P03: PASS, `tsconfig.test.json` includes source/tests/validation script          |
| Mobile lint/tests       | `npm run lint`, `npm test -- --runInBand`                | P02: PASS, 17 interaction/source tests; native evidence pending                                   |
| Android development     | `npm run android`                                        | Requires verified JDK/SDK/device                                       |
| iOS development         | `npm run ios`                                            | Requires Mac/Xcode and resolved native dependencies                    |
| Audience release builds | `npm run android:release:customer`, `npm run android:release:company`, `npm run ios:archive:customer`, `npm run ios:archive:company` | [P23 signing and build inputs](26-packaging-and-deployment.md) |

Do not state that proposed scripts already work. Add sample-data commands only when the corresponding deterministic, non-destructive seed exists.

Provider setup references: [React Native Firebase messaging](https://rnfirebase.io/messaging/usage), [react-native-maps](https://github.com/react-native-maps/react-native-maps), [React Native document picker](https://react-native-documents.github.io/), [Cloudinary access control](https://cloudinary.com/documentation/control_access_to_media). Recheck these when implementing the integration.

## P04 database runtime — implemented 12 December 2026

Reused Mongoose 9.13.4, MongoMemoryServer 11.5.0 and existing Zod/Node/Supertest;
no npm package or lockfile version changes. Downloaded/verified MongoDB **8.2.11**
and extracted Ubuntu **libssl3t64 3.5.5-1ubuntu6 amd64** into a user-local directory
for its Linux runtime. No system/shell/linker changes. Persistent development uses
27018 / servoryx-rs; tests always create their own temporary replica process/DB.
The installed driver is **7.9.1**; its no-op timeoutMS is replaced by an abort
signal in readiness. See [P04 runbook](09-database-foundation.md) for exact commands,
checks, retention, indexes, source contracts and remaining deployment boundaries.


## P05 installed dependencies

The [accounts and sessions guide](10-auth-and-sessions.md) lists all exact npm
versions, native setup and public configuration. P05 uses existing Node crypto
and jsonwebtoken in the API. The mobile lockfile adds the planned packages
and the Babel export-namespace transform for Zod's Metro build.
