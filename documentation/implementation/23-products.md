# P19 — Informational products

Products and materials belong to one business. Their required fields are name,
description and one public image; price is optional and uses decimal-string money
with an explicit currency. A price of `0.00` is valid. Products are informational.

On 21 December 2026 the user removed Portfolio from the product scope. Only
business products remain in the shared showcase module; the removed feature's
routes, posts, upload purpose, Manager action and analytics dimension are retired.
The academic chapters remain a historical baseline; FR-10 is no longer a release
acceptance requirement.

## Customer product viewer

From a business profile, **Products** opens the first published product with its
photo, name, description and price. Swipe the photo, use the previous/next
arrows, or tap a thumbnail to change products. Back returns to the business.
The counter shows a trailing `+` while further catalogue pages are available.
The options menu refreshes the catalogue and lets eligible accounts report the
selected product. A missing price reads **Price not listed**.

The [selected design](../design/business-products/01-photo-slider.png) uses
sample photography. The app displays the public image uploaded for each product.

## Contract

All routes below use `/api/v1` and the existing product URLs. Requests to other
kinds/scopes are no longer registered. Lists are bounded to 1–100 items (default
20), ordered by creation timestamp and ID, with cursors bound to their scope.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/public/showcase/products/BUSINESS/{targetId}` | Published products of a discoverable business. |
| GET | `/public/showcase/products/BUSINESS/{targetId}/{id}` | Published product details. |
| GET | `/company/showcase/products/BUSINESS/{targetId}` | Authorized product management list. |
| GET | `/company/showcase/products/BUSINESS/{targetId}/{id}` | Authorized product details. |
| POST | `/company/showcase/products/BUSINESS/{targetId}` | Atomically create a product and attach its staged photo; stable `requestKey` deduplicates retries. |
| PUT | `/company/showcase/products/BUSINESS/{targetId}/{id}` | Update product presentation and optionally replace its photo. |
| PATCH | `/company/showcase/products/BUSINESS/{targetId}/{id}/visibility` | Publish/unpublish with `{ active: boolean }`. |
| DELETE | `/company/showcase/products/BUSINESS/{targetId}/{id}` | Remove the product from use while retaining report evidence. |

Bodies contain `name`, `description`, `imageAssetId` and optional `price`.
Create also requires `requestKey`. Reusing a key with different content fails.
Public DTOs contain ID, timestamp, name, description, image and nullable price;
management DTOs also include publication/moderation state.

Owners manage their own business products. Managers require current
`PRODUCT_MANAGE` at BUSINESS scope; branch grants never imply catalogue editing.
Writes require a verified active company and current target access. Public lists
and media delivery recheck parent visibility and product publication/moderation.

Media uploads use `PRODUCT_IMAGE` with `businessId`. Only an uploader's staged
photo for that business can be attached; retained images must belong to the same
product. Unpublishing/moderation prevents new anonymous media tickets. Existing
tickets expire under the 60-second media policy. Product report targets retain
stable IDs. No cart, checkout or payment is provided.
