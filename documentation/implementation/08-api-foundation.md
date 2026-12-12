# P03 — API foundation and contracts

Baseline: **11 December 2026**, existing Express 5.3.0 / Mongoose 9.13.4,
Node 26.15.0 / npm 11.21.3 / TypeScript 5.9.3. P03 adds infrastructure only;
accounts, domain collections, authorization, uploads and mobile API integration
remain in their selected phases. [Progress](PROGRESS.md) records commands/results.

## Run and verify

From `servoryx-api`:

```bash
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
if [ ! -f .env ]; then cp .env.example .env; fi
npm run typecheck
npm run test:types
npm test
npm run openapi:validate
npm run build
npm start
```

Use `npm run dev` for tsx watch. Tests use Node's runner, Supertest, injected DB
states and real ephemeral HTTP listeners. They never connect to `servoryx_local`
or download MongoDB. No rollback/transaction integration coverage is claimed;
`MongoMemoryReplSet`, schemas and indexes belong to P04. Existing `seed:auth` and
`seed:dashboard` targets are absent and must not be reported as working.

## Configuration and startup

Only `src/server.ts` loads dotenv (quietly); exported `parseEnvironment` is pure.
Existing process variables take precedence over ignored `.env`. Existing `.env`
is preserved; `.env.example` documents defaults. Unknown process environment keys
are ignored; known fields are validated. A configuration failure logs field names
only and exits 1 before connecting/listening. Never log configuration objects.

| Variable | Default / accepted values |
| --- | --- |
| `NODE_ENV` | `development`; `test`, `production` also accepted |
| `HOST` | `0.0.0.0`; explicit IPv4/IPv6 listener address |
| `PORT` | `3000`; integer 1–65535 |
| `MONGODB_URI` | Local `servoryx_local` URI in development; MongoDB driver parses syntax/options without connecting. Production must supply a URI different from this development fallback. |
| `CORS_ORIGINS` | Empty; comma-separated exact http(s) origins, no wildcard, credentials, path or trailing slash |
| `TRUST_PROXY` | Empty; explicit proxy IPs/CIDRs only, no universal /0 networks, booleans, DNS names or hop counts |
| `LOG_LEVEL` | `info`; fatal/error/warn/info/debug/trace/silent |
| `JSON_BODY_LIMIT_BYTES` | 65536; integer 1024–1048576 |
| `RATE_LIMIT_WINDOW_MS` | 60000; integer 1000–3600000 |
| `RATE_LIMIT_MAX` | 120; integer 1–100000 |
| `SHUTDOWN_TIMEOUT_MS` | 10000; integer 100–60000 |

`createApp(config, services, v1Routes?)` constructs middleware only. Importing app
performs no env loading/validation, DB connection, logging output, process handler
registration or network listening. The optional router is the composition point
for later real `/api/v1` modules; test routes live only in `tests/`.

`startServer` connects and checks a writable DB before binding HTTP. It does not
create collections/indexes (`autoCreate`/`autoIndex` are off). Initial connection
selection/socket timeouts are 5 seconds. Readiness hello uses a 2-second operation
timeout. Failed startup disconnects and exits 1 with sanitized metadata.

## Operations and current database limitation

| Endpoint | Behavior |
| --- | --- |
| `GET /api/v1/health` | 200, `data.status = "alive"`; no DB probe, also alive while draining |
| `GET /api/v1/ready` | 200 only if writable, sessions available, replica-set/sharded topology and wire version ≥8 |
| `GET /api/test` | Original 200 smoke DTO; does not certify DB readiness |
| `/api-docs/`, `/api-docs.json` | Existing Swagger UI / raw OpenAPI preserved |

HEAD is supported for GET routes. Probe query/body schemas reject unknown fields.
A readiness failure returns 503 `NOT_READY`, with detail `DATABASE_UNAVAILABLE`
or `TRANSACTIONS_REQUIRED`. During drain, requests other than liveness receive
503 `SHUTTING_DOWN` on any existing connections. All handled 503 responses include
`Retry-After: 5`. This is topology/capability detection, not proof of a successful
transaction; P04 must verify real commit/rollback in an isolated replica set.

**Actual local MongoDB is 9.0.8 standalone.** It intentionally gives readiness 503
`TRANSACTIONS_REQUIRED` while health, smoke and documentation remain usable.
No readiness bypass, replica-set conversion, write, data reset or volume change
was introduced. Docker permission and the P01 native/Mac gaps remain separate.

SIGTERM/SIGINT start one idempotent shutdown: mark draining, stop accepting new
HTTP, close idle connections, let in-flight responses finish, then disconnect DB.
The configured deadline bounds both HTTP drain and DB disconnect. On deadline,
active HTTP connections are destroyed, DB disconnect is attempted once and the
process exits 1. Clean signals exit 0; fatal runtime errors drain and exit 1.
Future Socket.IO/workers must join this lifecycle in their phases.

## HTTP boundaries, browser origins and proxies

