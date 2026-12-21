# Servoryx — complete implementation plan

## Outcome and scope

Scope update, 21 December 2026: Portfolio was removed at the user’s request. The academic chapters are unchanged; FR-10 is excluded from this release.

Customer apni location par verified Plumbing/Electrical company ki relevant branch aur enabled service select karega, inquiry/chat mein estimate discuss karega aur inquiry par feedback de sakega. Owner company aur operations manage karega. Manager exact granted scope mein kaam karega. Admin verification aur moderation mobile module se karega.

Delivery: **Android + iOS**, shared TypeScript React Native code, Express REST API, Socket.IO, transaction-capable MongoDB, public/restricted media, push aur maps. Planning assumptions [review](00-project-review.md) mein recorded hain.

| Included                                                                                     | Release boundary                                                      |
| -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Customer/Owner signup, invited Manager enrollment, controlled Admin access, secure sessions  | No public Admin or Manager self-registration                          |
| Company verification, two business types, multiple branches, hours, coverage, employee count | No employee accounts, payroll, staff assignment or live tracking      |
| Central business service catalogue, branch enablement and prices                             | No formal booking, scheduling, job acceptance or completion lifecycle |
| Search/list/map, profiles, informational products                                 | No cart, checkout, product orders or online payments                  |
| Branch-service inquiry, text/images, estimated quotations, notifications                     | No video calls or AI recommendations                                  |
| Inquiry reviews, correct aggregate ratings, scoped analytics                                 | No revenue or completed-job metrics invented from inquiries           |
| Mobile Admin verification, reports, categories, account/content moderation                   | No separate Admin web dashboard                                       |

## System shape

```mermaid
flowchart TB
  subgraph Shared[Shared React Native TypeScript code]
    Customer[Customer audience: Android and iOS]
    Company[Company audience: Owner and Manager]
    Admin[Authorized Admin module in Company audience]
    UI[Design system, API client, session and query cache]
    Customer --> UI
    Company --> UI
    Admin --> UI
  end
  UI --> REST[Express REST API and access service]
  UI <--> Socket[Authorized Socket.IO gateway]
  REST --> Services[Application services]
  Socket --> Services
  Services --> DB[(MongoDB replica set / Atlas)]
  Services --> Media[Cloudinary public and restricted assets]
  DB --> Worker[Pending-event worker]
  Worker --> History[In-app notification history]
  Worker --> Push[Firebase Admin / FCM and APNs]
```

