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
| `POST /api/v1/inquiries/{inquiryId}/messages` | Customers can send text, photos and voice notes to their own conversation. Company replies require its active verified company and current Owner or Manager permissions. Managers need both `INQUIRY_READ` and `INQUIRY_REPLY`. Only authorized company users can send quotations. |

## Branch chats

The Messages inbox groups authorized inquiries by customer and branch.
Different branches of the same company stay separate even when they share a
Manager. No conversation migration or manager assignment is required. Each
discussion retains its own inquiry ID, branch-service, original price, media
authorization, retry keys and review eligibility.

| Route | Permission and result |
| --- | --- |
| `GET /api/v1/conversations` | Same access as the inquiry inbox. Returns the latest entry per chat and `unreadChats` and `unreadMessages` totals. Optional `businessId`, `branchId`, `branchServiceId`, `q`, `filter`, `limit` and `cursor`. Managers must supply `businessId`. |
| `GET /api/v1/conversations/branches` | Owner and Manager only. Paged branch choices with authorized history. Accepts `businessId` (required for Managers), `branchId`, `limit` and `cursor`. |
| `GET /api/v1/inquiries/{inquiryId}/timeline` | Checks read access to the selected inquiry and derives the customer, company, business and branch. Returns a mixed, paged message history. Optional `kind=IMAGE` or `kind=QUOTATION` filters the history. |
| `GET /api/v1/inquiries/{inquiryId}/discussions` | Same scope, one latest entry per inquiry. Accepts `limit` and `cursor`. |
| `POST /api/v1/inquiries/{inquiryId}/read` | Body `{ "messageId": "…", "status": "DELIVERED" }` records receipt of incoming history through that message. `status: "SEEN"` or an omitted status advances this viewer’s read position and implies delivery. The route checks current access and exact inquiry membership. Repeating an earlier position is safe. Returns `{ recorded: true }`. |

The server sorts chats by the latest committed message. Search is literal,
case-insensitive and limited to 120 characters. It includes company, business,
branch, city and service names, including older discussions in the chat.
Company users can also search customer names. An exact `branchServiceId`
narrows discussions before grouping so service details can resume a discussion.
The `first` flag identifies the opening message. Saved offering names and
prices remain available after deactivation. Current public images require the
relevant listing to be available. Only company viewers receive staff bylines
and customer names. Private account photos stay private.

The default filter is `all`. The `unread` filter uses incoming messages beyond
the viewer’s position in each discussion. Without a read position, incoming
history starts unread. The server derives the timestamp from the stored message
and compares `(createdAt, _id)` in a transaction. One Manager reading does
not clear a colleague’s badge. The company-only `unanswered` filter means the
latest message in the branch chat came from the Customer. Any authorized team
reply clears that state. Totals reflect scope and search before filtering
and pagination. Opening a push notification and reading chat history have
independent state.

The unfiltered timeline includes `receipt` for outgoing messages. `SENT`
means the API saved the message, `DELIVERED` means the other side’s app
acknowledged receipt through that message, and `SEEN` means the other
side advanced its read position. Any authorized company reader can acknowledge
a customer message. Each account’s unread count remains personal. Incoming
messages have a null receipt. Push delivery leaves chat receipts untouched.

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
- A later `VOICE` message requires exactly one `CHAT_VOICE` asset for the
  sender and inquiry. Send `kind`, `requestKey` and `attachmentAssetIds` only.
  The response includes one restricted raw reference and a `voice` object with
  `durationMs` and `waveform` (32 integers from 0 through 100). The server
  derives both values from PCM. History, inbox and live events use this DTO.
- Use the existing [upload and authorized delivery routes](11-media.md) for
  `CHAT_IMAGE` and `CHAT_VOICE`.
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
using the optional image example. For audio, run **Stage a voice note** with
a WAV file and `inquiryVoiceUploadKey`, set `inquiryVoiceId` to the returned
asset ID, then **Send a voice note** with a separate `inquiryVoiceKey`.
Keep tokens and signed media URLs local.

## Mobile consumer

1. From **Explore → Service details**, tap **Message company**. The company
   profile also offers **Message company** with a business, branch and service
   chooser. Opening a chat creates no record. A matching branch-service resumes
   its most recent discussion. A new service opens a draft alongside any
   existing branch history.
2. Type the required first text and optionally attach a photo. The composer
   shows the selected service and branch. Once sent, the service card travels
   with the opening message on both sides. Use the **Service** chip to
   choose the reply target or **New discussion** to start another topic,
   even for the same service. Finish a pending draft before switching.
3. Open **Messages** to search or filter chats. Owners can see all company
   branches, including branches without Managers. Managers choose among
   their memberships and businesses and see only authorized branches.
   Reply requires its own grant. The tab displays unread messages. The
   **Unread** chip counts chats. Incoming items advance the read position
   when visible in a focused foreground conversation.
4. Tap the chat identity for **Shared photos** and **Estimates**. Customers
   can tap **View service** here to open the Explore service details for the
   currently selected discussion and branch. Tap a photo in a message to
   enlarge it. Company users with reply access can
   tap **Estimate** beside **Service** to send a quotation.
5. In an existing discussion, **+** opens the system photo picker. Selecting
   one supported photo sends it immediately. Cancelling sends nothing.
   Typed text remains a separate draft. Tap the mic for voice recording,
   the trash icon to discard or the send button to finish and send. At
   two minutes recording stops and waits for that decision. Play requests
   a fresh private media ticket. Only one note plays at a time.
6. A local outgoing bubble shows a small clock during upload and server
   confirmation. The send icon stays in place.
   Retrying after an upload timeout uses the same upload key. Retrying a
   message after upload reuses the asset and message key.
   One tick means sent, two mean delivered and two blue ticks mean seen.
   Socket and reconnect updates refresh in the background. Pull-to-refresh
   shows progress only when requested. Scroll up for older messages. See the
   [live inbox and reconnect contract](20-realtime-inquiries.md).

Recently opened chats render their saved pages from memory. After a full app
restart and a successful session restore, the default inbox and recently
loaded chat pages can also render from a bounded encrypted device snapshot.
Reopening silently recovers messages after the saved inquiry cursor and
checks recent branch activity for other discussions and receipt changes.
The inbox uses a spinner for a manual pull-to-refresh. Initial uncached
queries still display a loading state. A transient network, 429 or server error
on a chat query gets one automatic retry. Throttled requests use the server’s
numeric Retry-After delay when available. Access denials still retire the chat.
The inbox and chat share delivery acknowledgements for the same saved message.
The sender applies live receipt updates directly to outgoing bubbles.

Keep the same key and payload when retrying an unconfirmed send. Drafts stay
in memory while the screen is open. The app merges retries and live updates
by saved message ID and reloads server history when the conversation reopens.
