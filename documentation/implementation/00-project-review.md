# Current project and database review

Reviewed on **11 December 2026**. Is file mein observed facts aur proposed decisions alag diye gaye hain.

## Kya review hua

- Executive summary, Chapters 1–3, all 18 FRs, 10 use cases aur reliability/security/performance/usability criteria.
- Chapter 3 ka full data dictionary, logical DB diagram aur editable Draw.io labels, inquiry wireframe aur invitation/verification flows.
- API/mobile manifests aur lockfiles, current source, Docker configuration, Android Gradle settings, iOS Podfile/Info.plist aur repository state.
- Local MongoDB par read-only topology, collection names/counts/indexes aur field-type metadata. Private document values aur `.env` contents read/output nahi kiye.

## Actual implementation baseline

| Area                | Observed state                                                                                                                      | Plan par asar                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| API                 | Express TypeScript starter: `/api/test`, Swagger UI aur OpenAPI JSON. No domain models/routes/services in current source.           | Existing foundation extend hogi; auth/company/chat ko already implemented nahi samajhna.                                           |
| DB connector        | Mongoose; local default `servoryx_local`, 5-second server selection timeout.                                                        | Local development preserve; validated configuration aur graceful shutdown add karna.                                               |
| Local MongoDB       | Reachable; `hello().setName` absent; writable standalone server.                                                                    | Multi-document transactions available nahi; replica-set setup required.                                                            |
| Existing data       | Only `items`, **3 records**, only `_id` index. Fields: `_id`, `name`, `description`, `category`, `createdAt`, `updatedAt`, `__v`.   | Generic existing data; no Servoryx company/inquiry schema evidenced. Collection preserve karni hai.                                |
| Docker              | Compose declares `mongo:8`, localhost port and named volume; Docker socket inspection returned permission denied.                   | Existing DB connection worked independently; do not claim container health/ownership verified. Setup phase records actual runtime. |
| Mobile              | Default React Native `NewAppScreen`; Android and iOS projects present.                                                              | Product screens, navigation, session and API integration abhi pending.                                                             |
| Native architecture | New Architecture and Hermes enabled. Android minSdk 24; compile/targetSdk 37; Build Tools 37.0.0; NDK 28.2.13676358; Kotlin 2.3.21. | These are checked-in values, not evidence of a successful native build. Verify matching toolchain before changes.                  |
| iOS                 | Podfile present; scaffold README also mentions SPM.                                                                                 | Inspect actual Xcode resolution in P01; prefer existing CocoaPods path and document it accurately.                                 |
| Signing             | Android release currently uses debug signing configuration.                                                                         | P23 must replace this for release artifacts.                                                                                       |
| Permissions         | iOS location usage description currently empty.                                                                                     | Add meaningful text when location is implemented; do not request irrelevant permissions.                                           |
| Scripts             | API test/types/seed scripts point to absent test/config/seed files. Postman directory empty.                                        | Repair/add working scripts in their phases; do not describe these as working today.                                                |
| Tool availability   | Node `26.15.0`, npm `11.21.3`; `java`, `adb`, `xcodebuild` not found on the current shell PATH.                                     | Native toolchain availability is unverified/incomplete; inspect standard SDK locations in P01. iOS build needs a Mac.              |
| Working tree        | User already has staged API/config/README changes.                                                                                  | Preserve all existing changes. No automatic reset, re-scaffold or database cleanup.                                                |

## Verified existing versions

Versions below are installed/lockfile observations, not a claim that every native combination has been tested.

| Stack                         | Observed installed version  |
| ----------------------------- | --------------------------- |
| React Native / React          | `0.89.0` / `19.3.0`         |
| Mobile TypeScript / CLI       | `6.0.3` / `21.1.2`          |
| Safe area context             | `5.11.1`                    |
| API TypeScript / tsx          | `5.9.3` / `4.23.15`         |
| Express / Mongoose            | `5.3.0` / `9.13.4`          |
| Zod / bcryptjs / jsonwebtoken | `4.6.7` / `3.0.3` / `9.0.3` |

Both projects' existing `tsc --noEmit` checks passed during this review. Native builds, application feature tests, push, media and socket integration were not run or claimed.

## Chapter 3 se implementation decisions

| Topic              | Report baseline / gap                                                                      | Chosen planning response                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Platform           | Academic text Android-only. User now asks Android and iOS.                                 | Both platforms required. Keep academic text intact until report alignment in P24.                                                                     |
| Language           | Report mentions JavaScript; scaffold is TypeScript.                                        | Continue TypeScript. Domain class diagrams describe relationships; they do not require every module to be an OOP class.                               |
| App distribution   | Report describes Customer App and Company App plus embedded Admin. One RN scaffold exists. | Share UI/domain code; deliver Customer and Company flavors/schemes rather than duplicate projects.                                                    |
| Owner tenancy      | Report does not explicitly state max companies per Owner.                                  | Plan one company per Owner account, with unique `ownerId`; record this assumption in the contract before schema work.                                 |
| Role combinations  | Data dictionary has a single role.                                                         | Keep one role/account. Reject conflicting-role invite acceptance with a useful error; do not silently convert an Owner/Customer/Admin into a Manager. |
| Manager scope      | Action list and business-to-branch inheritance need a contract.                            | Explicit action registry and documented inheritance rules; see database plan. Branch grants never grant shared business operations.                   |
| Sessions/devices   | Missing from conceptual diagram.                                                           | Add infrastructure records for refresh sessions and push registrations.                                                                               |
| Media              | `MediaRef` lacks upload ownership/lifecycle evidence.                                      | Add server-owned media asset metadata; authorize upload, attachment and delivery separately.                                                          |
| Workflow status    | Several dictionary enums are unspecified.                                                  | Define explicit state machines and valid transitions in schema/API phases.                                                                            |
| Location           | Logical latitude/longitude sufficient for markers; branch hours lack timezone.             | Add IANA branch timezone and normalized search keys. Optional GeoJSON only for a selected radius-search requirement.                                  |
| Currency           | One business catalogue can serve branches across countries.                                | Require a same-currency override or an explicit price in the branch currency; no implicit FX conversion. Always show currency.                        |
| Transactions       | Inquiry and first message span documents. Current DB is standalone.                        | Use replica-set MongoDB before atomic workflows and a replica-set test fixture.                                                                       |
| Retry consistency  | Unique keys alone do not detect changed content.                                           | Store payload fingerprint and implement duplicate-key race recovery.                                                                                  |
| Push/events        | `PendingEvent` is conceptual and needs worker behavior.                                    | Add claim lease, backoff, attempts and idempotent recipient delivery tracking.                                                                        |
| Moderation         | Admin is privileged but private chats need report context.                                 | Bounded report-specific access and audit records, not unrestricted chat browsing.                                                                     |
| Review eligibility | No completion workflow is in scope.                                                        | Own inquiry + no existing review; do not invent a completed-job prerequisite.                                                                         |

## Highest priority gaps

1. Establish reproducible local/native setup without overwriting current changes or data.
2. Make MongoDB transaction-capable and implement DB constraints with isolated tests.
3. Implement real identity and centralized tenant/scope authorization before private features.
4. Build shared UI primitives before the many role-specific screens.
5. Integrate one complete customer inquiry flow before supplementary catalogue/analytics polish.
6. Produce and separately validate both app audiences on Android and iOS.

MongoDB's official [production considerations](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/) confirm that standalone deployments do not support transactions. React Native's [environment guide](https://reactnative.dev/docs/set-up-your-environment) describes the Android Studio/Xcode build toolchains. These external requirements inform this plan; they are not locally completed setup work.
