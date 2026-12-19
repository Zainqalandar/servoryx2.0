# P10 public discovery and profiles APIs

These read-only routes start with `/api/v1/public` and accept anonymous
requests. Search and profile responses use the saved catalogue, coverage
and coordinates. Map rendering and device location permission are independent
of these API requests.

| Method and suffix | Result |
| --- | --- |
| `GET /branches` | Search available branches using business type and location filters. |
| `GET /branch-directory` | Browse shuffled Pakistan branches, search by city/company/branch name, or page the matching saved map pins. |
| `GET /explore/cities` | Supported Pakistani city picker, independent of present inventory. |
| `GET /explore/areas` | Distinct saved coverage labels from eligible branches in the selected city. |
| `GET /explore/branches` | Available branches in one selected city, optional area and category. |
| `GET /explore/services` | Local, public branch-service offers with exact branch pricing. |
| `GET /companies/{companyId}` | Company name, description, public logo and cover refs, safe public contacts, employee count, rating and eligible business summaries. |
| `GET /companies/{companyId}/branches` | Paginated public locations, company-wide branch and city counts, per-branch service counts and the optional selected branch. |
| `GET /businesses/{businessId}` | Business description, type, company summary and rating. |
| `GET /businesses/{businessId}/branches` | Paginated available branches for the business. |
| `GET /branches/{branchId}` | Address, safe phone, coordinates, timezone, local hours, service areas, rating and newest available service preview. |
| `GET /branches/{branchId}/services` | Paginated enabled services with compatible effective prices at this branch. Optional `search` matches a case-insensitive literal name substring before paging; use the next cursor with the same search and branch. |
| `GET /branches/{branchId}/services/{serviceId}` | Service detail, public image ref, effective price and the branch-service ID for a later inquiry. |

## Explore home and service search

- `GET /api/v1/public/explore/feed/branches?seed=explore-1&limit=8` returns public Pakistan branch cards. When a city is selected, the app uses the strict city branch route below.
- `GET /api/v1/public/explore/feed/services?seed=explore-1&cityKey=karachi&areaKey=clifton` returns available offers. Both service list routes include `branchRating`, the branch's visible review average and count, including `{"average":null,"count":0}` for unrated branches.
- Service search accepts `q=leak` (1–160 characters) for a literal, case-insensitive substring of service, company, branch or city name. Shortcuts send `issue=leaks`, `sockets`, `drains` or `lighting`. These match service names within the corresponding trade using a fixed vocabulary. For example, sockets include switches and electrical outlets. An optional query narrows the results before pagination. The branch feed rejects these two parameters.
- Each feed requires a seed of 1–40 letters, digits, underscores or hyphens. A city preference mixes that city, supported nearby cities and the rest of Pakistan. With an area, the first turn is for branches covering it in the chosen city. Empty groups are skipped. Without a city the feed is national and area is invalid. Business type filters both feeds. Keep the same seed and filters with `page.nextCursor`, including search parameters. Refresh starts a new shuffle. Defaults are 12 services and 20 branches, maximum 30. Each page rechecks eligibility and branch pricing.

## City-first Explore

The following location picker and strict city reads share the same public eligibility rules.

- `GET /api/v1/public/explore/cities?q=Karachi` returns canonical `key`, `name`
  and `region`. No term returns featured cities. Search returns up to 20 matches
  and `truncated`; it also finds supported cities without available services.
  The [supported city directory](../../servoryx-api/src/modules/discovery/exploreCities.ts)
  defines approved legacy spellings. Unmapped legacy cities are not guessed or
  moved; they remain accessible in the nationwide directory using the saved name.
- Derive area choices from `GET /api/v1/public/explore/areas?cityKey=karachi&q=Clifton`.
  It returns up to 30 distinct `key`/`name` pairs and `truncated`. A stored area
  is coverage, not a branch address, radius or GPS location.
- Request `GET /api/v1/public/explore/branches?cityKey=karachi&limit=8` for
  the slider and `limit=20` for the list. For service posts use
  `GET /api/v1/public/explore/services?cityKey=karachi&businessType=PLUMBING&areaKey=clifton`.
  Both reads accept the same location/filter shape, with optional `areaKey`
  and `businessType`. The services page defaults to 12, branches to 20; both
  are capped at 30. A supported city with no matches returns an empty page.
- Cursor sessions use a high-water creation timestamp and a newest-first keyset.
  Keep city, area, category and endpoint unchanged with `page.nextCursor`.
  Company interleaving changes presentation within the page, never which
  records get paged. A fresh first-page request starts a new session. Listing
  eligibility is current on every read, including across pages.
- Service entries are keyed by `branchServiceId`. They include company and
  branch context, UTC creation time, a description preview, optional public
  image reference and decimal-string effective price. Disabled offers,
  incompatible prices and inactive or unverified parents do not appear. Use
  the existing branch/service detail and inquiry endpoints for the next action.

