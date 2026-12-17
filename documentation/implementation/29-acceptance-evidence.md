# Requirement and acceptance evidence

The source baseline is [Chapter 2](../02-requirements-analysis.md). “Checked” below identifies specific automated or device evidence, not blanket release approval. See [P22 measurements](#p22-measured-acceptance) for the current sample results and limitations, [PROGRESS.md](PROGRESS.md) for phase status, and the [demo guide](28-demo-and-user-guides.md) for the role walkthrough.

## Functional requirements

| ID | Implemented behavior and evidence | Remaining acceptance |
| --- | --- | --- |
| FR-01 | Customer/Owner sign-up, audience login, profile, secure restore and session rotation. [Auth tests](../../servoryx-api/tests/auth.test.ts), P05/P23 Android sign-in. | iOS login and secure-store lifecycle. |
| FR-02 | Owner partitioning and Manager action/scope checks across lists, media, realtime and analytics. [Grant](../../servoryx-api/tests/access.test.ts) and [realtime](../../servoryx-api/tests/realtime.test.ts) isolation/revocation tests. P13 Android permission change. | Full cross-platform lifecycle/regression. |
| FR-03 | Owner submits scoped evidence; revisions retain original documents and enforce ownership. [Company](../../servoryx-api/tests/companies.test.ts) and [media](../../servoryx-api/tests/media.test.ts) tests. P12 Android submission with controlled delivery; P22 checked live adapter delivery of a restricted PDF. | Full native pick, submit and preview with live storage; iOS. |
| FR-04 | Admin queue, expected-state decision and audit, correction/resubmission. [Verification and moderation tests](../../servoryx-api/tests/moderation.test.ts); Android P21 correction flow. | Live verification evidence plus iOS. |
| FR-05 | At most one Plumbing and one Electrical business per verified Owner company. [Catalogue tests](../../servoryx-api/tests/catalogues.test.ts); Android P12 business setup. | iOS. |
| FR-06 | Company profile, contact and employee count; public-safe presentation. [Company tests](../../servoryx-api/tests/companies.test.ts); Android P11/P12. | Live profile media and iOS. |
| FR-07 | Branch location, hours, currency, coverage, status and scoped editing. [Owner workspace tests](../../servoryx-api/tests/owner-workspace.test.ts); P12/P13 Android branch operations. | Provider map pin and iOS. |
| FR-08 | Catalogue, branch availability, Decimal128, override/reset including zero. [Catalogue and pricing tests](../../servoryx-api/tests/catalogues.test.ts); Android P12/P13. | Live catalogue media, iOS. |
| FR-09 | Informational scoped products and public gallery. [Showcase tests](../../servoryx-api/tests/showcase.test.ts) check real tenant and visibility rules; P19 mobile component checks. | Live media and native gallery acceptance. |
| FR-10 | Company-, business- and branch-scoped portfolio and public gallery. [Showcase tests](../../servoryx-api/tests/showcase.test.ts) check grant and scope rules. | Live media and native gallery acceptance. |
| FR-11 | Indexed, paginated country/type/city/area search, saved coordinates and list fallback. [Discovery tests](../../servoryx-api/tests/discovery.test.ts) include visibility/query plans; P11 Android list navigation. | Google/Apple tile and permission device checks, measured latency. |
| FR-12 | Public company/business/branch/service, price, employee count, reviews, product/portfolio. [Discovery](../../servoryx-api/tests/discovery.test.ts) and [review](../../servoryx-api/tests/reviews.test.ts) tests; P11/P18 Android profile/rating. | End-to-end live galleries and iOS. |
| FR-13 | Eligible branch-service inquiry with atomic first text/event and deduplicated retry. [Inquiry tests](../../servoryx-api/tests/inquiries.test.ts) and P15 Android composer. | Live image upload/private delivery and iOS. |
| FR-14 | Scoped chat history, text, images and company quotations; saved IDs and reconnect recovery. [Inquiry](../../servoryx-api/tests/inquiries.test.ts) and [live](../../servoryx-api/tests/realtime.test.ts) tests; P15–P16 Android. | Live private media and iOS. |
| FR-15 | Durable authorized notification history, provider retry, revocation, device binding and saved deep links. [Notification tests](../../servoryx-api/tests/notifications.test.ts) with controlled push provider; P23 worker startup/consumption. | Real FCM/APNs for both audiences. |
| FR-16 | One eligible review per inquiry, source-weighted visible ratings and unrated state. [Rating tests](../../servoryx-api/tests/reviews.test.ts), P18 Android review/feedback. | iOS device. |
| FR-17 | Scoped Owner/Manager analytics, UTC ranges, source events and no-activity view. [Analytics tests](../../servoryx-api/tests/analytics.test.ts); Android P20 Owner scope and daily values. | See PER-03 below; iOS remains open. |
| FR-18 | Admin verification/platform records, fixed supported business types, editable categories, case-based reports and decisions. [Moderation tests](../../servoryx-api/tests/moderation.test.ts), P21 Android report/decision and correction. | Live document/media delivery and iOS. |

## Use cases

| ID | Checked path | Remaining |
| --- | --- | --- |
| UC-01 | API signup, login, profile and rotation; Android verified logins. | iOS and full lifecycle acceptance. |
| UC-02 | Owner profile and revision submission, Admin decision and correction; P07 automated and P12/P21 Android. | Live uploaded evidence, iOS. |
| UC-03 | Owner business/branch/catalogue, invite, Manager enrollment and revoked operations; P08/P09 API and P12/P13/P23 Android. | First-time Owner timing and iOS. |
| UC-04 | Filter, list, public branch and service navigation; P10 API and P11 Android. | Live map and galleries, task timing, iOS. |
| UC-05 | Customer submits selected offering and first text; API retry/rollback, P15 Android. | Live selected photo and iOS. |
| UC-06 | Customer and authorized company response with saved history; API quote/scope and P15/P16 Android. P22 Android Owner replied to a new Customer inquiry. | Live private image picker/preview, iOS. |
| UC-07 | Scoped saved notifications, missed delivery and worker retry; P17 API and P23 local worker. P22 Android opened the saved reply notification into the correct conversation. | Live native push and iOS notification-open behavior. |
| UC-08 | Customer review, public score and company feedback; P18 API and Android. | iOS. |
| UC-09 | Owner scoped charts and Manager restricted datasets; P20 API, mobile and Android Owner checks. | Screen-level latency, iOS. |
| UC-10 | Admin verification and report handling, bounded evidence; P21 API and Android. | Live restricted evidence, iOS. |

## Quality criteria

| ID | Evidence | Status of the Chapter 2 criterion |
| --- | --- | --- |
| REL-01 | Inquiry tests repeat and race the same logical submissions, verify one inquiry/first message/event and one later message; realtime tests verify retries do not emit again. | Automated evidence. Rehearse interruption on both native platforms. |
| REL-02 | Notification/worker tests cover provider failures and saved events; inquiry history is persisted independently. | Automated provider-failure evidence. Live FCM/APNs outage scenario pending. |
| REL-03 | Catalogue, access and moderation tests preserve historical references. The [P22 running-server journey](../../servoryx-api/tests/seed-demo.test.ts) checks two tenants and two Customers, Manager enrollment/revocation, Admin decisions and immediate removal of moderated ratings. | Automated evidence. |
| REL-04 | Media tests compensate failures; mobile component tests verify visible retry and preserved drafts. Live synthetic Cloudinary downloads and rejection checks are recorded below. | Controlled upload-failure behavior verified; no full native picker-to-provider matrix. |
| REL-05 | P09 API next-request revalidation, P13 Android revocation/Back, P16 room removal. | API and Android evidence. iOS pending. |
| REL-06 | Review tests verify one review and aggregate eligible source stars; P24 seed verifies a three-review company aggregate. | Automated evidence. |
| USA-01 | Android discovery/inquiry flows worked in phase smoke checks. | No five-participant timing run. Criterion is 4 of 5 within 3 minutes. |
| USA-02 | Android Owner setup plus workspace tests. | No five-participant timing run. Criterion is 4 of 5 within 4 minutes for branch creation and 2 for enabling a service. |
| USA-03 | Interaction tests and error frames cover required fields and correction. Android Customer inquiry showed the missing-text error, kept the draft editable and submitted after correction. | Broader cross-role and iOS review pending. |
| USA-04 | P11 device navigation and P19 products/portfolio component tests. | Full native route and gallery acceptance pending. |
| USA-05 | Contrast and shared controls have component checks. Android Explore was compared with the editable light/dark/offline frames: at 1.5× system text the banner and cards wrapped, current listings stayed visible offline, and the alert's complete label was observable. The inquiry and search flows exercised keyboard dismissal and hardware Back; search was also exercised with system animation scales off. | Full TalkBack/VoiceOver and cross-role native accessibility sweep pending. |
| USA-06 | P13/P23 Android invite/enrollment and scoped workspace smoke. | No five-participant result. Criterion is 4 of 5 Owners assigning access unassisted, plus Manager finding the assigned branch. |
| PER-01 | 34 search, 33 profile and 33 branch-catalogue GETs at 20 in flight. | **Pass, local:** 100/100 correct in under 2 s. |
| PER-02 | 50 inquiry creations plus 50 text writes, up to 20 in flight. Real provider uploads timed separately. | **Pass, local:** 100/100 correct in under 3 s, excluding upload. |
| PER-03 | Independent API sample and 20 Android Owner dashboard opens with confirmed scope and metric values. | **Pass, Android/local:** 20/20 relevant displays in under 3 s. Native iOS not run. |
| PER-04 | 20 protected requests with predeclared role/scope outcomes. | **Pass, local:** 20/20 correct in under 2 s. |
| SEC-01 | Auth and inquiry tests deny wrong Customer access. | Automated evidence. |
| SEC-02 | Catalogue, company and access tests deny cross-Owner operations. | Automated evidence. |
| SEC-03 | Access, inquiry, analytics and realtime tests deny unassigned/action-mismatched or revoked Manager access. | Automated evidence with Android revocation. |
| SEC-04 | API allows Owner invitation/grant writes and rejects roles, wrong targets and replay. | Automated evidence. |
| SEC-05 | Company/moderation tests enforce Admin actions and report context. | Automated evidence. |
| SEC-06 | Company, discovery and media tests restrict evidence and public projections. Synthetic live Cloudinary PDF was retrievable only with a current signed URL. | Delegated link and native preview coverage is not an end-to-end production provider test. |
| SEC-07 | Inquiry/moderation tests bound messages and attachments. Live synthetic authenticated image denied unsigned originals and derivatives. | App authorization and live storage are verified in separate runs; native picker/preview remains open. |
| SEC-08 | Endpoint, socket and mobile route checks exercise current account/tenant/grant changes. | Full iOS and cross-platform acceptance run pending. |

## Release and verification inventory

| Deliverable | Evidence and location |
| --- | --- |
| Android debug | Local ARM64 binaries under `servoryx-mobile/android/app/build/outputs/apk/customer/debug/app-customer-debug.apk` and `.../company/debug/app-company-debug.apk`. IDs, SHA-256 and USB debug-install evidence in the [P23 record](PROGRESS.md#14-december-2026--p23-app-audiences-deployment-and-release-configuration). |
| Container | `servoryx-api:p23-verified`, local Linux/amd64 image. [P23](PROGRESS.md#14-december-2026--p23-app-audiences-deployment-and-release-configuration) records the digest and HTTPS/worker evidence. No hosted rollout. |
| Signed Android | Pending both upload signing inputs and approved release environment; no signed release AAB. |
| iOS | Xcode config and scheme static checks passed in P23. macOS, resolved CocoaPods, Xcode builds, distribution profiles and hardware are required for native/signed evidence. No archive/TestFlight candidate. |
| Hosted providers | Local HTTPS exercised with a local CA. P22 verified the live Cloudinary adapter from local development. Public DNS/certificates, App/Universal Link verification, Atlas rollout and restore rehearsal, hosted provider paths, FCM/APNs and remote CI remain unverified. |
| Toolchain and dependencies | [Current resolved direct versions](30-dependency-inventory.md) and [local setup](06-local-setup.md). |
| Pen.dev and report | [13 pages with frame coverage](27-handover.md#design-source), [updated academic report](../README.md), source figures beside the report. |

## P22 measured acceptance

Run `npm exec -- tsx scripts/measure-acceptance.ts` from the API directory. The [runner](../../servoryx-api/scripts/measure-acceptance.ts) starts real Express and the embedded worker against its own disposable, single-node MongoDB 8.2.11 replica set. It does not read the persistent development/demo database or require external providers. The seed has 7 accounts, 3 companies (2 verified), 2 businesses, 4 branches, 2 catalogue services, 4 enabled branch-service rows, 4 inquiries, 4 messages and 3 reviews. The timed writes use distinct request keys and the two synthetic Customers. Separate [inquiry tests](../../servoryx-api/tests/inquiries.test.ts) race 20 repeats and force transaction rollback; timing samples do not substitute for those checks.

API timing used Ubuntu 26.10 (Linux 7.3.0-15), Intel i5-6200U, 4 logical CPUs, Node 26.15.0 and loopback HTTP. Measurements cover dispatch, a complete response and JSON decoding. Login, seeding and one untimed read of each discovery route are excluded. One shared test IP has a 1,000 request/minute budget; the production configuration was not changed. PER-01 and PER-02 use waves of up to 20 concurrent requests; the API portion of PER-03 and PER-04 use sequential requests. The sample is not a hosted, WAN or production-capacity benchmark.

| Sample | Correct within target | p95 | Maximum |
| --- | ---: | ---: | ---: |
| PER-01 discovery/profile/catalogue | 100/100 under 2 s | 151 ms | 159 ms |
| PER-02 inquiry/text | 100/100 under 3 s | 885 ms | 929 ms |
| PER-03 Owner dashboard HTTP, not render | 20/20 under 3 s | 34 ms | 46 ms |
| PER-03 Android tap to visible dashboard | 20/20 under 3 s | 1,558 ms | 1,598 ms |
| PER-04 protected role/scope | 20/20 under 2 s | 55 ms | 101 ms |

For the PER-03 screen sample, the ARM64 Company debug app ran on an Android 14 V2409 (720×1612 physical, 384 dp wide) over USB with ADB reverse to the isolated runtime. In one signed-in Owner session, UI Automator timed from tapping **Company analytics** to observing the enabled-services metric and verified the demo company and values after each tap (4 inquiries, 2 enabled services). Android Back popped the screen between samples; the app's in-memory query has zero stale and inactive retention time, and each reopen loaded data again. The measurement includes UI Automator observation delay; app startup, login and Back are outside the sample. A separate rapid force-stop exploration occasionally returned to sign-in and was not used for the screen-request sample; repeated cold session recovery is not claimed.

Live Cloudinary provider smoke, outside the timing sample: a synthetic 48×48 WebP uploaded in 1,261 ms and a blank PDF in 512 ms. Both signed originals returned HTTP 200 with exact bytes; expired URLs returned 401. The image’s unsigned original and resized derivative returned 401 on authenticated delivery and 404 on the public upload path; the PDF unsigned original returned 401/404 respectively. Both unique test objects were removed. These are two provider-adapter samples; they exclude mobile picking, preprocessing and preview. App-level authorization and simulated upload failures were verified separately with isolated API/component tests.

Project release acceptance remains open. P22 participant and platform evidence and the P23 release verification are tracked in [PROGRESS.md](PROGRESS.md); nothing here implies a hosted rollout, signed artifact or iOS approval.
