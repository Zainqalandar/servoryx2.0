# P08 Owner business, branch and catalogue APIs

All paths below start with `/api/v1/owner/businesses`. Use the access token of
an active Owner whose company is active and verified. The API resolves the
company from the session and checks each business, branch and service within
that company. A record outside the authorized route scope returns 404.

| Method and suffix | Operation |
| --- | --- |
| `GET /` and `POST /` | List business profiles or create a `PLUMBING` or `ELECTRICAL` profile. The company can have one of each type. |
| `GET /{businessId}` and `PATCH /{businessId}` | Read a business or edit an active business's name and description. Business type is fixed after creation. |
| `DELETE /{businessId}` | Deactivate a business and return `204`. Only the company Owner can perform this action. |
| `GET /{businessId}/branches` and `POST /{businessId}/branches` | List or create branches. |
| `GET`, `PATCH`, `DELETE /{businessId}/branches/{branchId}` | Read, edit or deactivate a branch. |
| `GET /{businessId}/services` and `POST /{businessId}/services` | List or create services in the shared business catalogue. |
| `GET`, `PATCH`, `DELETE /{businessId}/services/{serviceId}` | Read, edit or deactivate a service. |
| `GET /{businessId}/service-categories` | List active categories compatible with the business type. |
| `GET /{businessId}/branches/{branchId}/services` | List branch-service links already configured at the branch. |
| `GET`, `PUT /{businessId}/branches/{branchId}/services/{serviceId}` | Read or set availability and price for a same-business service. |

Lists use the existing bounded `limit` and `cursor` query parameters, ordered by
creation time and ID, newest first. Owner lists include inactive business,
branch and service records. Deactivation is idempotent and retains the records,
branch-service links and saved inquiry snapshots. A configured link can still
show `enabled: true` in the Owner view after deactivation. Its computed
`available` is false and it cannot be used for a new inquiry. An inactive
business and its offerings disappear from public discovery. Existing
conversations remain accessible to authorized participants. The inactive
business retains its company's Plumbing or Electrical slot.

## Branches and catalogue

Branch input requires name, address, contact phone, city, 1–50 service areas,
latitude, longitude, IANA timezone or UTC, and seven entries for local weekly
working hours. New branches default to `PK` and `PKR` if the create request
omits the two-letter `countryCode` and `priceCurrencyCode`. Omitting these
fields from an edit keeps the stored values.
Country codes are trimmed and uppercased. City and area display labels are
trimmed, while their separate server-derived keys use Unicode NFKC, collapsed
whitespace, and lowercase. Duplicate normalized service areas fail validation.
Latitude is between −90 and 90. Longitude is between −180 and 180.

Use weekday 0 for Sunday through 6 for Saturday. Each day can contain up to three
intervals. An empty array means closed. Intervals use 24-hour `HH:mm`, and
`overnight: true` means the closing time falls on the next day. The validator
rejects overlaps, including intervals crossing the week boundary.

A new service requires a name, description, base price and a staged
`SERVICE_IMAGE` from the authenticated uploader, scoped to the business. The
service and image attach in one transaction. An image can be replaced by
supplying another staged asset. Category is optional and must match the
business type when assigned. Set `categoryId` to null to clear it. Read category
choices from the scoped list. Category administration is scheduled for P21.

## Branch pricing

`PUT` requires `enabled`. Omit `overridePrice` to keep its saved value, send
`null` to clear it, or supply an amount and currency. A successful first
configuration returns 201 and later updates return 200 with the same link ID.
Disabling an existing link does not delete it.

Send money as a decimal string with two fractional digits, for example
`{"amount":"0.00","currencyCode":"PKR"}`. Storage uses Decimal128. Zero is valid
as a base price and as an override. Only a matching base currency can be
inherited. A supplied override must use the branch currency. There is no
currency conversion. An enabled link with no compatible price returns a
validation error. A branch currency change is rejected if it would leave an
enabled active link without a compatible price. Disable affected links, change
the branch currency, and replace or clear their overrides before re-enabling
them. Before changing a service's base currency, add compatible branch overrides
or disable the affected links.

Responses expose `basePrice`, `overridePrice`, `priceCurrencyCode`,
`effectivePrice`, `priceSource`, `enabled` and `available`.
`priceSource` is `BASE` or `OVERRIDE` on an available link. Unavailable links
return null for both effective price and source. A dormant override can remain
after a currency change. Replace it or clear it before enabling the link again.

Branch currency editing, base-price editing, service and branch deactivation
and link writes share the business revision write in their transactions. A
competing write to that business restarts the transaction with the latest
price and availability state. Link reads calculate prices from one transaction
snapshot. [MongoDB transaction write conflicts](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/#in-progress-transactions-and-write-conflicts).

## Authorization and verification

These routes require an Owner session. The separate P09 Manager routes use
business-scoped `CATALOGUE_MANAGE` and branch-scoped `BRANCH_READ`,
`BRANCH_UPDATE` and `BRANCH_SERVICE_MANAGE`. Business profile setup and branch
creation/deactivation are Owner actions. See the [Manager access contract](14-manager-access.md).

The [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json)
contains an Owner catalogue folder. Use a verified test Owner, and select a
synthetic image for the upload example. Reuse the returned business, branch,
asset and service IDs as local variables. Local live image uploads need the
[P06 provider configuration](11-media.md). Automated API checks use an isolated
replica set with a mock provider.
