# P06 media setup and access

## Provider setup

Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` in
the **API** environment and restart it on the P04 replica set. Store the values
in the existing ignored server environment or a secret manager. The API
accepts all three together or none. An unconfigured provider returns
`503 MEDIA_UNAVAILABLE` for operations requiring its storage. Health, database
readiness and accounts remain usable. Credentials and private download links
stay out of mobile configuration, logs and exported Postman runs.

All writes use Cloudinary's `authenticated` delivery type with a server-generated
opaque ID, no overwrite, and no public upload endpoint or unsigned preset in the
app. Use authenticated originals and derivatives for this product environment.
The download endpoint signs the original through the Cloudinary API, with a
60-second expiry. A signed URL is a bearer credential for its lifetime.
Revocation stops new grants immediately. A previously issued grant can remain
valid until it expires or the object is deleted. PDF preview opens the system's
PDF handler through the signed download link. Image preview is cleared from the
app on expiry or session cleanup. Local copies a user opens or saves remain
subject to the device's controls.

For a live check, use a test Cloudinary product environment, test accounts and
synthetic image/PDF files. Check that the unsigned original and an unsigned
transformation both fail, including a direct derivative URL for an uploaded
restricted image. Confirm the authorized link works, fails after expiry, and
cannot be renewed by an outsider. Confirm authenticated raw PDF downloads are
enabled for the Cloudinary account. Remove the test assets after checking.
The API suite uses an injected provider and the SDK signer offline. The current
results are in [progress](PROGRESS.md).

Provider details are in the [Cloudinary access-control guide](https://cloudinary.com/documentation/control_access_to_media)
and the [Upload API](https://cloudinary.com/documentation/image_upload_api_reference).

## Private chat voice notes

For an existing inquiry, upload one `CHAT_VOICE` part with `inquiryId` and
its own upload UUID. The server accepts WAV (`audio/wav` or `audio/x-wav`)
up to 4 MiB, 16 kHz mono signed 16-bit PCM, from 0.5 through 120 seconds.
It validates the RIFF chunks, strips ancillary data, and computes duration
and 32 normalized waveform peaks from the samples. Cloudinary stores an
authenticated raw `.wav`. Check that authenticated raw downloads work with
the selected provider account. [Message submission](19-inquiries-and-messages.md)
binds the asset to the sender and exact inquiry. Ordinary media access never
grants Admins chat playback.

The React Native bridge uses [Android AudioRecord](https://developer.android.com/reference/android/media/AudioRecord)
and [Apple AVAudioRecorder](https://developer.apple.com/documentation/avfaudio/avaudiorecorder).
Rebuild the native app after pulling the bridge. Android declares an optional
microphone and requests `RECORD_AUDIO` on tap. iOS includes
`NSMicrophoneUsageDescription`. Recordings use the app's private temporary
directory. Discarding a recording, completing a send or leaving the screen
clears the temporary recording. Playback requests a fresh short-lived
ticket and stops when the app goes into the background.

## Local demo images

On the local `servoryx_demo` API on MongoDB port `27018`, set
`DEMO_MEDIA_DIRECTORY=../.cache/demo-meridian-media` in the ignored API `.env`
when that directory holds the generated logo and service WebP files.
Restart the API and reload the debug mobile app. Meridian's original logo and
service photos use that directory. The 12 product photos are bundled in
`demo-media/meridian-products` and require no extra configuration. Both the
ticket and the download check the product attachment, business, company and
current publication status. The marketplace batches' 42
branded logos and 190 service-specific photos are bundled in the API's
`demo-media/marketplace/artwork-v2` directory and do not need this setting.
Re-run the marketplace seed once to replace the original stock artwork on an
existing local demo. It skips listings whose media was already edited. All sources
are limited to the local development API and the API rechecks the live
attachment and visibility on every download. Cloudinary still handles hosted
media and uploads.

## HTTP contract

- `POST /api/v1/media` requires an active bearer session and one multipart part
  named `file` alongside `purpose`, a UUID `requestKey` and any required scope
  IDs. Unknown fields fail validation. JPEG, PNG and WebP are fully decoded and
  rewritten as WebP with metadata removed. Images are limited to 5 MiB, one
  frame and 24 MP at input. Supported verification PDFs are limited to 10 MiB,
  1–30 pages and a bounded parse. Encrypted files and recognized active
  PDF constructs such as JavaScript, forms and embedded files are rejected.
  This is file validation and image normalization. There is no malware scanner.
- `GET /api/v1/media?purpose=...` lists the current uploader's staged files for
  one purpose and scope using bounded cursor pages. This is how an Owner
  retrieves earlier verification uploads after leaving the screen or restarting.
  Responses omit file names, raw storage IDs and provider links.
- `POST /api/v1/media/{assetId}/access` returns a no-store URL, MIME type and UTC
  expiry. Published public media can be requested anonymously. A staged upload
  is visible only to its active uploader with current scope. Attached
  verification is visible to its Owner and active Admins; attached chat media
  is visible to the inquiry Customer, Company Owner and Managers with the
  applicable live read permission. Admin evidence access uses the separate
  report route and requires the exact reported message under review. Missing and forbidden media resolve to `404` for an otherwise
  valid requester.
- An active Customer stages `ACCOUNT_PHOTO` without scope IDs and attaches it
  with `PUT /api/v1/me/photo`. The upload stays restricted. Only the Customer
  whose account references that photo can request its signed download. Photo
  replacement revokes the old reference in the same database transaction.
  Superseded provider objects remain authenticated and can be reconciled
  through the managed `REVOKED` records.
- `DELETE /api/v1/media/{assetId}` marks the caller's staged upload revoked before
  deleting it from storage. The same call retries provider failures. Attached
  media removal requires the parent workflow. Provider outages may leave
  authenticated objects awaiting reconciliation. Check `media_reconcile` events
  and `REVOKED` managed records without `providerDeletedAt` before deleting
  anything in the provider console. Automatic orphan cleanup is deferred.

The same uploader, request key, scope and exact bytes return the existing
asset after retry. A key used with different content or scope yields `409`.
Cancelling on mobile stops the transfer at the client. If the server already
received the file, retry recovers the result and the staged list can find it.
Upload handling accepts up to four simultaneous uploads per API process and
12 per minute per IP alongside the existing application limit.

## Attachment contract for subsequent phases

- Company logo/cover and verification uploads accept an active Owner before
  company creation. The parent attachment binds provisional media to that
  Owner's company. Service/product uploads take `businessId`.
  Manager rights for the selected business and action are checked. Chat takes
  exactly one `inquiryId` or `branchServiceId`. The latter is for a Customer's
  first inquiry, and binds only to that customer's inquiry for that offering.
- Use the authenticated actor ID to set `parent.$locals.mediaActorId` and save
  the parent with its proposed `MediaRef` inside an `inTransaction` callback.
  In that same callback call
  `mediaService.attach(actorId, ref.assetId, expectedPurpose, parent._id, session)`
  for each new reference. Propagate failures so both writes roll back.
  The helper reauthorizes the actor, verifies that the exact target references
  the asset and changes `UPLOADED` to `ATTACHED`. Parent workflows own their
  reference counts, uniqueness, state and detach policy. The media REST API
  never accepts arbitrary attachment destinations.
- Company, business and target publication are checked before issuing public
  links. Staging a logo, cover or catalogue image alone never
  publishes it. See the [database plan](02-database-plan.md).

## Mobile native setup

- Android builds continue to target SDK 37 with min SDK 24. Image Picker 8.3.0
  compiles against SDK Platform 35. Install `platforms/android-35` alongside
  `platforms/android-37.0` using the existing setup guide.
- Android photo selection uses the system photo picker or its AndroidX
  fallback. The manifest requests the optional Google Play photo picker backport. Document selection uses the system document picker. The app does
  not request Camera, media library, broad storage or microphone permissions.
- On macOS, use the existing CocoaPods workflow with both packages installed
  and rebuild. `NSPhotoLibraryUsageDescription` describes choosing a photo;
  the document picker uses the system Files UI. This phase adds no camera or
  microphone action. See [local setup](06-local-setup.md),
  [Image Picker](https://github.com/react-native-image-picker/react-native-image-picker)
  and [Documents Picker](https://react-native-documents.github.io/docs/install).
