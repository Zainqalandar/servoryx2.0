# Servoryx handover

Servoryx Customer supports discovery, service inquiries, replies, notifications and reviews. Servoryx Company supports Owner, invited Manager and authorized Admin. Both audiences use one TypeScript React Native CLI codebase and an Express/TypeScript API. The [acceptance matrix](29-acceptance-evidence.md) records the status of each requirement. The [academic report](../README.md) preserves the numbered chapters, requirements, use cases and editable figures.

## Start the local demo

Use Node **26.15.0** and npm **11.21.3**. Run API commands below from `servoryx-api`. The normal API development database is `servoryx_dev`; the demo command writes to **servoryx_demo** on the same owned loopback replica set. The legacy standalone database on port 27017 is preserved.

```bash
MONGOMS_DISABLE_POSTINSTALL=1 SCARF_ANALYTICS=false npm ci --no-audit --no-fund
if [ ! -f .env ]; then cp .env.example .env; fi
npm run db:dev
npm run db:status
npm run db:indexes
npm run db:verify
```

`db:indexes` adds/verifies domain indexes on `servoryx_dev`. The seed builds the same indexes for `servoryx_demo` before writing the demo data. Use a new password that is unique to this local demo, between 12 and 128 characters. Bash reads it silently and supplies it to one command.

```bash
read -rsp 'Local demo password: ' demo_password
printf '\n'
SERVORYX_DEMO_PASSWORD="$demo_password" npm run seed:demo
unset demo_password
```

Record your chosen demo password in your local password manager before proceeding. The CLI targets only the fixed local demo database and rejects production mode. Re-running it preserves existing seed edits and credentials. A reserved identity collision rolls back the demo records. Shared credentials are for the disposable local demo. The seeder contains deterministic record IDs and synthetic data, no live passwords, upload payloads or provider credentials. Session keys, password salts and operational timestamps are generated locally. The two former missing seed commands are replaced by `seed:demo`.

For a larger discovery dataset, optionally run `npm run seed:demo:marketplace`
after the base seed. See the [expanded marketplace guide](28-demo-and-user-guides.md#optional-expanded-marketplace)
for its owner logins, local credential setup and branch coverage.

Start the API pointed at the demo database from a separate terminal. This example enables the in-app worker and disables device push for the local demo.

```bash
NODE_ENV=development HOST=127.0.0.1 PORT=3000 NOTIFICATION_WORKER_MODE=embedded \
  FCM_PROJECT_ID='' \
  MONGODB_URI='mongodb://127.0.0.1:27018/servoryx_demo?replicaSet=servoryx-rs' npm run dev
```

Verify `GET http://127.0.0.1:3000/api/v1/ready` reports database `up` and transactions `supported`. For normal unseeded development use `npm run dev:replica` instead. `npm run db:stop` stops only the owned replica process and retains its files. See [DB initialization, ownership and verification](09-database-foundation.md).

## Run both apps

In `servoryx-mobile`, run `npm ci --no-audit --no-fund`, then `npm start` for Metro. Keep Metro and the API running in separate terminals.

| Platform | Commands and host routing |
| --- | --- |
| Android emulator | From the repo root run `source scripts/android-env.sh`; from mobile run `npm run android:customer` and `npm run android:company`. Default emulator API origin is `http://10.0.2.2:3000`. |
| Android USB | Configure `.env.customer.debug` and `.env.company.debug` with `API_ORIGIN=http://127.0.0.1:3000`. Forward both ports with `adb reverse tcp:3000 tcp:3000` and `adb reverse tcp:8081 tcp:8081`. Rebuild both variants with the same commands. |
| iOS Simulator on Mac | Run `bundle install` from mobile, then `bundle exec pod install` inside `ios`. Run `npm run ios:customer` and `npm run ios:company` from mobile. The default debug API origin reaches the same Mac at `http://127.0.0.1:3000`. |
| Remote host or physical iOS | Use the intended reachable API origin in the audience's debug file and rebuild. An API bound to loopback is reachable only from its host or an explicit forwarding path. For a trusted development LAN change `HOST` and allow the selected port on that LAN. A local production-like HTTPS origin needs a device-trusted certificate. See [host networking and ATS](06-local-setup.md#host-api-and-metro-networking). |

For Android install Java 17, Gradle wrapper **9.4.1**, SDK **37.0**, Build Tools **37.0.0**, NDK **28.2.13676358** and CMake **3.22.1** according to the [toolchain runbook](06-local-setup.md#android-native-toolchain). CocoaPods resolution, compilation and installation require the actual Mac toolchain. The repo declares iOS **15.1** and the RN helper declares Xcode **16.1** minimum. Verify resolved native requirements on the Mac. See [audience packaging, release inputs and app associations](26-packaging-and-deployment.md).

## API contracts and release operations

Open Swagger UI at `http://127.0.0.1:3000/api-docs/` or consume the raw OpenAPI at `/api-docs.json`. Import the [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json) and set a local `baseUrl`. Run individual requests with the demo role and current resource identifiers. Keep transient account/session variables local. API dates are ISO UTC, amounts are decimal strings, and cursor pages use stable bounded continuation tokens.

```bash
curl -fsS http://127.0.0.1:3000/api/v1/health
curl -fsS http://127.0.0.1:3000/api/v1/ready
curl -fsS 'http://127.0.0.1:3000/api/v1/public/branches?businessType=PLUMBING&countryCode=PK&city=Karachi&serviceArea=Clifton'
```

For an independent Admin account use the [explicit provisioning command](10-auth-and-sessions.md). The release [deployment and recovery runbook](26-packaging-and-deployment.md) covers separate API/worker startup, secret mounts, HTTPS/WSS, Atlas access, snapshots, isolated restore, smoke checks and rollback. Keep the original database and snapshot during recovery. See the [release/verification inventory](29-acceptance-evidence.md#release-and-verification-inventory) for the exact local artifacts and open checks.

## Design source

Open the editable [Pen.dev canvas](../design/servoryx-mobile-ui.pen). The 13 pages contain 132 named frames. The canvas is source for the screens and their states; the role guides explain the current workflows.

| Canvas page | Frame count | Coverage |
| --- | ---: | --- |
| Account access | 14 | Sign-in/signup, profile, restoration, offline/error, dark and save states |
| Role navigation | 9 | Customer, Owner, Manager and Admin shells, inbox and workspaces |
| Gallery and components | 12 | Buttons, labelled input, badges, feedback, loading, sheets and galleries |
| Media upload and preview | 7 | Selection, preview, upload progress, cancellation, failure, private preview |
| Customer discovery and profiles | 11 | Explore, manual filters, branch list and map, profiles, details, retry/unavailable |
| Owner operations and verification | 17 | Setup, profile/documents/history, business, branch, hours, catalogue, prices and state changes |
| Manager invitations and scoped operations | 15 | Invitations, grant selection, acceptance/error, scope switching, pricing and revocation |
| Inquiry inbox and chat | 11 | Branch/service selection, composer, inboxes, chat, quotations and pending/failed retry |
| Notifications and push | 6 | Saved history, permission and device states, error/retry |
| Inquiry reviews and ratings | 6 | Review form, validation, receipt, public ratings, feedback and unrated |
| Informational products | 6 (historical canvas) | Product editors, Customer catalogue and unavailable states; retired gallery frames are historical. |
| Scoped analytics dashboards | 6 | Dashboard, scope, period, empty, retry and accessible daily values |
| Admin queues and reporting | 12 | Admin workload, verification, documents, reports, decisions, categories and history |

[Walk through the demo and role guides](28-demo-and-user-guides.md).
