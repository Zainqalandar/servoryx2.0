# P05 — accounts and mobile sessions

From `servoryx-api`, start the P04 replica set and the API.

```bash
npm run db:dev
npm run db:indexes
npm run dev:replica
```

Use `PORT=3100 npm run dev:replica` if another API owns 3000 and point the
mobile config at 3100. The development server will create or verify indexes
for accounts and sessions before it accepts connections. The preserved 27017
standalone continues to serve health and smoke routes in development.
Authentication there returns 503. Production startup requires a transactional
database and a server signing key. See the [P04 runbook](09-database-foundation.md).

| Server configuration | Default |
| --- | --- |
| `AUTH_JWT_SECRET` | Random process-local key in development and test. Supply a cryptographically random 32-byte hex key in production, shared by API instances. |
| `AUTH_JWT_ISSUER` | `servoryx-api` |
| `AUTH_JWT_AUDIENCE` | `servoryx-mobile` |
| `AUTH_ACCESS_TTL_SECONDS` | 300, maximum 900 |
| `AUTH_REFRESH_TTL_SECONDS` | 2592000 (30 days), absolute from login or registration |

A development restart changes the default signing key. The saved refresh
credential can establish a fresh access JWT against the same database. Keep the
signing key server-side. Credentials and tokens are excluded from request logs.

| Endpoint | Behavior |
| --- | --- |
| `POST /api/v1/auth/register` | Creates a Customer in the Customer audience or Owner in the Company audience and starts a session atomically. Returns 201. |
| `POST /api/v1/auth/login` | Normalizes email and verifies the password and audience. Returns a session DTO. |
| `POST /api/v1/auth/refresh` | Requires current refresh token, installation ID and audience. Atomically replaces the token and returns the next session DTO. |
| `POST /api/v1/auth/logout` | Ends the session family using the refresh credential and its installation ID/audience. Idempotent 204. |
| `GET /api/v1/me` | Returns the authenticated account projection with name, email, role, ID, UTC creation date and an optional restricted Customer photo reference. |
| `PATCH /api/v1/me` | Updates the authenticated account name. The request schema rejects extra fields. |
| `PUT /api/v1/me/photo` | Attaches the signed-in Customer's staged `ACCOUNT_PHOTO` using `{"assetId":"<staged-asset-id>"}`. Repeating the current asset succeeds. Replacement revokes the previous asset. |
| `PUT /api/v1/me/password` | Accepts `currentPassword` and a different `newPassword` of 12–128 characters for the signed-in Customer. A bad current password returns 400 `CURRENT_PASSWORD_INCORRECT`. Success returns 204 and ends all account sessions. |

Company sign-in accepts Owner, Manager or Admin. Manager enrollment comes from
P09 invitations. Admin creation is a controlled server command. A new Owner
account gets its company registration flow in P07.

Email is trimmed/lowercased and its P04 unique index resolves duplicate races
as 409. Passwords have a 12–128 character signup limit and are salted and hashed
asynchronously using Node scrypt (N=32768, r=8, p=3). A shared IP budget covers
login/registration and the server bounds concurrent password computations.
The existing JWT library signs HS256 access tokens and verifies signature,
algorithm, issuer, audience and expiry.

Refresh credentials carry 256 bits of randomness. The database stores their
SHA-256 digests. Each token belongs to a device installation and session family.
The client reuses the same installation ID, or the server allocates one for
its first login. Rotation preserves the original expiration. Replay revokes
the active family member in a committed transaction before returning 401.
Logging out through an earlier token also revokes the current family member.
Other signed-in families stay active. The API checks current account status and
a live family on every protected request. Blocking advances the account's
session version, so unblocking never restores access to an earlier family.
The session's P04 TTL retains replay history for at least 30 days after expiry.

The API returns stable 401 codes for bad credentials, access expiry, ended
sessions and replay. Blocked account and audience mismatch use 403. The
[Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json)
includes the authentication operations and a Customer account updates folder.
Sign in as a disposable Customer first. Select a JPEG, PNG or WebP for the
photo request and set its UUID in `accountPhotoRequestKey` before sending it.
Keep the same key for a transfer retry. Use the returned asset ID in the
attach request. Set `accountNewPassword` locally and update `authPassword` after
a successful password change to sign in again. Use a fresh email for registration
or an existing one for login. Session variables live in the run's local scope.
OpenAPI includes the input/output DTOs and Bearer scheme.

## Provision an Admin

