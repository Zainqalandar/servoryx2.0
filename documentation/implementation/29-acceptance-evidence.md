# Requirement and acceptance evidence

The source baseline is [Chapter 2](../02-requirements-analysis.md). “Checked” below identifies specific automated or device evidence. Provider, platform and formal P22 acceptance gaps remain visible. Feature outcomes and counts per phase are in [PROGRESS.md](PROGRESS.md). The [demo guide](28-demo-and-user-guides.md) provides a reproducible walkthrough.

## Functional requirements

| ID | Implemented behavior and evidence | Remaining acceptance |
| --- | --- | --- |
| FR-01 | Customer/Owner sign-up, audience login, profile, secure restore and session rotation. [Auth tests](../../servoryx-api/tests/auth.test.ts), P05/P23 Android sign-in. | iOS login and secure-store lifecycle. |
| FR-02 | Owner partitioning and Manager action/scope checks across lists, media, realtime and analytics. [Grant](../../servoryx-api/tests/access.test.ts) and [realtime](../../servoryx-api/tests/realtime.test.ts) isolation/revocation tests. P13 Android permission change. | Full cross-platform lifecycle/regression. |
| FR-03 | Owner submits scoped evidence; revisions retain original documents and enforce ownership. [Company](../../servoryx-api/tests/companies.test.ts) and [media](../../servoryx-api/tests/media.test.ts) tests. P12 Android submission with controlled delivery. | Live Cloudinary original and derivative restrictions, iOS. |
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
| FR-17 | Scoped Owner/Manager analytics, UTC ranges, source events and no-activity view. [Analytics tests](../../servoryx-api/tests/analytics.test.ts); Android P20 Owner scope and daily values. | Formal PER-03 and iOS. |
| FR-18 | Admin verification/platform records, fixed supported business types, editable categories, case-based reports and decisions. [Moderation tests](../../servoryx-api/tests/moderation.test.ts), P21 Android report/decision and correction. | Live document/media delivery and iOS. |

## Use cases

| ID | Checked path | Remaining |
| --- | --- | --- |
| UC-01 | API signup, login, profile and rotation; Android verified logins. | iOS and full lifecycle acceptance. |
| UC-02 | Owner profile and revision submission, Admin decision and correction; P07 automated and P12/P21 Android. | Live uploaded evidence, iOS. |
| UC-03 | Owner business/branch/catalogue, invite, Manager enrollment and revoked operations; P08/P09 API and P12/P13/P23 Android. | First-time Owner timing and iOS. |
| UC-04 | Filter, list, public branch and service navigation; P10 API and P11 Android. | Live map and galleries, task timing, iOS. |
| UC-05 | Customer submits selected offering and first text; API retry/rollback, P15 Android. | Live selected photo and iOS. |
| UC-06 | Customer and authorized company response with saved history; API quote/scope and P15/P16 Android. | Live private images, iOS. |
| UC-07 | Scoped saved notifications, missed delivery and worker retry; P17 API and P23 local worker. | Live native push and platform notification-open behavior. |
| UC-08 | Customer review, public score and company feedback; P18 API and Android. | iOS. |
| UC-09 | Owner scoped charts and Manager restricted datasets; P20 API, mobile and Android Owner checks. | Screen-level latency, iOS. |
| UC-10 | Admin verification and report handling, bounded evidence; P21 API and Android. | Live restricted evidence, iOS. |

## Quality criteria

