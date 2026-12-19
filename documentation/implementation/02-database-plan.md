# Database, authorization and consistency plan

## Baseline and topology

Chapter 3 §3.4 is the conceptual source. Its dictionary defines **20 collections and two embedded values** (`Money`, `MediaRef`); Figure 3-4 shows key relationships, not every collection. P04 implements these schemas and four infrastructure collections; see the [database foundation runbook](09-database-foundation.md). The reachable local DB has only the existing `items` collection with 3 records; preserve it.

Use explicit Mongoose collection names, TypeScript types, runtime input schemas and selected DTO projections. Common persisted fields: `_id`, `createdAt`, `updatedAt`; state changes use expected state/version where concurrent edits matter. UTC timestamps; branch working hours use an explicit IANA timezone.

The preserved MongoDB on 27017 is standalone; P04 now provides a separate persistent transaction-capable development instance on 27018. Before transactional workflows, configure a development replica set without deleting the existing volume/data. Prefer an additional local replica-set service/port and a documented, checked migration of required development data if altering the existing instance would risk it. Record the selected URI in ignored environment configuration, not committed credentials. MongoDB [transaction requirements](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/) exclude standalone servers. Production should use an appropriately configured Atlas replica set; tests use an isolated `MongoMemoryReplSet`.

Readiness must identify a missing transaction capability early. No fallback to several independent writes for a workflow that promises atomic acceptance.

## Relationships

```mermaid
flowchart LR
  Account -->|ownerId| Company
  Account --> Membership[CompanyMembership]
  Company --> Membership
  Membership --> Grant[AccessGrant]
  Company --> Business
  Business --> Branch
  Business --> Service
  Branch --> BS[BranchService]
  Service --> BS
  Customer[Customer account] --> Inquiry
  BS --> Inquiry
  Inquiry --> Message
  Inquiry -->|maximum one| Review
  Company --> Verification[VerificationSubmission]
  Company --> Invitation[ManagerInvitation]
  Inquiry --> Event[PendingEvent]
  Event --> Notification
```

References are not foreign-key enforcement in MongoDB. Application services must prove target existence, type, active state and all company/business/branch relationships. Derive redundant scope IDs from the real target on the server.

## Collections from Chapter 3