- JSON objects/arrays only at the parser boundary, including `application/*+json`;
  route-specific strict Zod schemas then determine the allowed DTO. Malformed or
  scalar JSON is 400 `INVALID_JSON`; oversized JSON is 413 `PAYLOAD_TOO_LARGE`.
- Bodies with other media types or compressed content are 415
  `UNSUPPORTED_MEDIA_TYPE`. The authenticated P06 media upload endpoint
  accepts bounded, identity-encoded multipart. Its file, field and access
  limits are in the [media runbook](11-media.md).
- URL size is bounded to 4096 bytes. Simple query parsing avoids nested objects;
  every future route must validate query, params and body with bounded strict
  schemas, whitelist update fields and pass parsed values to services.
- HTTP headers are capped at 8192 bytes; headers timeout 10s, full request timeout
  15s, idle keep-alive 5s and inactive socket timeout 30s. A deployment proxy must
  enforce compatible limits. Node transport rejections before Express (such as
  malformed HTTP, 408/431) can close the connection without the JSON envelope or ID.
- Helmet remains active, production adds HSTS; development avoids forced HTTPS.
  Only Swagger UI's CSP is removed to support its inline assets. JSON/API routes
  retain CSP and `nosniff`; handled API responses use `Cache-Control: no-store`.
- CORS defaults to no permitted browser origins. Configure exact origins for web
  tools, including Swagger-origin POST requests in future phases. No-Origin native
  requests are accepted; CORS is browser policy, never authentication. Credentials
  mode is off; allowed headers include Authorization, Content-Type, X-Request-ID
  and Idempotency-Key. Disallowed Origin is a typed 403. Preflight returns 204.
- Trust no proxy by default. At deployment, list only actual proxy CIDRs, ensure
  proxies replace untrusted forwarding headers and restrict direct backend access.
  Never set universal trust or assume a hop count. Untrusted X-Forwarded-For does
  not change the rate key; configuration warnings go through sanitized logging.
- The existing rate limiter provides an in-memory, per-process IP budget on
  `/api/*`, including legacy smoke and unknown routes: 120/minute by default.
  Canonical GET/HEAD health/readiness probes bypass it. Standard draft-8 RateLimit
  headers and Retry-After accompany 429 `RATE_LIMITED`; legacy headers are off.
  P05 adds stricter auth limits. Multiple instances will require a deliberate
  shared-store decision; this is not a globally distributed limiter.

Device networking is unchanged: emulator API `10.0.2.2:3000`; USB reverse API
port 3000 separately from Metro 8081; Wi-Fi uses reachable host LAN IP. See
[networking instructions](06-local-setup.md). CORS cannot fix routing/firewalls.

## DTO and error conventions

New application paths use `/api/v1`. P03 implements only health/readiness there;
`/api/v1` itself and unimplemented domain paths return 404. No auth, account,
permission, data-list or echo endpoint is fabricated.

