# P23 App audiences and deployment

## Build identities

| Audience | Android flavor | iOS scheme | Release ID |
| --- | --- | --- | --- |
| Servoryx Customer | `customer` | `ServoryxCustomer` | `com.servoryxmobile.customer` |
| Servoryx Company | `company` | `ServoryxCompany` | `com.servoryxmobile.company` |

Debug builds have the `.debug` suffix on both platforms. The two variants carry their own launcher names and icons. iOS shares one source target and Pods graph across `DebugCustomer`, `ReleaseCustomer`, `DebugCompany`, and `ReleaseCompany`. The Android flavor owns the audience. The iOS build configuration owns the audience. An environment file that names another audience fails the build.

In `servoryx-mobile`, run `npm run android:customer`, `npm run android:company`, `npm run ios:customer`, or `npm run ios:company`. The generic `android` and `ios` scripts select Customer. Start Metro with `npm start` when using debug variants. Run `pod install` in `ios` on macOS before either Apple build. The default debug origin is `http://10.0.2.2:3000` on the Android emulator and `http://127.0.0.1:3000` on the iOS simulator. For USB development run `adb reverse tcp:3000 tcp:3000` and set `API_ORIGIN=http://127.0.0.1:3000` in the selected debug file.

| File under `servoryx-mobile` | Variant |
| --- | --- |
| `.env.customer.debug` and `.env.company.debug` | Optional overrides for Customer and Company debug |
| `.env.customer.release` and `.env.company.release` | Release inputs. Start from each corresponding `.example` file and set the deployed HTTPS origin. |

Only `API_ORIGIN`, `APP_LINK_ORIGIN`, the optional public Android Maps key, and a matching optional `APP_AUDIENCE` belong in these files. Android also supports per-variant file overrides named `SERVORYX_CUSTOMER_DEBUG_ENV_FILE`, `SERVORYX_COMPANY_DEBUG_ENV_FILE`, `SERVORYX_CUSTOMER_RELEASE_ENV_FILE`, and `SERVORYX_COMPANY_RELEASE_ENV_FILE`. iOS consumes the audience file from the configuration during the Pods build. Keep secrets out of mobile configuration.

## Links and push

Customer links open the branch associated with a validated saved ID after Customer authentication. Company links open Manager invitation enrollment. The server retains invitation expiry, intended-email and current tenant checks.

| Audience | Local URL scheme | Verified HTTPS path |
| --- | --- | --- |
| Customer | `servoryx-customer://branch/<branchId>` | `/customer/branch/<branchId>` |
| Company | `servoryx-company://manager-invite#token=…` | `/company/manager-invite#token=…` |