Run from `servoryx-api` as an operator with direct access to the selected
transactional database. Supply `MONGODB_URI`, `ADMIN_PROVISION=CREATE`,
`ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the command's process
environment. The command does not load an API .env or accept positional secrets.
For an interactive Bash session, read the password without echo and unset it
when the command finishes.

```bash
read -rsp 'Admin password: ' ADMIN_PASSWORD
printf '\n'
ADMIN_PASSWORD="$ADMIN_PASSWORD" ADMIN_PROVISION=CREATE npm run admin:provision
unset ADMIN_PASSWORD
```

Set `MONGODB_URI`, `ADMIN_NAME` and `ADMIN_EMAIL` in that shell before running.
The command refuses existing emails through the unique index. It creates the
Admin and audit record in one transaction. Output contains only the result.

## Mobile configuration and behavior

Copy `servoryx-mobile/.env.example` to the mobile `.env` if absent. Set
`APP_AUDIENCE=CUSTOMER` or `COMPANY` and set `API_ORIGIN` to the host API
origin, without `/api/v1`. The Android emulator uses `http://10.0.2.2:3000`.
A USB device uses `http://127.0.0.1:3000` after `adb reverse tcp:3000 tcp:3000`.
The iOS simulator can use `http://localhost:3000`. Metro uses port 8081
separately. Release requires a valid HTTPS origin. Rebuild after changing public
native config. The existing native projects share one app identity per platform.
P23 owns separate application IDs and packaging.

Android uses the React Native Config Gradle script and CLI autolinking.
The iOS CocoaPods spec generates the config from the mobile project root,
with Keychain, AsyncStorage and NetInfo autolinked through the existing Podfile.

The chats feature uses a separate Keychain service for a bounded snapshot of
recent inbox and timeline pages. The cache is tied to the authenticated account,
its role, the installation, the app audience and the API origin. It is loaded
after session verification. Manager pages also require the current membership,
business and grant scope. Logout clears the snapshot. Access changes discard
affected scoped pages.
Run `bundle exec pod install` from `ios/` on a Mac after the install. Keychain
11 advertises iOS 15.1 and React Native 0.82+ support. These match the existing
source constraints. See [Keychain installation](https://oblador.github.io/react-native-keychain/installation.html)
and [React Native Config](https://github.com/react-native-config/react-native-config).

The configured audience controls the registration choice. Verified server
roles open the appropriate typed Customer, Owner, Manager or Admin shell.
The Customer Account tab shows the signed-in identity, a photo picker and
preview, password change, notifications, reports and sign out. The moon or
sun icon persists the selected appearance on this device. The password flow
invalidates the old sessions and clears local credentials before showing sign-in.
Admin uses More.
Development can still open the component gallery from sign-in.

TanStack Query owns profile data, Zustand holds session status/role and the
connectivity indicator, and Axios uses one session coordinator. Access JWTs
live in memory. The refresh credential and its installation ID live in
Keychain/Keystore, scoped by API origin and audience. AsyncStorage holds theme
and the non-secret installation ID only. NetInfo connects to Query's online
state, and AppState drives foreground refetch. See
[TanStack Query on React Native](https://tanstack.com/query/latest/docs/framework/react/react-native).

Concurrent expired requests await one rotation and retry once. Logout and
revocation abort scoped work, clear query/mutation caches and call registered
session subscription disposers. P16 will register the live socket disconnect
and room cleanup there. A network failure during restoration keeps the saved
credential and shows retry. Logout clears local access even offline and reports
if the API could not end the server session. A refresh response lost after
rotation may require sign-in again because the server treats reuse as replay.

## Dependencies

| Dependency | Version |
| --- | --- |
| TanStack Query, Axios, Zustand | 5.108.7, 1.22.0, 5.1.0 |
| React Hook Form, resolvers, Zod | 7.93.0, 5.4.0, 4.6.7 |
| Keychain, AsyncStorage | 11.0.0, 2.2.0 |
| React Native Config, NetInfo | 1.7.2, 12.0.1 |
| Babel export-namespace transform (dev) | 7.29.17 |

The export-namespace transform handles Zod's ESM exports through Metro. The
Worklets plugin remains last. [Babel transform](https://babeljs.io/docs/babel-plugin-transform-export-namespace-from). API dependencies reuse the existing JWT library
and Node crypto. Password hashing and session rotation design references are
[OWASP password storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
and [RFC 9700 refresh token guidance](https://www.rfc-editor.org/rfc/rfc9700.html).
Current-password verification follows the [OWASP change password guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#change-password-feature).

Android ARM64 debug compilation and Android/iOS JavaScript bundles passed.
Device runtime and the iOS native build remain pending. See [progress](PROGRESS.md)
for commands and evidence. Next phase
is **P06**, public and restricted uploads.
