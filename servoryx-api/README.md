# Servoryx local API

Existing Express/Mongoose TypeScript starter. Use **Node 26.15.0 / npm 11.21.3**
for this workspace; see the [P01 setup runbook](../documentation/implementation/06-local-setup.md)
for tool versions, native requirements, networking and current limitations.

From this directory:

```bash
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
if [ ! -f .env ]; then cp .env.example .env; fi
npm run setup:check-db
npm run typecheck
npm run build
npm run dev
```

The install variables skip an optional test MongoDB binary download and Scarf
analytics. Future MongoMemoryServer tests still need their own isolated binary;
they must never use `servoryx_local`.

The example connects to `mongodb://127.0.0.1:27017/servoryx_local` and listens on
port 3000. Preserve an existing `.env`. `npm run setup:check-db` reads server
metadata and existing `items` count/index names without printing document values
or writing data. `npm start` runs `dist/server.js` after `npm run build`;
`npm run dev` uses the existing tsx watcher.

| Route | Purpose |
| --- | --- |
| `GET /api/test` | Starter HTTP smoke endpoint |
| `/api-docs/` | Interactive Swagger UI |
| `GET /api-docs.json` | OpenAPI contract |

Open `http://127.0.0.1:3000/api/test` on the host. The API binds to `0.0.0.0`.
Android emulator clients use `http://10.0.2.2:3000`; USB devices can use
`adb reverse tcp:3000 tcp:3000` and `http://127.0.0.1:3000`. Wi-Fi devices need
the host's reachable LAN address. Metro 8081 is a separate port. See the runbook
for full platform/debug-networking instructions.

Reuse a reachable local MongoDB first. Compose declares `mongo:8`, localhost port
27017 and the existing named volume. With Docker access and no conflicting
listener, `docker compose up -d mongo` starts it. P01 reached MongoDB **9.0.8
standalone**, but Docker socket access was denied; container/image ownership is
unverified. Do not replace that server or reset data. Replica-set setup is P04.

`npm test` currently exits 0 with **zero tests**. `npm run test:types` fails
because `tsconfig.test.json` is absent. Both `seed:*` scripts reference absent
files; no seed is usable. P03/P04 and the relevant feature phases will implement
that infrastructure. These commands do not prove test coverage or working auth
and dashboard features.