| Collection                | Required core data / integrity                                                                                                                                        | Essential index or query support                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `accounts`                | name, normalizedEmail, role, status, credentialHash; public signup only CUSTOMER/OWNER; private projection by default                                                 | Unique `normalizedEmail`                                                                                           |
| `companies`               | ownerId, profile/contact/address, employeeCount integer ≥0, optional public logo/cover, verificationStatus, active                                                    | Unique `ownerId` for planned one-company-per-Owner rule; status/active                                             |
| `verificationSubmissions` | companyId, submittedBy, restricted documents, status, decisionNote/reviewer/timestamps; retain immutable submitted evidence and revisions                             | companyId + submittedAt; status + submittedAt; enforce one pending submission with a suitable partial unique index |
| `businesses`              | companyId, type PLUMBING/ELECTRICAL, name/description, active; Owner setup only after verification                                                                    | Unique `(companyId,type)`                                                                                          |
| `branches`                | companyId/businessId, name/address/contact, countryCode, city/cityKey, serviceAreas/normalized area keys, location, timezone, priceCurrencyCode, workingHours, active | `(countryCode,cityKey,active,businessId)` and service-area lookup informed by query plan                           |
| `services`                | companyId/businessId, compatible optional categoryId, name/description, public image, basePrice, active                                                               | `(companyId,businessId,active,_id)`                                                                                |
| `branchServices`          | companyId/businessId/branchId/serviceId, enabled, optional overridePrice; branch and service must share a business                                                    | Unique `(branchId,serviceId)`; branchId + enabled                                                                  |
| `companyMemberships`      | companyId/accountId, status ACTIVE/REVOKED; Manager accounts only; support company switching when multiple memberships exist                                          | Unique `(companyId,accountId)`; accountId + status                                                                 |
| `accessGrants`            | membershipId/companyId, scope BUSINESS/BRANCH, targetId, nonempty deduplicated allowed actions, active                                                                | Unique `(membershipId,scope,targetId)`; companyId + active                                                         |
| `managerInvitations`      | companyId/invitedBy, normalized invitedEmail, tokenHash, proposedGrants, expiresAt, status and acceptedAt/by; atomic one-time consumption                             | Unique tokenHash; pending invite uniqueness per company/email via partial index; expiry lookup                     |
| `inquiries`               | customerId plus derived companyId/businessId/branchId/serviceId/branchServiceId, requestKey, requestFingerprint, firstMessageId for REST creates; preserve original offering context | Unique `(customerId,requestKey)`; inbox indexes by customer/company/company+business/branch with `createdAt` and `_id` |
| `messages`                | inquiryId/senderId, requestKey/fingerprint, kind TEXT/IMAGE/QUOTATION, validated body/attachments/quotation, server createdAt                                         | Unique `(inquiryId,senderId,requestKey)`; `(inquiryId,createdAt,_id)`                                              |
| `pendingEvents`           | subjectId/companyId/type, status, attempts, availableAt, lockedUntil, lockedBy, lastErrorCode, processedAt; content-safe payload references                           | status + availableAt + lockedUntil                                                                                 |
| `notifications`           | recipientId/eventId/type/targetId, createdAt/readAt, delivery state fields as needed; sanitize preview                                                                | Unique `(recipientId,eventId)`; `(recipientId,createdAt,_id)`                                                      |
| `pushDeliveries`          | notificationId/deviceId, status/outcome, attempts, availableAt, lease, processedAt, safe failure code                                                               | Unique `(notificationId,deviceId)`; status and due/expired lease indexes                                          |
| `reviews`                 | inquiryId, derived customer/company/business/branch/service IDs, stars integer 1–5, text, moderationStatus                                                            | Unique inquiryId; `(companyId,businessId,branchId,moderationStatus,createdAt)`                                     |
| `productListings`         | companyId/businessId, name/description, required public image, optional price, status; informational only                                                             | companyId + businessId + status + `_id`                                                                            |
| `portfolioPosts`          | companyId, scope COMPANY/BUSINESS/BRANCH, targetId, caption, public media, status; targetId=companyId for COMPANY                                                     | companyId + scope + targetId + status + createdAt                                                                  |
| `activityEvents`          | derived companyId, optional business/branch IDs, subject/type, occurredAt, source event identity where applicable; no private message bodies                          | scope + type + occurredAt; dedupe source identity for server-generated inquiry/review events                       |
| `reports`                 | reporterId, targetType/targetId, reason, status, reviewer/decision/timestamps, permitted evidence references                                                          | status + createdAt; targetType + targetId; reporterId + createdAt                                                  |
| `serviceCategories`       | name/normalizedName, businessType, active; only supported types                                                                                                       | Unique `(businessType,normalizedName)`                                                                             |

Compound index order must match real filters/sort; use `explain` on the demo dataset before claiming performance. Add scoped review/analytics indexes only when a query requires them. Deploy index changes explicitly; do not run destructive `syncIndexes()` automatically against existing data.

## Necessary infrastructure extensions

These are implementation additions, not pre-existing report collections.

| Collection            | Purpose                                                                                                                                                 | Constraints                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `authSessions`        | Refresh-token families, device/session identity, hashed token, expiry, rotation/revocation metadata                                                     | Token hash unique; account + status; TTL cleanup on expiry; validity checked in code                             |
| `deviceRegistrations` | Account/session, FCM token, audience, platform, installation identifier, last seen/revoked                                                              | Unique appropriate installation/audience association; prevent stale account association on logout/token rotation |
| `mediaAssets`         | Provider asset reference, uploaderId, company or provisional upload context, purpose, visibility, MIME/size, lifecycle and authorized attachment target | Unique provider reference; owner/lifecycle lookup; server verifies original and derivative access policy         |
| `auditLogs`           | Actor/action/target/scope, prior/new states, timestamp/requestId for verification, grants, account and content moderation                               | actor/target + createdAt; append-only application access; no secrets or chat bodies                              |
| `inquiryReads`            | accountId, inquiryId, messageId and through. The saved message supplies the inquiry and timestamp. Read positions only advance. | Unique `(accountId,inquiryId)` |

Refresh tokens and invite tokens are stored hashed. A TTL index removes expired records eventually; authorization always checks expiry explicitly. Decide retention periods in P03/P04 and record them before enabling cleanup. Do not expire inquiry/message/review history automatically.

## Embedded values and API representation

**Money** stores `{ amount: Decimal128, currencyCode }`. API receives/returns `{ amount: "1200.00", currencyCode: "PKR" }`. Parse decimal strings; reject nonfinite, negative, excessive precision and unsupported currency values. Zero is a legitimate configured amount. Never use a truthy check to detect an override.

