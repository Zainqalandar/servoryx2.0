# P17 — Durable notifications and push

## Worker and history

The API starts the worker after it starts listening on a transaction-capable
MongoDB replica set. Existing inquiry/message and invitation acceptance
transactions publish pending events on commit. Membership revocation and grant
changes also record events in the corresponding authorization transaction.

Workers claim due events and deliveries using optimistic concurrency. A claim has
a 30-second lease, renewed during history fan-out. Expired leases can be reclaimed.
Failures retry after exponential backoff capped at 60 seconds and become inspectable
as `FAILED` after six attempts. One history entry is allowed per recipient and
event. Each entry can have a separate delivery record per device. FCM may accept
a send just before a worker loses its lease or network response. In that case a
retry can send the same alert again. Android notification tags and APNs collapse
IDs use the saved notification ID.

Inquiry notifications exclude the sender and use current conversation-read
authorization. Invitation acceptance goes to the active Owner. Permission
changes can give the affected Manager a generic account notice. List, read,
destination resolution and push each recheck applicable account and scope.
A device binding additionally requires a current session for its account,
installation and audience. The worker suppresses revoked/expired bindings and
disables tokens that FCM reports as unregistered.

## REST and mobile behavior

| Method and path | Result |
| --- | --- |
| `GET /api/v1/notifications` | Current account's visible history, newest first by `createdAt` then ID. Accepts a stable cursor, a bounded limit and optional `unread=true`. |
| `GET /api/v1/notifications/{id}` | Resolve an authorized account or inquiry destination. Unknown, other-account and no-longer-visible IDs return 404. |
| `PATCH /api/v1/notifications/{id}/read` | Mark a visible record read and return its UTC timestamp and destination. Repeats keep the original timestamp. |
| `PUT /api/v1/notification-devices/current` | Bind the current authenticated session's installation to a token for its audience. Requires configured server push. Returns 204. |
| `DELETE /api/v1/notification-devices/current` | Disable notifications for that current device/session. Returns 204. |

Open notification history from **Account → Notifications**. Admins use **More → Notifications**. Use **Enable device
alerts** to request OS permission. Permission denial, transport errors and missing
native Firebase configuration leave the REST history available. Foreground messages
refresh that history. A background or cold-start alert queues an ID for the
authenticated navigator. Before the screen opens the target, the API must accept
the read and resolve the target again. The conversation screens then enforce
their own current authorization. Refresh rotates the server session binding,
token changes re-register it, and logout revokes the server binding and releases
the local Firebase token. Push carries a generic title/message, audience and
notification ID only. The OS is responsible for alert presentation.

On iOS, the scene forwards the ID and audience from a launch notification
response to the same guarded navigator. A REST page may be short or empty
and still include a cursor if its underlying records contained revoked targets.

## Configure optional device alerts

- On the API, set `FCM_PROJECT_ID` and supply Google Application Default
  Credentials via `GOOGLE_APPLICATION_CREDENTIALS` locally or via the deployment
  identity. Use an identity authorized
  to send FCM messages to that project. Keep service-account JSON outside the
  repository and mobile bundle. Without the project ID the worker still creates
  history and registration returns `503 NOT_READY`.
  [Firebase Admin sending](https://firebase.google.com/docs/cloud-messaging/send/admin-sdk)
- On Android, register the actual build's application ID in Firebase and place
  its `google-services.json` in `android/app/` or the matching debug/release source
  set. Build a single audience with the matching config and `APP_AUDIENCE`.
  Distinct Customer/Company builds need distinct application IDs and Firebase
  registrations when distributed side by side. The current development scaffold
  defaults to `com.servoryxmobile`. The Gradle plugin applies when a config is
  present. Android 13+ prompts for `POST_NOTIFICATIONS` when the user enables alerts.
  [RNFirebase native setup](https://rnfirebase.io/)
- On macOS, use the existing CocoaPods target and run `cd ios && bundle exec pod install`.
  Add the Firebase app's `GoogleService-Info.plist` to the correct signed target's
  bundle resources. Enable Push Notifications in Xcode and configure the entitlement
  using the signed target's provisioning profile. The provided `Push.entitlements`
  can be selected via `CODE_SIGN_ENTITLEMENTS=ServoryxMobile/Push.entitlements`
  with `SERVORYX_APS_ENVIRONMENT` set to `development` or `production` for the
  signing configuration. Enable Background Modes → Remote notifications, and
  upload the team's APNs authentication key to Firebase. Customer/Company side-by-side
  builds require separate bundle IDs and Firebase entries. Verify foreground, background
  and cold-start taps on a signed device.
  [Firebase iOS/APNs setup](https://firebase.google.com/docs/cloud-messaging/ios/get-started),
  [RNFirebase messaging](https://rnfirebase.io/messaging/usage)