| ID | Evidence | Status of the Chapter 2 criterion |
| --- | --- | --- |
| REL-01 | Inquiry tests repeat and race the same logical submissions, verify one inquiry/first message/event and one later message; realtime tests verify retries do not emit again. | Automated evidence. Rehearse interruption on both native platforms. |
| REL-02 | Notification/worker tests cover provider failures and saved events; inquiry history is persisted independently. | Automated provider-failure evidence. Live FCM/APNs outage scenario pending. |
| REL-03 | Catalogue, access and moderation tests use multiple tenants and preserve historical references. | Automated evidence; full system rehearsal pending. |
| REL-04 | Media tests compensate failures; P06/P15 upload and retry UI checks. | Controlled provider evidence. Live/device matrix pending. |
| REL-05 | P09 API next-request revalidation, P13 Android revocation/Back, P16 room removal. | API and Android evidence. iOS pending. |
| REL-06 | Review tests verify one review and aggregate eligible source stars; P24 seed verifies a three-review company aggregate. | Automated evidence. |
| USA-01 | Android discovery/inquiry flows worked in phase smoke checks. | No five-participant timing run. Criterion is 4 of 5 within 3 minutes. |
| USA-02 | Android Owner setup plus workspace tests. | No five-participant timing run. Criterion is 4 of 5 within 4 minutes for branch creation and 2 for enabling a service. |
| USA-03 | Interaction checks and error frames cover required fields and correction. | Cross-role/native accessibility review pending. |
| USA-04 | P11 device navigation and P19 products/portfolio component tests. | Full native route and gallery acceptance pending. |
| USA-05 | Shared controls and error/availability states have labels; component tests. | Native screen reader, contrast, scaling, dark appearance, reduced motion, keyboard, safe area and back checks across the complete app remain pending. |
| USA-06 | P13/P23 Android invite/enrollment and scoped workspace smoke. | No five-participant result. Criterion is 4 of 5 Owners assigning access unassisted, plus Manager finding the assigned branch. |
| PER-01 | Discovery compound indexes and query plans covered in tests. | No 100-request, 20-user timing run. Target is at least 95 responses within 2 seconds. |
| PER-02 | Atomic inquiry/message load correctness and retry races covered. | No 100-request timing run. Target is at least 95 responses within 3 seconds, measuring upload separately. |
| PER-03 | Scoped analytics source and query correctness covered. | No 20-request instrumented display run. Target is at least 19 within 3 seconds. |
| PER-04 | Automated role/scope results across protected routes. | No measured 20-request acceptance run with the 2-second limit. |
| SEC-01 | Auth and inquiry tests deny wrong Customer access. | Automated evidence. |
| SEC-02 | Catalogue, company and access tests deny cross-Owner operations. | Automated evidence. |
| SEC-03 | Access, inquiry, analytics and realtime tests deny unassigned/action-mismatched or revoked Manager access. | Automated evidence with Android revocation. |
| SEC-04 | API allows Owner invitation/grant writes and rejects roles, wrong targets and replay. | Automated evidence. |
| SEC-05 | Company/moderation tests enforce Admin actions and report context. | Automated evidence. |
| SEC-06 | Company, discovery and media tests restrict evidence and public projections. | Live provider access check pending. |
| SEC-07 | Inquiry/moderation tests and provider simulations bound messages and attachments. | Live restricted media check pending. |
| SEC-08 | Endpoint, socket and mobile route checks exercise current account/tenant/grant changes. | Full iOS and cross-platform acceptance run pending. |

## Release and verification inventory

| Deliverable | Evidence and location |
| --- | --- |
| Android debug | Local ARM64 binaries under `servoryx-mobile/android/app/build/outputs/apk/customer/debug/app-customer-debug.apk` and `.../company/debug/app-company-debug.apk`. IDs, SHA-256 and USB debug-install evidence in the [P23 record](PROGRESS.md#14-december-2026--p23-app-audiences-deployment-and-release-configuration). |
| Container | `servoryx-api:p23-verified`, local Linux/amd64 image. [P23](PROGRESS.md#14-december-2026--p23-app-audiences-deployment-and-release-configuration) records the digest and HTTPS/worker evidence. No hosted rollout. |
| Signed Android | Pending both upload signing inputs and approved release environment; no signed release AAB. |
| iOS | Xcode config and scheme static checks passed in P23. macOS, resolved CocoaPods, Xcode builds, distribution profiles and hardware are required for native/signed evidence. No archive/TestFlight candidate. |
| Hosted providers | Local HTTPS exercised with a local CA. Public DNS/certificates, App/Universal Link verification, Atlas rollout and separate restore rehearsal, live Cloudinary/FCM/APNs and remote CI remain unverified. |
| Toolchain and dependencies | [Current resolved direct versions](30-dependency-inventory.md) and [local setup](06-local-setup.md). |
| Pen.dev and report | [13 pages with frame coverage](27-handover.md#design-source), [updated academic report](../README.md), source figures beside the report. |

Project release acceptance remains open. The outstanding numbered work is **P22 — full-system quality and measured acceptance**, plus the platform, provider and signing verification recorded under P23.