Branch has `priceCurrencyCode`. Base price is inherited only when its currency matches that branch. An override must use the branch currency. A branch in another currency must supply a valid override before enabling that service. Do not silently convert or relabel a price. Product prices remain in their explicitly labelled catalogue currency. A quotation has its own explicit amount/currency, estimate text and optional validity note; no payment or booking state.

**MediaRef** stores a server-validated provider asset ID/resource type/visibility, not an arbitrary client URL. `mediaAssets` records prove upload ownership and intended purpose. Public logo/cover/catalogue/portfolio assets and restricted verification/chat assets use different policies. Restricted delivery must protect originals and derivatives, with authorization and short-lived access or authenticated proxying. See [Cloudinary access control](https://cloudinary.com/documentation/control_access_to_media).

**Location** retains latitude/longitude from Chapter 3 with numeric range validation. Normalize country/city/area separately from display strings. Maps use these saved coordinates. If distance/radius search is later selected, store and index GeoJSON `[longitude,latitude]` explicitly; do not label country/city matching as a radius search.

P10 uses four additive active-branch indexes for country, country/city,
country/area, and country/city/area searches. Branches are joined to their
verified active company, active business and compatible enabled offerings
before pagination. See the [public discovery contract](15-public-discovery.md).

**Working hours** use weekday plus validated local open/close intervals and branch timezone; support closed days and overnight intervals explicitly. No appointment slots or scheduling model.

## State machines

| Entity                  | Proposed values / allowed transitions                                                                                                                                |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account                 | ACTIVE, BLOCKED; controlled provisioning/registration determines role; blocked accounts cannot use old sessions                                                      |
| Company verification    | DRAFT → PENDING_REVIEW → VERIFIED / CORRECTION_REQUIRED / REJECTED; CORRECTION_REQUIRED → PENDING_REVIEW; no rejected resubmission without an explicit future policy |
| Verification submission | PENDING_REVIEW → APPROVED / CORRECTION_REQUIRED / REJECTED; retain prior submission and create a revision on corrected resubmission                                  |
| Invitation              | PENDING → ACCEPTED / EXPIRED / REVOKED; terminal states cannot be reused; expiry checked against current UTC time                                                    |
| Membership              | ACTIVE → REVOKED; re-invitation may re-activate the existing unique membership only through a new accepted invitation                                                |
| Pending event           | PENDING → PROCESSING → PROCESSED; transient failure returns to PENDING with backoff; failed attempts eventually retained as FAILED for controlled retry              |
| Review                  | VISIBLE / HIDDEN / REMOVED; only VISIBLE contributes to public ratings                                                                                               |
| Product/post            | ACTIVE / HIDDEN / REMOVED; owner actions and Admin decisions distinguished in audit                                                                                  |
| Report                  | OPEN → UNDER_REVIEW → RESOLVED / DISMISSED; decisions record actor, note and resulting target status                                                                 |
| Media asset             | UPLOADED → ATTACHED; abandoned uploads later eligible for bounded cleanup; revoked/deleted delivery never masquerades as available                                   |

`active` remains separate from verification state. Blocking or deactivating a company immediately removes public discovery/new inquiries without erasing verification history. Rejected applications are terminal in the initial contract. Administrative unblocking does not automatically change verification decisions.

P07 captures the submitted textual profile with each immutable evidence revision. The [company verification contract](12-company-verification.md) documents correction lineage, scoped evidence reuse, review preconditions and the pending-only index.

## Authorization matrix

| Operation                                   | Customer                           | Owner                   | Manager                                              | Admin                                         |
| ------------------------------------------- | ---------------------------------- | ----------------------- | ---------------------------------------------------- | --------------------------------------------- |
| Public discovery/profile                    | Public projection                  | Public projection       | Public projection                                    | Public projection                             |
| Private customer profile                    | Own only                           | —                       | —                                                    | Bounded account moderation DTO only           |
| Company profile and employee count          | —                                  | Own company             | —                                                    | Explicit moderation action, audited           |
| Create business / branch; deactivate branch | —                                  | Own verified company    | —                                                    | Explicit moderation action, audited           |
| Update branch                               | —                                  | Own company             | `BRANCH_UPDATE` at branch or parent business         | Moderation only                               |
| Edit shared services                        | —                                  | Own company             | `CATALOGUE_MANAGE` at business                       | Moderation/category tools only                |
| Enable/price branch service                 | —                                  | Own company             | `BRANCH_SERVICE_MANAGE` at branch or parent business | Moderation only                               |
| Manage products                             | —                                  | Own company             | `PRODUCT_MANAGE` at business                         | Moderation only                               |
| Manage posts                                | —                                  | Own company, all scopes | `POST_MANAGE` at permitted BUSINESS/BRANCH scope     | Moderation only                               |
| Invite/edit/revoke Managers                 | —                                  | Own company             | —                                                    | Account moderation does not impersonate Owner |
| Start inquiry                               | Own identity; valid offering       | —                       | —                                                    | —                                             |
| Read conversation                           | Own inquiry                        | Own company             | `INQUIRY_READ` at branch or parent business          | Related report's bounded evidence             |
| Reply / estimated quotation                 | Customer text/image in own inquiry | Own company             | `INQUIRY_REPLY` plus read access                     | —                                             |
| Submit review                               | Own inquiry; once                  | —                       | —                                                    | —                                             |
| Private feedback list                       | —                                  | Own company             | `REVIEW_READ` at target scope                        | Moderation context                            |
| Companywide analytics                       | —                                  | Own company             | —                                                    | Platform aggregate/admin contract             |
| Full-business analytics                     | —                                  | Own company             | `ANALYTICS_READ` at business                         | Admin contract                                |
| Branch analytics                            | —                                  | Own company             | `ANALYTICS_READ` at branch or parent business        | Admin contract                                |
| Verification decision/categories            | —                                  | —                       | —                                                    | Authorized Admin                              |

### Action registry and inheritance

Allowed Manager actions: `BRANCH_READ`, `BRANCH_UPDATE`, `BRANCH_SERVICE_MANAGE`, `CATALOGUE_MANAGE`, `PRODUCT_MANAGE`, `POST_MANAGE`, `INQUIRY_READ`, `INQUIRY_REPLY`, `REVIEW_READ`, `ANALYTICS_READ`.

- `CATALOGUE_MANAGE` and `PRODUCT_MANAGE` can only exist on BUSINESS grants.
- Branch-target operations may use a matching BRANCH grant or a parent BUSINESS grant with that exact action. A BUSINESS grant intentionally covers that business's current and future branches; show this in the Owner access editor.
- A BRANCH grant never travels upward to private business/company aggregates or shared catalogue writes. Multiple branch grants do not combine into a full-business grant.
- BUSINESS `POST_MANAGE` permits business posts and its child branch posts. BRANCH `POST_MANAGE` permits only that branch. COMPANY posts remain Owner-only.
- The [P19 publication contract](23-products-and-portfolio.md) records exact media scopes, separate publication/moderation fields and retention after removal.
- Write actions require corresponding minimum read access (`BRANCH_READ`, or `INQUIRY_READ` for reply). Validate dependent permissions when saving grants and show them in the editor; do not infer unrelated actions at request time.
- Minimal parent names/IDs needed to display an assigned branch are a scoped DTO, not full private parent access.
- Account must be active, company active, membership active and grant active at operation time. Operational writes also enforce the verification requirements of the operation. Existing-history access is distinct from new-offering eligibility.
- Owner is proven from `companies.ownerId`, not from a client-selected company ID or role claim alone. Manager membership is proven for the requested company. Admin status never creates a global private-chat read permission.

The [P09 access contract](14-manager-access.md) records the implemented invitation
and membership endpoints and how private catalogue and media routes apply these rules.

### Invitation acceptance

Owner issues an expiring cryptographically random token and receives the shareable link once. Store its hash, normalized intended email and validated proposed grants. New Managers enroll through the invite-specific flow; an existing account must have matching normalized email and a compatible role. Reject role conflicts; do not automatically change account roles. Invite possession and intended-email enrollment are part of the acceptance proof; no public endpoint lists raw invite links/tokens.

In one transaction: check pending/expiry and actor/email → revalidate current company/targets/actions → activate/update membership and initial grants → mark accepted → persist audit/event. Expired/revoked/replayed/concurrently accepted invites must not create extra grants. Expired PENDING invitations must be transitioned before reissuing against a pending-only unique constraint.

### Revocation

Save membership/grant state first; next protected request reads current authorization. Re-evaluate active socket rooms and notification recipients. Mobile leaves rooms, removes scoped cache and returns to an allowed destination. Outbox processing must not notify a formerly authorized Manager about new private content. Session revocation/account blocking also invalidates current protected operations.

## Atomic inquiries and idempotency

1. Validate authenticated Customer, branch-service context, current verification/availability, first nonempty text and owned/restricted attachment references.
2. Canonicalize logical payload and compute fingerprint. Stable requestKey belongs to the customer's logical submission. Required schema/index creation happens before transactional writes.
3. On an existing key, verify current access and matching fingerprint; return saved result. Different payload → stable `409 IDEMPOTENCY_CONFLICT`.
4. In one Mongoose transaction/session, recheck target eligibility, create inquiry, first message and pending event, and attach media metadata as needed. Keep DB operations sequential. Mongoose's [transaction guide](https://mongoosejs.com/docs/transactions.html) documents session helpers and transaction constraints.
5. Commit before success response, socket update or push. Handle a concurrent unique-key winner by reading and comparing the persisted result; do not expose it as a random 500.
6. If the request times out after commit, a retry with the same key returns that same accepted record. An idempotency retry cannot create a second first message/event.

Later message writes use `(inquiryId,senderId,requestKey)` and the same fingerprint/race rules. Message + pending event + media association commit together. For TEXT require body; IMAGE requires validated image and appropriate caption policy; QUOTATION requires company-side permission and validated structured estimate.

Use stable cursor pagination on `(createdAt,_id)` for the REST inbox and message
history, with a maximum page size of 50. Notification history uses the same key
order with a maximum page size of 100 and a bounded scan through records whose
destinations may have become inaccessible.
REST/message DTO IDs are strings, timestamps ISO UTC and amounts decimal
strings. See the [P14 REST contract](19-inquiries-and-messages.md).

## Events, notifications and recovery

- Atomically claim available events with a worker lease. Store attempts/next availability and safe failure code. A crashed worker's expired lease is reclaimable.
- Resolve **current** permitted recipients when processing. Upsert notification by `(recipientId,eventId)` so retries do not create duplicate history.
- Track push attempt/success separately from in-app creation; existing notification records must not suppress a needed retry after a crash. Use bounded retry/backoff and deduplication identifiers. External push delivery cannot be promised exactly once.
- Private push payloads contain minimal safe preview/target IDs; opening the destination rechecks access. Device tokens are bound to current account/session/audience and removed or rebound on logout/rotation.
- Store messages before socket emission. Client merges by saved ID and fetches after its last cursor on reconnect/foreground; no assumption that every transient event arrives.

## Reviews, analytics and deletion

Review eligibility = authenticated Customer owns inquiry and no prior review; require stars 1–5 and nonempty written feedback. No completed-job state exists. Derive scope from inquiry; protect the unique index under concurrency.

`average = sum(eligible review stars) / eligible review count`. Example: one branch has one 5-star review; another has nine 1-star reviews. Company rating is **1.4**, not 3.0. Empty eligible set returns `{ average: null, count: 0 }`. Hide/remove decisions immediately affect public aggregate results. Start with source aggregation; introduce cached totals only with consistent update/reconciliation tests.

P18 uses source aggregation and scoped newest-first review indexes. The
[review and feedback contract](22-reviews-and-ratings.md) documents canonical
replays, historical eligibility and current visibility for public and private lists.

P20 counts successful public detail requests as views. Inquiry and review activity
events are recorded transactionally and deduplicated by source event and subject.
Dashboard inquiry and feedback totals use the canonical records. All historical
metrics apply scope and date bounds before grouping. [Analytics contract](24-scoped-analytics.md)

Soft-deactivate branches/services and preserve reference/context for accepted history. Store a minimal immutable display snapshot with inquiry if profile renames would otherwise make past context misleading. Removed public media/content is excluded from discovery; report evidence and retention policy remain explicit. Test/seed cleanup touches only a declared disposable database or seed namespace, never arbitrary existing records.

## Database verification gate

- Unique normalized email, owner company, business type, membership/grant, branch-service, inquiry/message request key and review invariants.
- Cross-company references and incompatible branch/service/business/category/media references rejected.
- Replica-set transaction failure leaves no partial inquiry/message/event/grant acceptance.
- 20 sequential and concurrent retries produce one logical record; changed payload rejects.
- Current grants, account blocks, private media and scoped aggregates behave correctly after revocation.
- Rating arithmetic uses individual source reviews; hidden and no-review cases correct.
- Existing `items` collection remains intact; schema/index operations never require a data reset.

## P04 resolved contracts

One company per Owner is enforced by the database; parents/history are immutable.
Grant action/read dependencies and business-to-branch inheritance, two-decimal
currency policy/overrides, timezone/overnight hours, state graphs and session-only
30-day post-expiry retention are implemented and specified in the
[P04 runbook](09-database-foundation.md). No automatic history cleanup is enabled.
The broader workflow verification gate above remains owned by its feature phases;
P04 does not claim authentication, retry-result recovery, provider delivery or rating APIs.