```json
{
  "success": true,
  "data": { "status": "alive" },
  "meta": {
    "requestId": "4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d",
    "timestamp": "2026-12-11T10:00:00.000Z"
  }
}
```

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed.",
    "details": [{ "path": "title", "code": "too_small" }]
  },
  "meta": {
    "requestId": "4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d",
    "timestamp": "2026-12-11T10:00:00.000Z"
  }
}
```

`SuccessDto<T>`, `ErrorDto`, strict schemas and helpers are in `src/shared/`.
Public/private DTOs must be explicitly projected; never return raw Mongoose
records. Success data is endpoint-specific; pages use the page data shape below.
Legacy smoke keeps exactly `{success:true,message:...}`; raw OpenAPI, Swagger HTML
and OPTIONS 204 have their own documented shapes.

Every Express-handled response has `X-Request-ID`. A single UUID supplied by the
client is accepted; invalid/duplicate values receive a generated UUID. It is a
correlation value, never identity, authorization or an idempotency key.

| HTTP | Stable code / mapping |
| --- | --- |
| 400 | `VALIDATION_ERROR` for Zod/Mongoose validation/cast; `INVALID_JSON`; `REQUEST_ABORTED` |
| 401 / 403 | `UNAUTHENTICATED` / `FORBIDDEN` reserved typed errors for future auth; `CORS_ORIGIN_DENIED` is implemented |
| 404 | `NOT_FOUND`; unknown routes always remain 404 even with DB disconnected |
| 409 | `CONFLICT` for actual MongoDB duplicate-key errors, no index/key/value disclosure |
| 413 / 414 / 415 | `PAYLOAD_TOO_LARGE` / `URI_TOO_LONG` / `UNSUPPORTED_MEDIA_TYPE` or `INVALID_MEDIA` |
| 429 | `RATE_LIMITED` with Retry-After |
| 503 | Actual Mongo network/selection/operation timeout → `DATABASE_UNAVAILABLE`; capability failure → `NOT_READY`; drain → `SHUTTING_DOWN`; media provider or upload capacity unavailable → `MEDIA_UNAVAILABLE` |
| 500 | Unexpected exceptions → `INTERNAL_ERROR`, regardless of unrelated DB connection state |

Only `AppError` carries deliberately public messages. Never put private user input
into those messages/details. Validation details are capped at 20, omit raw input,
unknown keys and custom messages. Unexpected errors expose no stack, cause or raw
DB/driver details. Errors after response headers are sent close that connection
and log safe metadata instead of forwarding private errors to Express's fallback.

## Dates, money and cursor pagination

Dates are canonical `YYYY-MM-DDTHH:mm:ss.sssZ` UTC. `toUtcDate` normalizes a valid
Date; the shared schema rejects offsets, impossible dates and missing precision.
Business working hours/timezones remain separate domain values in P04/P08.

Money DTO: `{ "amount": "1200.00", "currencyCode": "PKR" }`. Initial explicit
allowlist: **PKR, USD, GBP, EUR, AED, SAR**, each with exactly two fractional digits.
Amount is nonnegative, at most 12 integer digits, no leading zeros, exponent,
whitespace, nonfinite text or JSON number; `"0.00"` is valid. Storage remains the
planned Decimal128 in P04. Never parseFloat, calculate with binary floats, silently
convert currencies or use truthiness for zero overrides. Adding currencies with
other precision requires a deliberate schema/OpenAPI/consumer update; no implicit
all-currency support is claimed.

Future list input: `?limit=20&cursor=<opaque-token>`. Default limit 20, allowed
1–100; invalid, repeated/array or unknown inputs fail 400 instead of clamping.
Compose the strict schema with that endpoint's validated filter fields. Cursor
is canonical unpadded base64url, at most 256 characters, of an exact versioned
`{v:1,createdAt,id}` position; ID is a 24-digit lowercase hex string. The codec
rejects malformed dates/IDs, unknown fields/versions and noncanonical tokens.

Repositories must sort `createdAt DESC, _id DESC`, fetch `limit + 1` within the
current authorized scope and apply the strict continuation predicate
`createdAt < lastDate OR (createdAt = lastDate AND _id < lastId)` together with
all tenant/visibility/filter predicates. `cursorPage` removes lookahead and sets
`hasMore`/`nextCursor`; the last page has a null cursor. No total count by default.
The cursor is encoded, not encrypted/signed, and grants no access. Clients treat
it as opaque and keep filters unchanged; a filter change starts a fresh page.

```json
{
  "items": [],
  "page": { "limit": 20, "hasMore": false, "nextCursor": null }
}
```

This is the `data` value inside `SuccessDto`; P03 provides helpers and tests only.
It does not claim an implemented domain repository or tenant-isolation query.

## Logging, contract maintenance and references

Installed exactly **pino 10.4.0** and **pino-http 11.0.0**. pino-http's dependency
is Pino ^10; the shared installation satisfies it. Neither package declares a
conflicting engine/peer constraint; transitive thread-stream 4.2.1 requires Node
≥20, satisfied by Node 26.15.0. No existing locked package was upgraded.

Logs are JSON with ISO UTC time, service/environment, request ID, method, status,
duration and fixed events/error codes. Request serializers deliberately omit raw
paths/URLs/query, headers, IP, bodies, private content and Error message/stack/cause.
Key-based redaction removes common credential/header/body fields as defense in
depth. It cannot sanitize arbitrary private data hidden under arbitrary keys or
free-text log messages: future modules must log approved scalar metadata only,
never whole requests, config, records, provider errors, tokens or user content.

`npm run openapi:validate` validates the actual OpenAPI document with the existing
Swagger Parser. Node tests also check operational examples against HTTP responses.
The [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json)
contains current routes only. No mobile API client exists yet; P05 must consume
these envelopes/errors and update the contract whenever it adds client/server
behavior. JWT/provider security schemes are not declared before implementation.

Official sources checked before adding dependencies/configuring middleware:
[Pino HTTP](https://github.com/pinojs/pino-http),
[Pino redaction](https://github.com/pinojs/pino/blob/main/docs/redaction.md),
[Express error handling](https://expressjs.com/en/5x/guide/error-handling/),
[Express CORS](https://expressjs.com/en/resources/middleware/cors/),
[rate-limit configuration](https://github.com/express-rate-limit/express-rate-limit/blob/main/docs/reference/configuration.mdx),
[Node HTTP shutdown](https://nodejs.org/api/http.html#serverclosecallback).
Native dependencies/builds are outside this API phase; P01/P02 platform gaps
remain recorded. Next requested phase: **P04**, never started automatically.

## P04 follow-up

The [database foundation](09-database-foundation.md) now provides a separate
persistent replica set on 27018, real transaction/index tests and 24 validated
collections. Legacy 27017 readiness still returns the documented 503. P04 replaces
the installed driver's no-op `timeoutMS` probe option with an abort signal, maps
strict-schema failures to 400 and stale document versions to 409, and documents
MediaRef in OpenAPI. The operational endpoint DTOs/URLs remain unchanged.
