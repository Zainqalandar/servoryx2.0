# Servoryx API

Existing Express 5 / Mongoose TypeScript project. Use **Node 26.15.0 / npm 11.21.3**.
See the [local setup runbook](../documentation/implementation/06-local-setup.md)
for tooling/networking and the [API foundation guide](../documentation/implementation/08-api-foundation.md)
for configuration, DTOs, error codes, pagination, logging and shutdown.

From this directory:

```bash
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
if [ ! -f .env ]; then cp .env.example .env; fi
npm run db:dev
npm run db:indexes
npm run db:verify
npm run typecheck
npm run test:types
./node_modules/.bin/tsx --test --test-concurrency=2 tests/*.test.ts
npm run openapi:validate
npm run build
npm run dev:replica
```

`npm run dev:replica` uses the existing tsx watcher with the separate development
replica URI. `npm start` runs the compiled API with the selected environment;
ordinary `npm run dev` still honors the existing ignored `.env`. Installation variables skip the optional
MongoMemoryServer binary download and Scarf analytics; tests are not disabled.
Node/Supertest tests use injected states/ephemeral HTTP ports; P04 adds a fresh
isolated MongoMemoryReplSet and disposable DB. Tests never use either development
database. See the [P04 runbook](../documentation/implementation/09-database-foundation.md)
for local OpenSSL requirements, ownership, indexes, stop/start and schema contracts.
Use `npm run seed:demo` with an operator-chosen `SERVORYX_DEMO_PASSWORD` for the dedicated local demo database. Run the API against `servoryx_demo` to use those records. See the [exact demo setup](../documentation/implementation/27-handover.md#start-the-local-demo).

Preserve an existing `.env`. Listener defaults to `0.0.0.0:3000`. The new example
and `dev:replica` select 27018; the no-env compatibility fallback remains 27017.
Other defaults: 64 KiB JSON, 120 API requests/IP/minute, no trusted proxies or browser origins.
Use exact `CORS_ORIGINS` for browser access; native clients normally send no Origin.
The app factory imports without dotenv, database connections or listeners.
`server.ts` validates configuration, connects/checks the DB, then starts HTTP.

| Route | Actual contract |
| --- | --- |
| `GET /api/test` | Preserved `{success:true,message:"Servoryx local API is working."}` |
| `GET /api/v1/health` | Liveness 200 with versioned success envelope; independent of DB |
| `GET /api/v1/ready` | 200 only with writable transaction-capable DB; otherwise typed 503 |
| `/api-docs/` | Swagger UI, existing URL preserved |
| `GET /api-docs.json` | Validated OpenAPI 3.0.3 document |

Examples (host):

```bash
curl -i http://127.0.0.1:3000/api/v1/health
curl -i http://127.0.0.1:3000/api/v1/ready
curl -i http://127.0.0.1:3000/api/v1/not-a-route
```

Every handled response has `X-Request-ID`. New JSON contracts use `meta.requestId`
and an ISO UTC timestamp. Legacy smoke and raw documentation keep their shapes.
The [Postman collection](postman/servoryx-foundation.postman_collection.json)
covers operational routes, accounts, discovery, Company operations, communication and Admin. A standalone database's
readiness 503 is expected.

Android emulator: `http://10.0.2.2:3000`; USB device after
`adb reverse tcp:3000 tcp:3000`: `http://127.0.0.1:3000`; Wi-Fi: reachable host LAN
address. Metro 8081 is separate. CORS does not configure native device networking.

The preserved server on 27017 is MongoDB **9.0.8 standalone**, with 3 existing
`items`; its readiness intentionally remains 503. P04 supplies a separate persistent
**MongoDB 8.2.11 / servoryx-rs** on loopback 27018; readiness is 200 there and real
commit/rollback was verified. `db:stop` stops only that owned instance, retaining
data. `db:dev` restarts it; `db:status` checks it. The original local database is independent of the [deployment stack](../documentation/implementation/26-packaging-and-deployment.md). Reuse reachable MongoDB and
preserve data/volume; do not replace it to make readiness green.
`setup:check-db` only reads metadata/count/index names and never prints data or URI.


## Accounts and sessions

P05 adds Customer/Owner signup, login, refresh rotation and replay revocation,
logout and a protected current account/profile. It needs the transaction-capable
development replica. Production requires a signing secret. The
[accounts and sessions guide](../documentation/implementation/10-auth-and-sessions.md)
documents DTOs, configuration, the environment-driven `npm run admin:provision`
command and mobile setup. Swagger and the Postman collection include these routes.
