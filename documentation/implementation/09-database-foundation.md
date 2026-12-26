# P04 — database foundation

Implemented on **12 December 2026** using the existing Mongoose **9.13.4**, MongoDB
Node driver **7.9.1**, MongoMemoryServer **11.5.0**, Node **26.15.0**, npm **11.21.3**
and TypeScript **5.9.3**. No npm dependency or lockfile version was upgraded.
This phase supplies validated persistence and development/test infrastructure;
it adds no authentication, invitation, inquiry or moderation HTTP workflow.

## Preserve the existing server

The existing `127.0.0.1:27017/servoryx_local` remains MongoDB **9.0.8 standalone**,
with **3 items** and `_id_` index. Read-only metadata/count/index checks and a
private data/index digest comparison passed. No document values or credentials
were printed, and no data was migrated, dropped or reset. The existing Compose
file and declared `servoryx-mongo-data` volume were left unchanged.

Docker socket access is still denied and `/var/lib/docker` is inaccessible to
this user. The running image, actual mount/volume mapping and storage ownership
could not be verified. Do not infer them from Compose or change permissions,
replace the container or convert that standalone to make readiness pass.

## Separate persistent development replica set

From `servoryx-api`:

```bash
npm run db:dev
npm run db:indexes
npm run db:verify
npm run db:status
npm run dev:replica
```

- `db:dev` downloads/MD5-checks the pinned MongoDB **8.2.11** binary through the
  already installed MongoMemoryServer downloader, then runs a persistent,
  user-owned single-member WiredTiger replica set. It does not use the ephemeral
  test-server lifecycle for development data.
- Public URI: `mongodb://127.0.0.1:27018/servoryx_dev?replicaSet=servoryx-rs`.
  Set name: `servoryx-rs`; member: `127.0.0.1:27018`; bind: loopback only.
- Data: `~/.local/share/servoryx/mongo-rs/data`; owner/version marker, PID, startup
  lock and diagnostic log are in its parent directory. The binary cache is
  `~/.cache/mongodb-binaries` on this host. Existing data directories without the
  expected marker are refused. Binary/version mismatches fail before starting
  an engine on persistent data. No automatic version/data upgrade is performed.
- `db:dev` is idempotent. It initializes only an uninitialized owned instance and
  otherwise validates the existing set/member configuration. It does not
  reconfigure a replica set. The startup lock prevents concurrent startup races;
  a stale lock after an OS/process crash requires checking the recorded process
  before removing that lock file only, never the data directory.
- `db:status`/`db:stop` verify server-reported PID, data path and replica name
  against the local marker/PID before acting. Unknown listeners are refused.
  `db:stop` sends SIGTERM and waits; it never forcibly kills or removes data.
  `npm run db:dev` restarts the same persistent data. Stop/start and repeated
  start were actually checked.
- `db:indexes` has a fixed separate local development URI. It creates the 24
  named collections and additive indexes explicitly and idempotently. It never
  loads `.env` to select an arbitrary target, calls `syncIndexes`, drops a
  conflicting index or clears a collection. Resolve any conflict explicitly.
- `db:verify` first checks ownership, then uses its own random
  `servoryx_probe_<uuid>` database on 27018. It verifies real two-collection
  rollback and commit, then drops only that exact owned disposable database.
  It never cleans `servoryx_dev` or `servoryx_local`.
- `dev:replica` starts the existing tsx API watcher with the replica URI supplied
  in the child environment. Existing ignored `.env` and all other settings are
  preserved. A new `.env.example` uses this URI; existing `.env` files are never
  overwritten. Ordinary `npm run dev` still honors an existing `.env`; the P03
  no-env fallback intentionally remains the legacy URI for compatibility.

This is a localhost, unauthenticated development service, not a production
replica deployment or high-availability claim. Production requires a secured,
properly operated replica set/Atlas. Starting it does not auto-start the API. The existing IDE API listener on 3000
was preserved; to run a second API use `PORT=3100 npm run dev:replica` and point
that client at 3100.
The final task leaves this development MongoDB running; API smoke listeners exit.

### Linux runtime libraries installed here

Host Ubuntu **26.10 x86_64** has `libssl.so.4`/`libcrypto.so.4`, while the selected
Ubuntu 24.04 MongoDB build needs OpenSSL 3. The first binary/test attempt failed
with missing `libssl.so.3`; no test pass was claimed for that attempt.