Branches use the existing location indexes. Service reads project candidate
branch IDs first and then read the ordered offer stream in the same snapshot;
they recheck branch scope, parents, catalogue and price before the page limit.
The existing branch-offer index serves small candidate sets and the additive
`discovery_offer_feed` partial index serves dense sets. The normal API startup
ensures the index. No data migration or new service is required.

## Filters and paging

Supply `businessType` (`PLUMBING` or `ELECTRICAL`) and `countryCode`.
`city` and `serviceArea` are optional and can be combined. They are exact
matches after NFKC normalization, trimming, collapsing whitespace and
lowercasing. The country code is trimmed and uppercased. A matching area is a
stored coverage label. Results use the saved marker coordinates on each branch.

For example:

```text
GET /api/v1/public/branches?businessType=PLUMBING&countryCode=PK&city=Karachi&serviceArea=Clifton&limit=20
```

Lists sort by creation time descending, then ID descending. The default page
size is 20 and the maximum is 100. Fetch the next page with `page.nextCursor`
and the same normalized filters or parent resource. Cursors bind to that
query and can be used with a new page size. Invalid filters, a malformed
cursor or a cursor from a different query return 400. An unmatched search
returns 200 with an empty page. Public detail and nested lists return 404
when the requested entity is unavailable. A valid continuation past the
last row returns an empty page. Each request reads one snapshot. Changes
between page requests can remove records from subsequent pages.

Company branch pages optionally filter by `businessType`. Their `summary`
still counts every eligible branch of that company and distinct saved cities
by normalized city and country. `selectedBranchId` returns its public branch
summary in `selected` even when the row is outside the current category or
page. A missing, unavailable or unrelated selection returns `selected: null`.
The listing cursor binds to the company and category.

## Pakistan branch directory

The **Branches & map** tab uses the search and marker modes of
`GET /api/v1/public/branch-directory`. It always filters by saved country code
`PK` on the server. It does not search service names, addresses or coverage areas.

| Mode | Example query | Behavior |
| --- | --- | --- |
| `feed` | `?mode=feed&seed=demo-1&limit=20` | Shuffled directory cards across both business types. Keep the same seed through pagination and retry. Change it to reshuffle. Optional `businessType` applies to this mode. |
| `search` | `?mode=search&q=Karachi` | Trimmed, case-insensitive search. An exact eligible city wins first. Otherwise match a literal partial city, company or branch name. Returns `match` and the resolved `city` label or `null`. |
| `markers` | `?mode=markers&q=Karachi&match=city&limit=100` | Same matching criteria, with a compact marker DTO and valid saved coordinates only. Does not return address, pricing, ratings or contacts. |

Send the returned `match` with a search continuation and each marker request.
Send `page.nextCursor` with the same mode and normalized filters. The feed uses
a seed-dependent MongoDB hash of the branch ID with an ID tie-breaker; changing
the seed or category invalidates its cursor. Search and marker pages sort by
creation time, then ID (both descending). Each page reapplies visibility checks.
A branch with an invalid legacy location stays in the result list (`location: null`)
but does not appear in the map results. The maximum page size is 100.

## Visibility and public fields

Public results require an active verified company, active business, active
branch and at least one enabled link to an active service of that same
company and business. Exact branch, company, business and service references
are checked at their joins. The same availability checks are applied to
direct profiles and service details. The effective price uses a compatible
override or the base price if no override is stored. Invalid or mismatched
prices make the offering unavailable. Prices use two-decimal strings in the
branch currency. `priceSource` is `BASE` or `OVERRIDE`. Zero is valid.

Phone and email fields use the published company or branch contact, with
invalid legacy values returned as null. Responses whitelist the public image
reference fields. P06 resolves actual media delivery. Verification files,
ownership and membership records, grants, credentials and sessions stay out
of public DTOs. The rating summary counts visible individual reviews in the
returned company, business or branch scope and rounds their average to one
decimal. A scope without visible reviews returns
`{"average":null,"count":0}`. See [reviews](22-reviews-and-ratings.md) and [public galleries](23-products-and-portfolio.md) for their visibility rules.

## Indexes and verification

The search starts from the active branch index for the supplied country,
city and/or area combination, reads candidates in cursor order, and joins
business and company by ID. Availability uses the branch-service index and
the service ID. It determines visibility before the page limit, and computes
ratings for the resulting page. Explain tests exercise the same search
pipeline and index hint on a disposable replica dataset with 1,600 seeded
branches across country, city and area combinations. The checks inspect all
four search shapes for an indexed cursor, bounded documents examined,
and absence of blocking sort or collection scans.
[MongoDB aggregation lookup guidance](https://www.mongodb.com/docs/manual/reference/operator/aggregation/lookup/#performance-considerations).

Use the Public discovery folder in the
[Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json).
On a test replica with active offerings, set the saved country/city/area.
Search and branch detail examples capture public IDs for the related requests.
