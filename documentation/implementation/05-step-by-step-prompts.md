# Servoryx — 24 step-by-step implementation prompts

Har code block copy karke aik alag message mein dein. Sequence 01 se 24 hai. Aap `Prompt 01 implement karo` bhi keh sakte hain. Yeh file banana in prompts ko execute karna nahi hai.

Every prompt inherits the root and nearest `AGENTS.md`. Read `PROGRESS.md` and actual code before work. The planning pack is under `documentation/implementation/`. Install/configure required dependencies yourself in the correct project, preserve existing user work/data, finish the selected phase, run relevant checks and update progress. Resolve routine decisions without repeatedly asking permission. Record unavailable credentials/platform checks truthfully. Do not automatically start the next prompt.

For every phase with new or changed mobile UI, start in [Pen.dev](03-mobile-design.md#pen-dev-design-workflow). Create or update editable `.pen` frames and shared components for the in-scope screens and states. Review the frames at phone sizes before implementing them in React Native. Use the frames and shared tokens to guide implementation, then compare the running app with the canvas. Include the canvas path and frame names in the progress entry. API/database-only changes do not need a canvas.

## Prompt 01 — Existing project and development foundation

```text
Follow AGENTS.md. Read documentation/implementation/README.md, PROGRESS.md,
00-project-review.md, 01-master-plan.md and 04-dependencies-and-setup.md.
Implement P01 only: establish a reproducible setup for the existing Servoryx API
and React Native CLI mobile projects; preserve all staged/unstaged changes.

Inspect manifests, lockfiles, Node/npm, Java/Gradle/Android SDK/NDK/emulator,
MongoDB connectivity and actual iOS dependency-manager configuration. Reuse the
scaffolds; do not create a replacement app, reset data or upgrade packages broadly.
Install/configure necessary available development tooling and project dependencies.
Record exact versions and actual missing tools, permissions or Mac requirements.
Correct setup documentation to match the real CocoaPods/SPM state and explain
Android emulator/device API networking. Run baseline TypeScript and appropriate
existing checks, identifying absent test/seed scripts without claiming success.
Update PROGRESS.md with commands/results, limitations and next prompt P02.
Do not implement product features yet.
```

## Prompt 02 — Design system and mobile shells

```text
Follow AGENTS.md and read PROGRESS.md, 03-mobile-design.md and the P02 dependency
choices in 04-dependencies-and-setup.md. Implement P02 only.

Design the shared controls, component gallery and four role shells in Pen.dev
first. Include light/dark tokens, selected navigation, accessible layouts and
loading/empty/error/unavailable/permission-changed examples. Save the editable
canvas in documentation/design and review it before writing the mobile UI.
Replace the starter screen with the Servoryx theme, reusable accessible controls,
component gallery and typed navigation foundations. Install compatible React
Navigation/native screens, SVG/Lucide, gesture/sheet/motion dependencies and
testing-library tooling as required; verify RN 0.89/New Architecture compatibility
and configure native/Babel setup. Reuse safe-area-context.
Implement light tokens, semantic dark-token structure, type/spacing/radius system,
buttons, labelled fields, cards, badges, headers, sheets and all loading/empty/error
primitives. Create Customer and Company audience route groups with Owner/Manager/
Admin shells; development role previews are gallery fixtures, never real auth.
Check safe areas, keyboard and large text. Add focused interaction tests for
shared controls. Keep fixture data isolated. Update progress and next prompt P03.
```

## Prompt 03 — API foundation and contracts

```text
Follow AGENTS.md and read PROGRESS.md, 01-master-plan.md and API rules.
Implement P03 only in the existing Express TypeScript API.

Add validated environment configuration, request IDs, redacted structured logs,
bounded JSON/body handling, appropriate CORS/Helmet/rate-limit configuration,
typed application errors, 404/error responses, health/readiness and graceful
shutdown. Preserve /api/test and current Swagger/OpenAPI endpoints. Replace the
current all-errors-as-database-503 heuristic with correct error mapping.
Establish /api/v1 contracts, success/error DTOs, ISO UTC dates, decimal-string
money and bounded cursor pagination conventions. Keep app import side-effect free.
Install logging dependencies, add useful Node/Supertest contract tests and repair
the missing test/types configuration needed for those tests. Validate OpenAPI.
Document the actual API conventions and update progress; next prompt P04.
```

## Prompt 04 — Replica set, schemas, indexes and database tests

```text
Follow AGENTS.md and read PROGRESS.md and 02-database-plan.md alongside Chapter 3.
Implement P04 only: transaction-capable development/test DB and validated schemas.

Inspect the existing local MongoDB/volume safely. Preserve the items collection
and all existing data. Configure a usable development replica set; use a separate
service/port if safer than modifying the current instance. Document initialization,
URI/networking and readiness checks. Do not reset a volume to make setup easier.
Implement the 20 Chapter 3 collections, Money/MediaRef values and the planned
session/device/media/audit infrastructure schemas with explicit collection names,
required fields, enums, validators and indexes. Resolve planned owner cardinality,
scope inheritance, branch currency/timezone and state-machine contracts explicitly.
Add isolated MongoMemoryReplSet fixtures, index creation and meaningful uniqueness,
reference-integrity and transaction-rollback tests. Do not build unrelated business
workflows yet. Record actual DB verification and blockers; next prompt P05.
```

## Prompt 05 — Real authentication and mobile sessions

```text
Follow AGENTS.md and read PROGRESS.md, database/session rules and dependencies.
Implement P05 only across API and mobile.

Implement Customer/Owner registration, normalized unique emails, password hashing,
login, short-lived access tokens, opaque hashed rotating refresh sessions, logout,
current-account/profile endpoints and blocked-account checks. No public Admin or
Manager signup. Provide a controlled environment-driven Admin provisioning command
without committing credentials. Manager invite enrollment will be completed in P09.
Install/configure Query, Axios, Zustand, form validation, secure storage, non-secret
preferences, public environment config and connectivity integration as required.
Update the Pen.dev canvas first with Customer and Company sign-in, Customer and
Owner registration, profile and session states. Include form validation, loading,
offline and retry. Review the frames and carry them into the existing controls.
Build polished real signup/sign-in/profile screens, session restoration and typed
role/audience navigation. Implement one refresh path with concurrent request handling,
secure storage and cache/socket cleanup on logout. No fake dashboard statistics.
Test role escalation, duplicate email, refresh rotation/replay and session expiry.
Update OpenAPI/Postman and progress; next prompt P06.
```

## Prompt 06 — Images, documents and restricted delivery

```text
Follow AGENTS.md. Read PROGRESS.md, media rules in 02-database-plan.md and native
setup choices. Implement P06 only.

Create a Cloudinary adapter and server-owned upload metadata/lifecycle. Support
public profile/catalogue images and restricted company verification/chat media.
Validate MIME/content, size/count, uploader identity, purpose and attachment scope;
allow provisional owner document uploads before the company is created. Restricted
originals and derivatives must not be publicly accessible. Authorize short-lived
delivery or proxy access and prevent attaching another user's asset.
Install/configure Cloudinary, image picker and document picker as required. Build
reusable upload/preview controls using Pen.dev frames for progress, cancellation,
failure and retry.
Add platform permission descriptions for actual actions. Keep secrets server-side.
Test ownership, forbidden delivery, invalid uploads and failed provider behavior.
Record mocked vs live provider checks separately, update contracts/progress; next P07.
```

## Prompt 07 — Company registration and verification APIs

```text
Follow AGENTS.md. Read PROGRESS.md and the company/verification state machine.
Implement P07 only.

Implement Owner company draft/profile, document submission, correction resubmission,
status/history and authorized Admin queue/detail/approve/reject/request-correction
APIs. Validate employee count/contact/profile data and document ownership/purpose.
Keep submitted evidence/revisions and audited decisions. Require expected pending
state for decisions and enforce one pending submission under concurrency.
Only VERIFIED and active companies can become publicly discoverable or accept new
inquiries. Reject invalid transitions and unauthorized document access. Do not add
business setup bypasses for pending/rejected companies. Provide safe deterministic
fixtures for verified and pending companies for later integration testing.
Test state changes, concurrent decisions, cross-company isolation and restricted
documents. Update OpenAPI/Postman/progress; next prompt P08.
```

## Prompt 08 — Business, branch, catalogue and branch pricing APIs

```text
Follow AGENTS.md. Read PROGRESS.md, database rules and FR-05 through FR-08.
Implement P08 only.

Implement verified Owner business profiles with at most one Plumbing and one
Electrical profile, branch create/update/deactivation, and service catalogue CRUD.
Record address/contact, normalized country/city/areas, coordinates, timezone,
working hours and branch currency. Implement branch-service enable/disable and
price override/reset with explicit effective-price DTOs.
Resolve company/business/branch/service/category relationships on the server.
Prevent cross-business services and wrong-currency/no-compatible-price enablement.
Use Decimal128 storage and decimal-string DTOs; zero must remain a valid price.
Build policy hooks for P09 Manager grants rather than temporary authorization
bypasses. Preserve history references on deactivation. Test uniqueness, relationships,
hours/currency/price rules and tenant isolation. Update docs/progress; next P09.
```

## Prompt 09 — Manager invitations and scoped access APIs

```text
Follow AGENTS.md. Read PROGRESS.md and the complete authorization/action registry
in 02-database-plan.md. Implement P09 only.

Centralize Owner and Manager access policies. Implement Owner invitation issue/list/
revoke, invite enrollment/acceptance, memberships and grant read/update/revoke.
Hash expiring random tokens, match intended email, reject account-role conflicts,
validate proposed targets/actions and atomically consume an invite while activating
membership/grants. Handle expired pending-invite uniqueness and acceptance races.
Enforce explicit business-to-child-branch inheritance and prevent branch grants
from editing shared catalogue or reading full-business analytics. Apply policies to
existing private routes, lists/counts and future module interfaces. Recheck current
account/membership/grant state on every protected operation.
Test multiple companies/businesses/branches, action mismatches, expiry, replay,
revocation and concurrent acceptance. Update contracts/progress; next prompt P10.
```

## Prompt 10 — Public discovery and profiles APIs

```text
Follow AGENTS.md. Read PROGRESS.md, FR-11/12 and database discovery rules.
Implement P10 only.

Implement indexed, paginated branch discovery by business type, country, city and
service area, plus explicit public company/business/branch/service DTOs and map
coordinates. Public queries must consistently require verified/active parent data
and enabled available branch services. Return correct effective price/currency.
Expose public employee count, safe contact/hours/coverage and unrated state.
Do not leak verification evidence, grants, sessions or private tenant data. Search
must operate from saved data independently of map rendering or location permission.
Design stable filtering/sort/page contracts and test inactive parents, no results,
visibility, scope integrity and query plans on a representative dataset.
Update OpenAPI/Postman and progress; next prompt P11.
```

## Prompt 11 — Customer discovery and profile mobile screens

```text
Follow AGENTS.md. Read PROGRESS.md and 03-mobile-design.md. Implement P11 only.
Design the discovery and public profile flows in Pen.dev before React Native work.

Build the polished Customer Explore, country/city/area/type filter flow, search
results, map/list view, company/business/branch profiles and service detail screens
using real P10 APIs and shared tokens/components. Install/configure compatible maps
and optional geolocation modules. Use saved markers, explicit currency/rating/count,
hours/coverage and selected branch/service context. Ask location permission only
when invoked; manual selection and branch list remain usable when denied/map fails.
Provide loading/empty/error/retry/unavailable states, paginated results and correct
back navigation. Products/portfolio/reviews use truthful empty states until their
phases. Do not introduce non-working inquiry controls: show a clear development
availability state until P15 wires the action, and record it as pending integration.
Check accessible interactions, native map setup and device behavior where available.
Update progress and platform evidence; next prompt P12.
```

## Prompt 12 — Owner company and operations mobile screens

```text
Follow AGENTS.md. Read PROGRESS.md, design screens and the P07/P08 API contracts.
Design the Owner workspace flows and form states in Pen.dev before implementation.
Implement P12 only.

Build the Owner overview/setup checklist, company profile edit, document submission/
verification history/correction flow, business profiles, branch lists/create/edit,
service catalogue and branch availability/price editor. Use real uploads/APIs,
typed forms, field errors, explicit currency and scope breadcrumbs.
Show actual verification state and permissions. Business/branch setup must obey
verified-company rules. Include timezone, hours, map pin, coverage, employee count,
image handling, deactivation confirmation and reset-to-base-price feedback.
Handle save failure without losing entered values and prevent accidental duplicate
submits. No fabricated analytics. Verify company setup -> admin API decision ->
business -> branch -> enabled service using test fixtures and real requests.
Update tests/contracts/progress as needed; next prompt P13.
```

## Prompt 13 — Manager access editor and Manager mobile workspace

```text
Follow AGENTS.md. Read PROGRESS.md, authorization matrix and Manager designs.
Design the grants editor and scoped Manager states in Pen.dev before implementation.
Implement P13 only.

Build Owner Manager list/detail, invite email, grouped business/branch/action
selectors, readable grant summary, shareable invitation, edit and revoke flows.
Explain that a business grant covers its current/future branches and that branch
access does not edit a shared catalogue. Use actual P09 APIs and secure deep-link
invite enrollment/acceptance with expiry/role-conflict/replay feedback.
Build Manager overview, company/scope switching, assigned branches, granted branch
updates/services/prices and explicit business catalogue tools when permitted.
Minimal parent context must not expose private companywide totals. Handle no grants
and mid-session revocation by removing affected queries/routes and showing a useful
permission-changed state. Test assigned/unassigned scopes and UI/back-navigation
after revocation. Update progress; next prompt P14.
```

## Prompt 14 — Atomic inquiry and message REST workflows

```text
Follow AGENTS.md. Read PROGRESS.md, Chapter 3 inquiry sequence and database retry
and transaction rules. Implement P14 only.

Implement authenticated Customer inquiry create/list/detail and authorized message
history/send APIs. Require an enabled branch-service and nonempty first text,
derive all scope IDs, validate attachments, and save inquiry + first message +
pending event atomically. Later TEXT/IMAGE/QUOTATION messages also persist with
their event in a transaction; quotation send is company-side authorized only.
Use stable request keys, canonical fingerprints, same-result retries and deliberate
concurrent duplicate-key recovery. Changed content with reused key must return 409.
Use stable createdAt/_id cursors. Keep inactive offering history accessible to
currently authorized participants without allowing new invalid inquiries.
Test rollback, cross-customer/company/Manager access and 20 repeated/concurrent
submissions. No socket or push before commit. Update contracts/progress; next P15.
```

## Prompt 15 — Inquiry composer, inbox and chat mobile UI

```text
Follow AGENTS.md. Read PROGRESS.md, chat designs and P14 contracts. Implement P15 only.
Design the composer, inbox, conversation and send/retry states in Pen.dev first.

Wire Customer Contact Company -> branch/service chooser -> new inquiry composer,
with persistent company/business/branch/service context and optional image upload.
Build Customer and company inboxes and conversation screens over real REST APIs,
paginated history, image viewer, company quotation composer/cards and retry states.
Use a stable logical request key while retrying; show pending/failed/accepted based
on actual server response and merge by saved IDs. Never show unconfirmed success,
fake delivery/read receipts or booking/payment actions. Preserve input on failures.
Ensure keyboard-safe composer, accessible messages, readable time/currency and
history after offering deactivation. Remove earlier pending-integration states now
that the actual inquiry flow works. Verify customer-to-authorized-company exchange,
wrong-scope denial, image failure and retry deduplication. Update progress; next P16.
```

## Prompt 16 — Secure real-time updates and reconnect

```text
Follow AGENTS.md. Read PROGRESS.md and persisted-message/socket rules. Implement P16 only.

Install compatible Socket.IO server/client packages. Attach the gateway to the
shared HTTP server, authenticate sessions and authorize every inquiry subscription
and event using current account/membership/grants. Keep REST as the authoritative
write path; emit only committed message DTOs to currently permitted participants.
Remove or re-authorize sockets/rooms when grants/accounts change; a connected socket
must not retain revoked data access. Handle token expiry, app background/foreground,
logout and network reconnect. Resync missed history by cursor and merge saved IDs.
Do not rely on default socket delivery to provide persistence or exactly-once reads.
Test two-client updates, invalid room joins, revoke while connected, missed-event
recovery and duplicate event delivery. Update event contracts and progress; next P17.
```

## Prompt 17 — Durable notifications and Android/iOS push

```text
Follow AGENTS.md. Read PROGRESS.md and pending-event/device rules. Implement P17 only.

Implement persisted event claiming with lease/backoff/retry, current-recipient
resolution, unique in-app notification history and independently tracked push
attempts. Recover safely from worker crashes and concurrent processing. Support
inquiry/message/invitation/permission-change events with minimal safe payloads.
Install/configure firebase-admin and React Native Firebase app/messaging. Implement
account/session/audience-bound device registration, token refresh/logout cleanup,
notification permissions, foreground/background handlers and protected deep links.
Design notification history and read states in Pen.dev, then implement the UI.
Push denial or failure must preserve saved
messages and applicable history. Configure Android native Firebase and iOS APNs
capabilities where credentials/Mac are available, separating mocked/live checks.
Test duplicate events, worker restart, revoked recipients and access on open.
Update setup/contracts/progress; next prompt P18.
```

## Prompt 18 — Inquiry reviews and correct ratings

```text
Follow AGENTS.md. Read PROGRESS.md, FR-16 and review arithmetic rules. Implement P18 only.

Implement own-inquiry review submission with 1–5 stars and nonempty feedback, unique
inquiryId and server-derived scope. No job-completion prerequisite exists. Add public
branch/business/company review/rating queries and authorized company feedback views.
Calculate ratings from individual eligible reviews, excluding hidden/removed ones;
no reviews means average null/count zero. Test unequal branch counts: one 5-star
review plus nine 1-star reviews must produce 1.4 at company level, not 3.0.
Design the review form, submitted state and rating summaries in Pen.dev. Build
the mobile review flow and paginated
feedback lists. Verify ownership, concurrent duplicate submission, invalid stars,
hidden source reviews and no-data states. Prepare report integration for P21 without
a fake working action. Update contracts/progress; next prompt P19.
```

## Prompt 19 — Informational products and scoped portfolio

```text
Follow AGENTS.md. Read PROGRESS.md and product/post permission and media rules.
Implement P19 only across API and mobile.

Implement business-level product/material CRUD and public list/detail with required
public image, description and optional explicit price. Implement portfolio posts
at COMPANY/BUSINESS/BRANCH scopes with validated target/media and permitted actions.
Owner controls company posts; Managers need exact scoped permissions, and branch
grants never manage business-level products/shared catalogue.
Design the editors, scoped lists and Customer galleries in Pen.dev. Build
Owner/Manager editors, scoped lists and Customer product/portfolio galleries
using real uploads and APIs. Handle missing media/upload failures, deactivation and
moderation visibility; retain relevant report evidence policy. No cart/order/payment.
Test cross-tenant/scope/required media and public projection behavior. Update existing
profile screens to remove prior pending-integration states. Update progress; next P20.
```

## Prompt 20 — Scoped analytics and useful dashboards

```text
Follow AGENTS.md. Read PROGRESS.md, FR-17 and analytics definitions. Implement P20 only.

Define and collect real profile/branch/service/product/portfolio activity events
without private content or fabricated counts. Deduplicate authoritative inquiry/
review source events; distinguish view events from unique visitors. Implement date-
and-scope-filtered company/business/branch analytics with inquiry totals, enabled
services, feedback counts/ratings and supported engagement trends.
Owner may access companywide data. Manager requires the exact branch or business
analytics action; multiple branch grants never imply a businesswide aggregate.
Design the dashboard, scope selection and no-data/error states in Pen.dev. Build
accessible labelled mobile charts/metric cards with existing SVG primitives,
scope/period selector and no-data/error states. No revenue/completed-job metrics.
Test scope filtering before aggregation, period boundaries and source consistency.
Update dashboard real metrics, contracts/progress; next prompt P21.
```

## Prompt 21 — Complete mobile Admin and reporting

```text
Follow AGENTS.md. Read PROGRESS.md, FR-18 and private moderation boundaries.
Implement P21 only across backend and Company-app Admin module.

Design Admin queues, detail/decision screens and report forms in Pen.dev first.
Complete verification queue/detail/document preview and decision UI, accounts,
company/business/branch/listing inspection/moderation, supported-type display and
service-category management. Plumbing/Electrical remain the only release types.
Implement accessible-target report/complaint submission from customer/company UI,
report queue/detail, decision notes, resulting status and audit history.
Private message evidence is available only through its related authorized report
and bounded necessary context. No global Admin chat browser. Hide/remove review
decisions must update public aggregates immediately. Blocking invalidates current
sessions/access and public eligibility according to the target's state rules.
Verify unauthorized/revoked access, report target ownership, decision concurrency,
restricted document/evidence delivery and audit records. Update progress; next P22.
```

## Prompt 22 — Full-system quality and measured acceptance

```text
Follow AGENTS.md. Read PROGRESS.md and Chapter 2 non-functional acceptance criteria.
Implement P22 only: close integration defects and verify the complete product.

Exercise Customer -> verified branch service -> inquiry -> Owner/Manager reply ->
notification -> review and the Owner invite -> Manager -> revoke flow, plus Admin
verification and moderation. Test two tenants/customers, socket/media access,
transaction rollback, 20 retries/races, failed uploads and refresh/invite replay.
Run relevant types/lint/API/component/native checks and device smoke flows, adding
meaningful integration/E2E coverage. Measure PER-01–04 with recorded dataset,
concurrency/network/device conditions; do not substitute estimates for results.
Complete light/dark semantics, accessibility, large text, keyboard/safe-area/back,
offline/denied permission/reduced-motion states on Android and iOS where available.
Compare implemented screens with their Pen.dev frames and sync design refinements.
Record USA task participant results only when actual users perform them. Fix defects
within scope and publish a requirement/evidence matrix with remaining blockers.
Update progress; next prompt P23.
```

## Prompt 23 — Customer/Company packaging, deployment and release builds

```text
Follow AGENTS.md. Read PROGRESS.md and architecture/platform delivery requirements.
Implement P23 only. Prepare concrete release-ready code/configuration first.

Create Customer and Company Android flavors and iOS schemes/targets/configurations
from the shared RN code, with distinct package/bundle IDs, display names, icons,
audience route filters, deep links, Firebase apps and environment selection. Preserve
server role authorization. Add real development/release scripts and setup docs.
Replace debug release signing with secure environment/secret-driven signing. Configure
HTTPS API, Atlas replica set, worker process, provider secrets, readiness/shutdown,
backup/restore/runbook and CI checks/builds using available hosting credentials.
Produce separately identified signed Android artifacts and iOS archives/TestFlight
candidates when the actual platform/signing access is available. Verify installation,
links and push for both audiences. Record unavailable checks/artifacts as incomplete.
Publishing or deployment follows the user's existing authorization; if final external
publication approval is needed, ask only after a reviewable build/deployment result
is prepared and explain the exact reason. Do not claim public deployment without it.
Update progress with exact artifacts/checks/limitations; next prompt P24.
```

## Prompt 24 — Final documentation, demo and handover

```text
Follow AGENTS.md. Read PROGRESS.md and all implementation evidence. Implement P24 only.

Finalize reproducible local Android/iOS/API/DB setup, actual dependency/version record,
OpenAPI/Postman examples, index/seed commands, deployment/backup/restore runbook,
Customer/Owner/Manager/Admin user guides and a realistic demo walkthrough.
Include editable Pen.dev canvases and their screen coverage in the handover.
Provide deterministic non-destructive development seeds with at least two companies,
both business types, multiple locations/branches, mixed Manager grants and rating
fixtures. Never commit real passwords/keys or overwrite non-seed existing records.
Align the academic report with the final Android+iOS/TypeScript implementation and
actual diagrams/schema choices, preserving its structure and regenerating editable
figures when needed. Document any unmet scope/platform acceptance honestly.
Review all 18 FRs/10 use cases and quality criteria against actual implementation
and evidence. Update PROGRESS.md with exact completed features, test/build results,
artifact locations and outstanding requirements. Mark project complete only when
required outcomes are achieved; otherwise identify the precise remaining work.
```

## Optional follow-up prompts

Inhein zaroorat par use karein; yeh new scope automatically add nahi karte.

**P01–P05 Pen.dev catch-up:**

```text
Follow AGENTS.md and 03-mobile-design.md. Review the existing P01–P05 mobile
source and progress. Build the editable Pen.dev design for existing P02 shared
controls, gallery and Customer/Owner/Manager/Admin shells, and P05 sign-in,
Customer/Owner registration, profile and session states. Review the canvas, then
apply it to the existing React Native UI with real auth, routes and validation.
Run mobile checks and compare with the available Android/iOS preview. Record the
canvas path, coverage and verification in PROGRESS.md. Leave P06 for its own prompt.
```

**Phase status:**

```text
Read AGENTS.md and PROGRESS.md. Actual code/check results se current phase verify
karo. Complete, implemented-but-unverified aur pending items alag batao. Koi feature
sirf progress note ki wajah se complete assume na karo. Next appropriate prompt batao.
```

**Focused UI refinement:**

```text
Follow AGENTS.md and 03-mobile-design.md. Selected screen ka layout, typography,
spacing, imagery, accessibility aur response states pehle Pen.dev mein update karo.
Canvas review ke baad design ko existing React Native screen par apply karo. Existing real
API behavior preserve karo. Required native checks run/record karo aur changed files
aur remaining platform limitations summarize karo. Unrelated screens/features add na karo.
```

**Continue an incomplete phase:**

```text
Read AGENTS.md, PROGRESS.md and the selected phase prompt. Last verified state se
pending work continue karo, existing changes preserve karo, relevant checks complete
karo aur progress update karo. Naya phase automatically start na karo.
```