The configured Ubuntu repository provides the compatibility package:

```bash
mkdir -p /tmp/servoryx-mongo-libs
cd /tmp/servoryx-mongo-libs
apt-get download libssl3t64=3.5.5-1ubuntu6
mkdir -p "$HOME/.local/share/servoryx/mongo-libs"
dpkg-deb --extract libssl3t64_3.5.5-1ubuntu6_amd64.deb \
  "$HOME/.local/share/servoryx/mongo-libs"
```

Actual package: **libssl3t64 3.5.5-1ubuntu6 amd64**, **2,367,396 bytes**, downloaded
through apt's configured package metadata; SHA-256 fingerprint:
`71f74ab6d249f0e95c62783178fefe8b000fdf30760cad092d9d3bde191acb8e`.
It was extracted only; no system package, linker configuration, shell profile,
root permission or global library environment was changed. Do not symlink
OpenSSL 4 to an OpenSSL 3 SONAME.

`scripts/mongo-spawn-environment.ts` supplies that optional library directory
only to MongoDB child processes on Linux x64. On a host already providing the
required native libraries, the extraction is unnecessary. Windows/macOS select
their own downloader binaries; those host variants were not executed here.
MongoDB's downloaded 8.2.11 archive was **122.7 MiB**; downloader MD5 passed;
cached executable MD5 `8f20a69afd078f0c5040752031796c05` and `mongod --version`
reported 8.2.11. Package/binary compatibility is runtime evidence on this Linux
host, not a claim of official Ubuntu 26.10 server certification.

## API, readiness and device networking

After `npm run dev:replica`:

```bash
curl -i http://127.0.0.1:3000/api/v1/health
curl -i http://127.0.0.1:3000/api/v1/ready
```

Readiness should return **200** with writable transaction-capable 27018. The
same API pointed at the preserved standalone returns **503** with
`TRANSACTIONS_REQUIRED`; health/smoke/docs remain usable. Both cases were checked
with separately spawned compiled API processes, not an assumed running IDE API.
The topology probe is distinct from `db:verify`'s actual commit/rollback evidence.

The installed driver deprecates/no-ops `timeoutMS`; P04 replaces P03's hello
option with a supported two-second abort signal. Connection/socket selection
limits remain bounded. No package upgrade was required.

Devices connect to the **API port 3000**, never directly to MongoDB. Emulator:
`http://10.0.2.2:3000`; USB: `adb reverse tcp:3000 tcp:3000`; LAN: reachable host
API address. Metro 8081 is separate. The API runs on the host and uses loopback
MongoDB port 27018. A containerized API would need a deliberately configured
reachable advertised MongoDB hostname; `127.0.0.1` inside that container is not
this host. This phase does not claim container networking or API/device runtime
verification. [Existing native/network setup](06-local-setup.md) remains intact.

## Persistence API and contracts

`createModels(connection)` in `src/shared/persistence/models.ts` registers typed
models on exactly the supplied connection with explicit collection names.
Importing it opens no connection. Module definitions live in `src/modules/`;
Money, MediaRef, normalization, grant and working-hour schemas are shared.
Mongoose required/enumerated/range fields and strict Zod record validation run
on asynchronous document validation/save. Unknown fields are rejected. Stored
records have ObjectIds, UTC Dates, timestamps, `__v` and optimistic concurrency.
These are server persistence schemas, not client request DTOs; Mongoose casting
is not a replacement for each future route's strict raw-input validation.