- **One modular backend.** Account/access, company/verification, businesses/branches/catalogue, discovery, inquiries/messages, media, notifications, reviews, products, analytics and moderation modules.
- **One mobile repository, two installable audiences.** Customer build contains customer registration/discovery/inquiries. Company build contains Owner registration, Manager invite acceptance and role-protected Owner/Manager/Admin navigation. Four release artifacts: Customer Android, Company Android, Customer iOS, Company iOS.
- **Shared code, isolated sessions.** App audience does not grant a role. The server authenticates and authorizes. Native package/bundle IDs, deep links, Firebase apps, push registrations and branding distinguish installed audiences.
- **Mobile data flow.** Screen → typed query/mutation hook → API service → validated DTO. TanStack Query holds server state; Zustand holds local session metadata/selected scope; Keychain/Keystore holds credentials. Do not persist private data by default.
- **API data flow.** Route → authentication → runtime validation → service/access policy → scoped repository → DTO. External providers sit behind adapters.
- **Reliable writes.** REST is the authoritative message write path. Socket.IO forwards committed records and invalidates/resyncs history; it is not a separate persistence implementation. Its default delivery is at most once, so clients recover from stored history. [Socket.IO delivery guarantees](https://socket.io/docs/v4/delivery-guarantees/)
- **Operations.** Local replica-set MongoDB for development, isolated replica-set DB for tests, Atlas for hosted deployment. One pending-event worker initially; no Redis dependency until demonstrated scale requires it.

## Proposed source organization

Create these incrementally in the selected phases; empty placeholder modules are not a deliverable.

```text
servoryx-api/src/
  configs/                 # validated env, DB and OpenAPI composition
  modules/
    auth/ accounts/ access/ companies/ verification/
    businesses/ branches/ catalogues/ discovery/
    inquiries/ messages/ media/ notifications/
    reviews/ products/ analytics/ moderation/
  shared/                  # errors, middleware, DTO helpers, pagination
  integrations/            # Cloudinary, Firebase adapters
  realtime/                # authenticated socket gateway
  workers/                 # pending event processor
  scripts/                 # controlled admin/seed/index commands
  app.ts
  server.ts
servoryx-api/tests/         # unit, isolated DB and API integration tests

servoryx-mobile/src/
  app/                     # providers, app-audience gate, typed navigation
  theme/                   # semantic tokens and type scale
  components/              # reusable controls and layouts
  features/
    auth/ discovery/ profiles/ inquiries/ notifications/
    company/ branches/ catalogues/ managers/
    reviews/ products/ analytics/ admin/
  services/                # API, secure storage, socket, push
  config/                  # public API origin and audience config
  assets/                  # local brand assets and licensed media
  development/             # isolated component gallery and fixtures
```

## Implementation phases

Each phase has its full execution prompt in [05-step-by-step-prompts.md](05-step-by-step-prompts.md). A future prompt authorizes that phase's required installs and configuration.

Phases that change mobile UI start with editable [Pen.dev frames](../design/servoryx-mobile-ui.pen). Review the frames and their states before React Native implementation, then compare the available native preview against the canvas. Follow the [mobile design workflow](03-mobile-design.md#pen-dev-design-workflow).

| Prompt | Deliverable                                                                              | Depends on         | Completion evidence                                                                   |
| ------ | ---------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------- |
| P01    | Preserve scaffold; validate runtime/native toolchain; working development instructions   | Planning pack      | Baseline commands/results and platform gaps recorded; no invented checks              |
| P02    | Tokens, reusable UI gallery, typed audience/role navigation shells                       | P01                | Core controls render; safe-area/keyboard/accessibility behavior checked               |
| P03    | API configuration, errors, validation, pagination, OpenAPI conventions, health/readiness | P01                | HTTP/error/config contract checks; current smoke endpoints preserved                  |
| P04    | Replica-set setup, domain schemas, indexes and DB test infrastructure                    | P03                | Rollback smoke test and index constraints on an isolated DB                           |
| P05    | Registration/login/session rotation/profile APIs and mobile auth                         | P02, P04           | Real login/logout; wrong credentials/role/status and refresh replay tested            |
| P06    | Authorized public/restricted upload and delivery integration                             | P05                | Upload limits/ownership/private access tested; provider check recorded separately     |
| P07    | Company draft/submission/corrections/Admin verification APIs                             | P06                | Valid state transitions; unverified companies remain undiscoverable                   |
| P08    | Businesses, branches, catalogue, branch availability/prices APIs                         | P07                | Type uniqueness, parent integrity and currency/price rules verified                   |
| P09    | Manager invitations, acceptance, scope/action policy, revocation APIs                    | P05, P08           | Intended email, expiry, replay, cross-company and revoked requests tested             |
| P10    | Public discovery/profile/map-data APIs                                                   | P08, P09           | Indexed location filters, paging, visibility and public DTO checks                    |
| P11    | Customer discovery, map and profile mobile experience                                    | P02, P05, P10      | Real API browsing, location denied/map unavailable/empty results handled              |
| P12    | Owner company/verification/business/branch/catalogue mobile tools                        | P02, P07, P08      | Real forms/uploads and branch prices; draft/correction states usable                  |
| P13    | Owner Manager-access editor and Manager workspace                                        | P09, P12           | Granular grants; multi-scope navigation; revoked-cache cleanup checked                |
| P14    | Atomic inquiry, persisted message and quotation REST APIs                                | P06, P09, P10      | Transaction rollback, 20 retries, changed-key payload and unauthorized history tested |
| P15    | Customer/company inquiry inbox, composer, chat and quotation mobile UI                   | P11, P13, P14      | End-to-end conversation over REST, explicit send states and retry deduplication       |
| P16    | Authorized Socket.IO updates and reconnect/resync                                        | P15                | Two-client delivery after persistence; revoked room access removed                    |
| P17    | Pending-event worker, in-app history, device registration and push                       | P16                | Duplicate worker/restart behavior; push denied/failure preserves history              |
| P18    | Inquiry reviews, public feedback and aggregate ratings                                   | P15, P17           | One review per inquiry; weighted source-average and moderation exclusion tests        |
| P19    | Informational products APIs/mobile                                  | P06, P09, P12      | Required media, business permissions and public visibility             |
| P20    | Scoped activity collection and analytics APIs/mobile                                     | P18, P19           | Scope-safe counts/aggregates; correct no-data/currency states                         |
| P21    | Complete Admin mobile queues, reports, categories and moderation                         | P07, P18, P19, P20 | Report-bound private access; decisions/audit and rating recalculation verified        |
| P22    | End-to-end robustness, accessibility, performance and security acceptance                | P21                | Chapter 2 matrix plus Android/iOS evidence; unresolved failures recorded              |
| P23    | Two app audiences, release configuration, hosted deployment and build artifacts          | P22                | Distinct IDs/links/push; signed builds where credentials/hardware available           |
| P24    | Final docs, demo data, user guides, report alignment and handover                        | P23                | Reproducible setup, completed traceability, exact artifact/evidence inventory         |

P03 can technically follow P01 independently of P02, but the user-facing prompt sequence remains 01→24. No parallel agents are required by this plan.

## Milestones and effort

| Milestone               | Phases  | Demo outcome                                                             | Indicative effort |
| ----------------------- | ------- | ------------------------------------------------------------------------ | ----------------- |
| Foundation              | P01–P06 | Real sign-in, design system, protected media, transaction-ready DB       | 2–3 weeks         |
| Marketplace setup       | P07–P13 | Verified companies, branches, services, discovery and Manager delegation | 3–4 weeks         |
| Communication           | P14–P17 | Real inquiry, reliable chat, live updates and notification history       | 2–3 weeks         |
| Complete product        | P18–P21 | Feedback, products, analytics and Admin workflows              | 2–3 weeks         |
| Validation and delivery | P22–P24 | Measured acceptance, Android/iOS release artifacts and handover          | 2–3 weeks         |

Approximately **11–16 weeks of focused development**, subject to feedback, devices, credentials and native compatibility. This is an estimate, not a promise or a scheduled automation. The report's original 16-week outline remains historical context.

## Requirement traceability

| Requirement                                   | Primary implementation phases |
| --------------------------------------------- | ----------------------------- |
| FR-01 account/profile                         | P05                           |
| FR-02 isolation and Manager permissions       | P04, P05, P09, P13, P16       |
| FR-03 company documents                       | P06, P07, P12                 |
| FR-04 verification                            | P07, P12, P21                 |
| FR-05 business profiles                       | P08, P12                      |
| FR-06 company profile/employee count          | P07, P12                      |
| FR-07 branches                                | P08, P12, P13                 |
| FR-08 catalogue/branch availability and price | P08, P12, P13                 |
| FR-09 product/material information            | P19                           |
| FR-10 portfolio/posts (removed 21 December 2026) | Outside the current release |
| FR-11 search/map                              | P10, P11                      |
| FR-12 public exploration                      | P10, P11, P18, P19            |
| FR-13 inquiry creation                        | P14, P15                      |
| FR-14 communication/quotations                | P14, P15, P16                 |
| FR-15 alerts/history                          | P17                           |
| FR-16 reviews/ratings                         | P18, P21                      |
| FR-17 scoped analytics                        | P20                           |
| FR-18 Admin/reporting                         | P07, P21                      |

## Acceptance and delivery evidence

- **Reliability:** same logical inquiry/message submitted 20 times produces one accepted record; changed payload with reused key conflicts; failed uploads remain visibly failed; old history survives deactivation; permission revocation applies to the next protected operation.
- **Security:** two companies and two customers prove isolation; branch-only Manager cannot edit shared catalogue or access businesswide analytics; invitation replay/expiry fail; private media and report-specific Admin access are checked.
- **Ratings:** unequal review counts demonstrate correct business/company averages; hidden reviews excluded; empty set shown as unrated.
- **Performance:** Chapter 2 PER-01–04 measured on a recorded dataset/device/network. Search/profile/catalogue: at least 95/100 under 2 seconds at 20 concurrent users. Inquiry/message: at least 95/100 under 3 seconds excluding media upload. Analytics: at least 19/20 under 3 seconds. All 20 protected sample requests correct and under 2 seconds.
- **Usability:** Chapter 2's five-user tasks and timings evaluated where test users are available; record actual participant results. Large text, touch targets, keyboard, safe areas, TalkBack/VoiceOver, reduced motion and denied permissions checked per platform.
- **Artifacts:** documented API/OpenAPI/Postman, DB/index/seed commands, Customer/Company Android builds and iOS archives/TestFlight candidates, hosted API/worker configuration, setup/deployment/user guides and recorded remaining limitations.

## External inputs and truthful completion

AI handles code and required package installation during each implementation phase. External inputs include a Mac/Xcode runner for iOS, Apple signing/APNs access, Android release signing, Firebase project configuration, Cloudinary credentials, map-provider key if selected, and hosting/Atlas access for live deployment. Prepare provider adapters and local verification before asking for unavailable values. Never embed credentials in planning documents or call an unconfigured provider integrated.

The app remains usable with a branch list if maps fail and with stored messages/history if push fails. Final iOS/release claims require real native evidence; Linux TypeScript checks cannot replace them.
