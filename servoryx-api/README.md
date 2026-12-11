# Servoryx API

Existing Express 5 / Mongoose TypeScript project. Use **Node 26.15.0 / npm 11.21.3**.
See the [local setup runbook](../documentation/implementation/06-local-setup.md)
for tooling/networking and the [API foundation guide](../documentation/implementation/08-api-foundation.md)
for configuration, DTOs, error codes, pagination, logging and shutdown.

From this directory:

```bash
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
if [ ! -f .env ]; then cp .env.example .env; fi
npm run setup:check-db
npm run typecheck
npm run test:types
npm test
npm run openapi:validate
npm run build
npm start
```

`npm run dev` uses the existing tsx watcher. Installation variables skip the optional
MongoMemoryServer binary download and Scarf analytics; tests are not disabled.
P03's Node/Supertest tests use injected dependency states and ephemeral HTTP ports,
never the local development database. P04 will add isolated replica-set DB tests.
Both `seed:*` scripts still reference absent files; **neither seed is usable**.

Preserve an existing `.env`. Defaults: `0.0.0.0:3000`, local MongoDB on 27017,
64 KiB JSON, 120 API requests/IP/minute, no trusted proxies or browser origins.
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
contains only existing operational/smoke/docs requests and a 404 example, no auth
or fictitious domain endpoints. A standalone DB's readiness 503 is expected.

Android emulator: `http://10.0.2.2:3000`; USB device after
`adb reverse tcp:3000 tcp:3000`: `http://127.0.0.1:3000`; Wi-Fi: reachable host LAN
address. Metro 8081 is separate. CORS does not configure native device networking.

The current local server is MongoDB **9.0.8 standalone**, with 3 existing `items`.
It supports smoke/health/docs but **not readiness or transaction workflows**.
P04 owns replica-set setup. Compose declares `mongo:8`; Docker socket permission
was denied, so container ownership is unverified. Reuse reachable MongoDB and
preserve data/volume; do not replace it to make readiness green.
`setup:check-db` only reads metadata/count/index names and never prints data or URI.