| Chapter 3 collection | Enforced foundation / principal indexes |
| --- | --- |
| accounts | Four roles; ACTIVE/BLOCKED; normalized email unique; credentialHash private/default-excluded |
| companies | Owner reference must have OWNER role; one company per Owner, including inactive companies; employeeCount integer ≥0; profile/contact/address; public image references |
| verificationSubmissions | Owner submitter, restricted registered documents, immutable evidence, decision Admin/time/note; one PENDING_REVIEW per company, historical revisions retained |
| businesses | Company reference; supported type; unique company/type; new offering setup requires active verified company |
| branches | Derived company from business; contacts/location, normalized city/areas, timezone/currency/weekly hours; country/city/active/business and area indexes |
| services | Derived company/business; category type compatibility; registered public image; required Decimal128 base price; catalogue scope index |
| branchServices | Same-business branch/service; derived scope; unique pair; enabled-price/currency validation; branch/enabled index |
| companyMemberships | MANAGER account and real company; unique company/account; account/status index |
| accessGrants | Membership-derived company, same-company BUSINESS/BRANCH target; validated dependent actions; unique membership/scope/target |
| managerInvitations | Company Owner inviter, normalized intended email, private unique tokenHash, scoped proposed grants, expiry and acceptance metadata; pending company/email unique |
| inquiries | CUSTOMER and real enabled offering; full scope and immutable display/price snapshot derived from parents; unique customer/requestKey; scoped history indexes |
| messages | Existing inquiry/related sender, UUID key/fingerprint, TEXT/IMAGE/QUOTATION constraints, restricted owned images, company-side quotations; unique inquiry/sender/key and history ordering |
| pendingEvents | Typed subject/derived company; lease/attempt/availability/processed fields; status/availability/lease index; no private free-form payload |
| notifications | Existing recipient/event, matching type/derived target; unique recipient/event; history index; push state separate from history |
| reviews | Inquiry-derived Customer/scope; stars integer 1–5, required feedback; one per inquiry; scoped moderation/date index |
| productListings | Business-derived company; registered public image; optional money; informational status and scoped index; no order/payment fields |
| activityEvents | Derived target scope; typed events/dates; source event dedup for authoritative events; no private bodies; append-only model access |
| reports | Existing typed target/reporter; Admin decision metadata; bounded related message evidence; status/target/reporter indexes |
| serviceCategories | Supported business type; derived normalized name; unique type/name |

| Infrastructure collection | Enforced foundation / retention |
| --- | --- |
| authSessions | Private unique tokenHash, account/family/installation, rotation/revocation state; replacement same account/family/installation; rotation history retained on revocation |
| deviceRegistrations | Account/session/installation/audience binding, Android/iOS; unique installation/audience and push token; token private/default-excluded; no TTL |
| mediaAssets | Unique CLOUDINARY provider asset_id, uploader/company/context/purpose/MIME/size/lifecycle; attachment resolves to actual target/reference; no arbitrary URL storage or TTL |
| auditLogs | Actor/action/typed target and derived scope, closed state codes/requestId; append-only; no private free-form payload or TTL |

### Decisions now fixed

- **Owner cardinality:** maximum one company per OWNER account, globally unique
  ownerId. Company owner and account role cannot be reassigned through generic
  saves. A company has at most one business of each supported type; parent IDs,
  accepted offering history, message content/keys and verification evidence are
  immutable. Existing offerings are deactivated, not hard-deleted.
- **Scope inheritance:** a BUSINESS grant covers current/future child branches
  for that exact allowed action. A BRANCH grant never grants upward catalogue or
  whole-business analytics access. CATALOGUE_MANAGE/PRODUCT_MANAGE require
  BUSINESS targets. All non-reply write actions require BRANCH_READ;
  INQUIRY_REPLY requires INQUIRY_READ. Duplicate actions/targets are rejected.
  `matchesGrantScope` is structural matching only, not an authorization service.
- **Currency:** PKR/USD/GBP/EUR/AED/SAR, canonical nonnegative decimal strings with
  two fraction digits and at most 12 integer digits, persisted as Decimal128.
  No float math/conversion. Zero override is valid. An enabled branch-service
  must have a matching base currency or an explicit matching branch override.
  Currency edits revalidate affected enabled links using sequential cursors;
  invalid edits fail. Disabled links may wait for a required override.
- **Timezone/hours:** explicit runtime-validated timezone (including UTC/IANA
  aliases); weekday 0=Monday, 6=Sunday, seven distinct entries, empty intervals
  for closed days, at most three intervals/day, HH:mm local wall time and an
  explicit overnight flag. Overlaps including Sunday→Monday are rejected.
  This is business opening information, not appointment slots.
- **Media:** embedded refs use registered opaque provider `asset_id` (ASCII
  letters/digits/underscore/hyphen), resourceType image/raw and visibility.
  Public images and restricted verification/chat assets are distinct purposes.
  Provisional upload context binds to its actual company once at attachment and
  cannot be reassigned. Ownership/company/purpose/reference checks are storage integrity; provider
  attestation, signed/restricted delivery, grants and upload enforcement remain
  P06. A restricted chat image cannot be reused across conversations.
