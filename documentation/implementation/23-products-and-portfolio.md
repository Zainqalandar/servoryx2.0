# P19 — Products and scoped portfolio

Products and materials belong to one business. The required fields are a name,
description and one staged image. Set a price with a decimal-string amount and
an explicit ISO currency code. Omit the price or send `null` to leave it unset.
A price of `0.00` is valid.
The Customer product page provides listing information.

Portfolio posts live directly at a company, business or branch. Each post has
a caption and one to ten distinct staged images. Parent profiles link to the
gallery for their own scope. Posts stay at the scope where they were created.

## Contract

All paths below use `/api/v1`. The scope path segment is `COMPANY`, `BUSINESS`
or `BRANCH`. The kind is `products` or `portfolio`; `products` uses `BUSINESS`.

| Method and suffix | Behavior |
| --- | --- |
| `GET /public/showcase/{kind}/{scope}/{targetId}` | Published gallery page for a discoverable parent. |
| `GET /public/showcase/{kind}/{scope}/{targetId}/{id}` | Public item details under that exact parent. |
| `GET /company/showcase/{kind}/{scope}/{targetId}` | Authorized workspace page with publication and moderation state. |
| `GET /company/showcase/{kind}/{scope}/{targetId}/{id}` | Authorized details for editing. |
| `POST /company/showcase/{kind}/{scope}/{targetId}` | Create and attach staged media atomically. Reuse the same UUID `requestKey` and input after a lost response. First save returns 201, matching replay returns 200, and changed input on the same key returns 409. |
| `PUT /company/showcase/{kind}/{scope}/{targetId}/{id}` | Replace editable fields. Send the current asset ID to retain an image, or a new staged asset ID to replace it. |
| `PATCH /company/showcase/{kind}/{scope}/{targetId}/{id}/visibility` | Set `{ active: true }` to publish or `{ active: false }` to unpublish. |
| `DELETE /company/showcase/{kind}/{scope}/{targetId}/{id}` | Remove the item from use. The original record and media metadata stay available for future report investigation. |

Product bodies contain `name`, `description`, `imageAssetId` and `price`.
Portfolio bodies contain `caption` and `mediaAssetIds` in display order.
List pages are ordered by newest `createdAt` and descending ID. Scope-bound
cursors use an optional limit of 1–100 with a default of 20. The public DTOs
include record ID, timestamps and the visible content fields. Provider IDs,
signed URLs, uploader IDs, publication flags, moderation state and request keys
are excluded from public DTOs.

An Owner manages their own company's scopes. A Manager needs the current
`PRODUCT_MANAGE` business grant or `POST_MANAGE` at the portfolio target. A
business `POST_MANAGE` grant includes its child branches. Branch grants cannot
authorize product writes or company posts. Operational writes require a verified,
active company. Publish and content edits also require an active target.

## Media and report evidence

Use P06 multipart uploads. A product image uses `PRODUCT_IMAGE` and
`businessId`. A portfolio image uses `PORTFOLIO_MEDIA`,
`portfolioScope` and `portfolioTargetId`. The server checks current access at
upload time and again at attachment. Only the uploader can attach an unused
asset, and already attached photos can be retained on the same record.
Legacy business-only staged portfolio uploads can attach to a business post
for that business. A branch or company post needs a freshly scoped upload.

Unpublishing, removing or moderating content prevents new anonymous image
tickets. Previously issued tickets expire under the existing 60-second media
policy. A moderation-hidden item stays hidden even if its Owner publishes it.
Replaced media metadata and provider objects remain available for retention and
bounded P21 moderation. No Owner or Manager action erases evidence or restores
a removed record. Stable item IDs correspond to `PRODUCT` and `PORTFOLIO`
report targets. Report creation and moderator evidence access are handled in P21.
