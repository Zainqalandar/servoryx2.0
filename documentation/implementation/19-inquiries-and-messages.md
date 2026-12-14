# Inquiry and message REST contracts

All routes use the existing `/api/v1` success/error envelopes and Bearer
access tokens. See [API conventions](08-api-foundation.md) and the Inquiries
folder in the [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json).

| Route | Permission and result |
| --- | --- |
| `POST /api/v1/inquiries` | Customer only. Accepts `branchServiceId`, `requestKey`, `body` and optional `attachmentAssetIds`. Returns `{ inquiry, firstMessage }`. |
| `GET /api/v1/inquiries` | Customer's own inbox, Owner's active company inbox, or Manager's assigned branches in the selected `businessId`. Managers must provide `businessId` and have current `INQUIRY_READ` coverage. Optional `businessId` and `branchId` filters narrow the authorized inbox. |
| `GET /api/v1/inquiries/{inquiryId}` | Customer owns the inquiry, Owner owns the active company, or Manager has a live `INQUIRY_READ` grant at its branch or parent business. |
| `GET /api/v1/inquiries/{inquiryId}/messages` | Same permissions as inquiry detail. Returns the paginated history. |
| `POST /api/v1/inquiries/{inquiryId}/messages` | Customer sends text/images to their own conversation. Company replies require its active verified company and current Owner or Manager permissions. Managers need both `INQUIRY_READ` and `INQUIRY_REPLY`. Only authorized company users can send quotations. |

Missing and inaccessible conversations return `404 NOT_FOUND` on direct
detail and message routes. Admin sessions have no general conversation access.
Account, membership and grant state are checked again on protected requests.
Branch, service, business or branch-service deactivation closes the offering to
new inquiries. Existing participants retain old history according to their
current permissions. An inactive company suspends company-side access under the
P09 policy. The Customer retains their own history. The inquiry DTO carries the
original offering names and effective price even when the catalogue changes.

## Writes and retries

- First text is required and trimmed, with a limit of 5,000 characters. The first
  message is `TEXT` with no images or `IMAGE` with the required text as its
  caption. The initial attachment assets must be staged against the selected
  `branchServiceId`.
- Later `TEXT` needs a nonempty `body`. `IMAGE` needs one to five distinct
  assets staged against the exact `inquiryId` and supports a nonempty optional
  `body` as a caption. `QUOTATION` needs `quotation.price` (decimal-string
  `amount` and explicit `currencyCode`), `estimateText` up to 2,000 characters
  and optional `validityNote` up to 500 characters. These are conversation estimates.
- Use the existing `CHAT_IMAGE` [upload and authorized delivery routes](11-media.md).
  Supply asset IDs returned by the uploader's own session. The transaction binds
  them to the message. The response includes restricted references, with no
  delivery URL. Use `POST /api/v1/media/{assetId}/access` to request access.
- Generate one UUID locally for each new logical submission. Keep the same UUID
  and payload for every retry of that submission. Inquiry keys are per Customer.
  Later message keys are per inquiry and sender. UUIDs normalize to lowercase,
  text is trimmed and omitted initial attachment IDs equal an empty list.
  Attachment order is part of the displayed message and its fingerprint.
- First acceptance returns `201`. A matching retry returns `200` with the
  same saved data and a fresh response envelope. Reusing the key with changed
  content returns `409 IDEMPOTENCY_CONFLICT`. An accepted inquiry can be retried
  after offering deactivation. Retries enforce current participant permissions.

An inquiry, its first message, attachment associations and one
`INQUIRY_CREATED` pending event share one MongoDB transaction. Each later
message, its attachments and one `MESSAGE_CREATED` pending event share one
transaction. Event subjects are the inquiry and message IDs respectively, with
no conversation body or provider URL. A matching retry creates no extra events.
P16 owns socket delivery and P17 owns pending-event consumption and push.

## Reading and local checks

Inbox and history use newest-first `createdAt` and `_id`, default 20 and maximum
50. Pass the returned `page.nextCursor` unchanged alongside the same filters
until it is null. Messages include server UTC dates, stable IDs and a
`senderSide` of `CUSTOMER` or `COMPANY`.

In Postman, enter separate local Customer and company access tokens. Select
an enabled public `branchServiceId` from the discovery response and supply
fresh UUIDs for the initial create and message examples. Run the matching and
changed-content retry requests against the same UUID. Stage an image before
using the optional image example. Keep tokens and signed media URLs local.

## Mobile consumer

Open **Contact company** from a company or service profile. From the company
profile, select a business, then an available branch and service. The composer
keeps the selected offering visible and requires a problem description. An
optional image uploads against the branch-service before the inquiry is sent.

Open **Inquiries** in the Customer or Company app. Manager inboxes use the
selected company and business plus the live inquiry grants. History pages
can be loaded from the top of a conversation. The current conversation receives
live replies, and **Refresh messages** can also check saved history. An image
opens through a fresh restricted media ticket. See the
[P16 event and reconnect contract](20-realtime-inquiries.md).
The mobile inbox shows the server's creation time. Search filters the loaded
pages by company, business, branch or service.

If a send cannot be confirmed, retry with the same key and payload. The app
keeps that draft in memory while the screen is open and uses the server's saved
message ID to merge retries and history pages. A reopened conversation loads
the server's saved history. Draft text and private data are scoped to the active
session.