- **Retention:** authSessions expiresAt is an authorization deadline, not a
  deletion deadline. Only `purgeAt` has TTL, at least **30 days after expiresAt**
  to retain rotation/replay evidence. No inquiry/message/review/invite/audit/
  notification/device/media/history TTL or background cleanup is enabled.
  TTL is asynchronous; P05 must always enforce actual expiry/status on access.

### States and write boundaries

The allowed graphs are explicit in `src/shared/persistence/states.ts`:
company DRAFT→PENDING_REVIEW→VERIFIED/CORRECTION_REQUIRED/REJECTED, corrections
may resubmit, and rejection/verification are terminal decisions in this release;
`active` remains independent for deactivation. Submissions preserve each terminal
revision. Invites PENDING→ACCEPTED/EXPIRED/REVOKED; terminal invites do not reopen.
Membership ACTIVE↔REVOKED supports a later deliberate re-invitation. Events
PENDING→PROCESSING→PENDING/PROCESSED/FAILED; FAILED may retry to PENDING. Content
may hide/restore, but REMOVED is terminal. Reports OPEN→UNDER_REVIEW→RESOLVED/
DISMISSED. Sessions ACTIVE→ROTATED/REVOKED, ROTATED→REVOKED with retained lineage.
Media UPLOADED→ATTACHED/REVOKED, ATTACHED→REVOKED. New records must use initial
states; stale saves fail version CAS and map to 409 CONFLICT.

Use validated document `save({session})` and sequential `inTransaction` operations.
Query updates/replacements, insertMany/bulkWrite and hard deletion are blocked
at model middleware so they cannot skip whole-document/ref/state/version checks.
Raw collection access remains an administrative escape hatch, not a public
persistence API; MongoDB references are not foreign keys. Future reviewed atomic
repositories (for example P17 leasing) must deliberately preserve these invariants.
Do not pass arbitrary request objects or use raw collection writes in controllers.
The Admin moderation service can permanently delete an unused service category.
It checks all service references and writes the audit in the same transaction.
New category assignments update the category in their transaction so concurrent
deletion and assignment cannot both commit.

Model checks do not authenticate users or implement full workflow acceptance.
P05/P07/P09/P14 must enforce current account/membership/grant status, derive actors
from sessions, apply operation-specific availability, and atomically couple the
appropriate records/states. Inquiry header models alone do not guarantee a first
message/event or return a deduplicated response. P04 tests prove DB uniqueness and
rollback; P14 must compare fingerprints and recover retry winners. No rating
aggregation, pending-event worker, private moderation read or provider integration
is implemented in this phase.

## Verification

```bash
npm run typecheck
npm run test:types
npm test
npm run test:db
npm run build
npm run openapi:validate
```

The DB suite owns a fresh single-member MongoMemoryReplSet process/path/random
port and `servoryx_test_<uuid>` database. It never accepts a URI from `.env` or
reuses `servoryx_dev`/`servoryx_local`; cleanup asserts ownership before touching
only that disposable database, closes the connection and stops/removes its own
test instance. Binary failures fail tests, not skip them. `npm test` includes the
existing 25 API checks plus 16 DB cases. Fixtures stay under `tests/database/`.

DB evidence covers actual index uniqueness, 20 concurrent inquiry-key races,
changed-key payload collision, cross-company/business/category/media references,
scoped grants, money/currency edits, normalized names, timezone/overnight hours,
initial/terminal states, private fields, session/device binding, report evidence,
append-only history, stale versions, query/bulk bypasses and multi-record rollback/
commit. No query performance benchmark, full idempotent workflow, live provider,
production topology or mobile integration is claimed. Seed script targets remain
absent and were not run. [Progress](PROGRESS.md) records final exact outcomes.

Official references checked alongside installed source:
[MongoDB development replica sets](https://www.mongodb.com/docs/manual/tutorial/deploy-replica-set-for-testing/),
[Mongoose validation](https://mongoosejs.com/docs/validation.html),
[Mongoose transactions](https://mongoosejs.com/docs/transactions.html),
[MongoMemoryServer setup](https://typegoose.github.io/mongodb-memory-server/docs/guides/quick-start-guide/),
[driver timeout changes](https://www.mongodb.com/docs/drivers/node/current/connect/connection-options/csot/),
[Ubuntu compatibility package](https://packages.ubuntu.com/stonking/libssl3t64).
Next requested phase: **P05**; do not start it automatically.