`APP_LINK_ORIGIN` must match the mobile release link domain and the API configuration. The API emits HTTPS invitations when configured. The token stays in the URI fragment. Enable App Links/Universal Links by serving the output of `node deployment/make-link-associations.cjs`. Supply `SERVORYX_CUSTOMER_CERT_SHA256` and `SERVORYX_COMPANY_CERT_SHA256` with the distribution certificate fingerprints, and `SERVORYX_APPLE_TEAM_ID` with the Apple App ID prefix. For Play-distributed apps use the Play App Signing certificate fingerprints. Mount the generated files into Caddy with `SERVORYX_LINK_FILES`. Check each `/.well-known/` URL directly over public HTTPS. [Android App Links](https://developer.android.com/training/app-links/verify-android-applinks), [Apple Associated Domains](https://developer.apple.com/documentation/xcode/supporting-associated-domains)

Register the two release IDs per platform with Firebase. They can use one project per environment because the server uses one FCM project for that environment. Register the `.debug` IDs separately for debug push. Put matching Android JSON in `android/app/src/customerRelease/`, `companyRelease/`, `customerDebug/` or `companyDebug/` and matching Apple plists in `ios/Firebase/{ReleaseCustomer,ReleaseCompany,DebugCustomer,DebugCompany}/`. Use the standard Firebase filenames. The Android build emits default Firebase resources from the matching client entry. iOS copies the matching registration into its bundle. The build rejects a supplied registration with the wrong app ID. Without Firebase files, in-app notifications remain available. Live Apple push also requires APNs credentials in Firebase, a matching Apple signing profile and the push entitlement. [Firebase build variants](https://firebase.google.com/docs/projects/multiprojects)

## Signing and artifacts

- Set `SERVORYX_ANDROID_KEYSTORE` to an absolute upload-keystore path. Set `SERVORYX_ANDROID_STORE_PASSWORD`, `SERVORYX_ANDROID_KEY_ALIAS` and `SERVORYX_ANDROID_KEY_PASSWORD` in the release environment. Build with `npm run android:release:customer` or `npm run android:release:company`. The output is `android/app/build/outputs/bundle/<audience>Release/app-<audience>-release.aab`. Release signing requires these inputs. The repository debug key signs only debug builds.
- On macOS, import the Apple Distribution identity and the App Store provisioning profile for the selected ID. Set `SERVORYX_APPLE_TEAM_ID` and `SERVORYX_IOS_PROFILE` to the team and profile name. Run `npm run ios:archive:customer` or `npm run ios:archive:company`. Archives are named by audience, version and build number under `ios/build/archives/`. Select the corresponding archive in Xcode Organizer for export or TestFlight after approval. The wrapper selects push and link entitlements from the configured capabilities. Provision profiles must include those capabilities.
- Set `SERVORYX_BUILD_NUMBER` and `SERVORYX_VERSION` for a release. Confirm the package ID, signing certificate, HTTPS origin and release route filters in the built artifact before distributing it. Test Android release installations using an approved Play internal track or a signed test APK generated from the bundle. Use TestFlight for signed Apple verification after authorization.
- GitHub Actions defines API and mobile checks, both Android debug APK builds, and unsigned iOS simulator builds. Release keys and provider credentials belong in the operator’s signing environment. [Android signing](https://developer.android.com/studio/publish/app-signing)

## Hosted API and worker

1. Create a dedicated Atlas database and application principal with access limited to that database. Use a TLS `mongodb+srv` connection and a transaction-capable replica set. Restrict network access to the deployment addresses. Enable Atlas Cloud Backup for the deployment tier. Keep existing local MongoDB volumes outside this stack. [Atlas connection setup](https://www.mongodb.com/docs/atlas/connect-to-database-deployment/), [Atlas Cloud Backup](https://www.mongodb.com/docs/atlas/backup/cloud-backup/overview/)
2. Copy `deployment/.env.example` to `deployment/.env`, set the owned API domain, TLS contact and a restricted secret directory, and point DNS at the host. Write the Atlas URI to `mongo-uri` and a random 32-byte hex JWT secret to `jwt-secret`. File-backed Compose secrets preserve the host file permissions. Allow read access for the image’s runtime UID `1000` through ownership or an ACL and keep access restricted. Secrets are mounted and stay outside the image and mobile builds. For media add `compose.cloudinary.yml` and populate `cloudinary-cloud`, `cloudinary-key` and `cloudinary-secret`. For push add `compose.firebase.yml` with `firebase-adc.json` and the matching project ID. Workload credentials can replace a mounted service account when the platform supports them.
3. Review `docker compose --env-file deployment/.env -f deployment/compose.yml config -q` before startup. Build the reviewed revision with `docker compose --env-file deployment/.env -f deployment/compose.yml build`. For rollout, deploy the reviewed registry image by digest and start `docker compose --env-file deployment/.env -f deployment/compose.yml up -d --no-build`, including the same provider overrides on each command. The API runs with `NOTIFICATION_WORKER_MODE=external`. The separate process consumes the existing leased outbox. Keep one API replica with the existing in-process Socket.IO rooms. Keep API and worker on the same version and database.
4. Check `docker compose ps` and `https://<domain>/api/v1/ready`. Both API and worker have internal DB readiness checks. Confirm Caddy TLS and that the native client connects over HTTPS/WSS. Use a disposable account and inquiry to verify a persisted alert and, if Firebase is configured, one device notification in each app audience. Check both association files and store-signed link routing. Caddy is the only exposed API ingress and the backend trusts its private address. When changing the subnet, keep `SERVORYX_PROXY_ADDRESS` inside `SERVORYX_NETWORK` and outside `SERVORYX_DYNAMIC_RANGE`. [Caddy reverse proxy](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy), [Compose secrets](https://docs.docker.com/compose/how-tos/use-secrets/)

## Backup, restore and rollback

- Configure Atlas snapshot and point-in-time retention for the deployment’s agreed recovery window. Save the deployment image digest, index definitions and external media/provider configuration references with each release. Keep the provider account and restricted originals in the corresponding backup policy.
- Rehearse recovery by restoring an Atlas snapshot to a separate cluster. Use separate credentials and network controls, and start an isolated API against the restored data. Check readiness, representative accounts and inquiry history, scoped media references, and indexes. Keep outgoing push disabled for the restored rehearsal.
- For a live recovery, drain and stop the API and worker before changing their database secret. Verify the restored target and index compatibility, then start both processes against the same database and check readiness/outbox behavior. Keep the old database and snapshot until recovery is accepted. Existing sessions may be revoked by rotating the signing secret if required for the incident.
- For a code-only rollback, redeploy the prior reviewed API image digest for both processes after checking compatibility with the current stored data. Keep additive indexes and preserve data. Review the latest restore and rollout evidence before enabling public distribution. [Atlas restoration](https://www.mongodb.com/docs/atlas/backup/cloud-backup/restore-from-snapshot/)
