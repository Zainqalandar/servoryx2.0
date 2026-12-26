# P21 Mobile Admin and reporting

The Company build opens Administration after a controlled Admin signs in. Overview shows saved pending verification and open-case counts. The Verification and Reports tabs have paginated queues. Platform records and Service categories are available from Overview. Plumbing and Electrical are the supported release types.

## Verification

Verification uses the existing P07 submission and decision contracts. Admin detail shows the exact submitted revision, its saved profile, prior revision and evidence. The evidence access endpoint requires both the selected submission ID and the specific media asset. A reused document remains linked to its original attachment and can be opened through a revision that includes it. Approve, request correction and reject require a nonempty note and a matching pending submission. Stale concurrent attempts receive `409 CONFLICT`. [Verification contract](12-company-verification.md)

## Submitting and reviewing reports

Customer/company screens can report a visible review, published listing or a permitted conversation message. A sender complaint starts from a related conversation. The API verifies target visibility, current account, ownership, Manager membership and exact action as applicable. History-only conversations remain usable by currently permitted participants. The report form sends a reason and a stable request key. Matching retries return the same receipt. Changing content under that key receives `409`. Your reports lists the submitter’s receipts with status and the resulting target state, when a moderation action changed it.

An Admin starts an open case, then resolves or dismisses the case. A resolution can preserve the target or update its supported moderation state. Resolving a message case records the decision while preserving the conversation record. Each case action records a note and immutable audit entry. A report decision and any target change commit in one transaction. Case and record detail return the latest 30 audit decisions. Previous history remains stored.

Private evidence is the exact reported message and its attached photos. An active Admin may view it only through that report while it is under review. The ticket endpoint binds the report, reported message and attachment, and each ticket is short-lived. Finalizing the case stops new evidence access. Already-issued provider tickets expire at the deadline in the ticket. The generic Admin experience has no conversation list or history endpoint.

## Platform records

Admin record DTOs expose relevant fields for accounts, companies, businesses, branches, services, products and service categories. Account records exclude credentials, session details and chat. Admin accounts require controlled provisioning and are protected from the account moderation action.

- Open **Accounts and listings** from **Overview** or **More**. Each record has its own detail layout. **History** opens the latest audit entries. **Manage status** displays the affected record and requires a note before saving. A conflicting decision keeps the draft for review after reload. Admin accounts and removed products have no status action.
- Company details reuse the Customer **Branches** and **About** tabs and map. Branch summaries carry nullable `coordinates`. The map shows loaded locations, including disabled branches. Totals come from the Admin record pages for each business. Select a pin or row, then **View branch** for address, working hours in the branch timezone, coverage and contact. **About** opens the owner and business records. The business catalogue links to the scoped service and product lists.
- Detail responses include related names, trade, up to two company businesses and business catalogue totals in `details`. For example, `GET /api/v1/admin/records/BUSINESS/{id}` returns `details.companyName` and `details.catalogue` with `services` and `products` counts. The optional display media are public image references in `details.logo`, `details.cover` and `details.image`. They still use the media delivery checks. Unavailable photos do not prevent inspection. The mobile reader accepts the previous response during rollout and falls back to record links.
- **More** also provides Edit profile, Notifications, Dark mode and Sign out. The [design reference](../design/admin-record-details/plan.md) uses example data. The app uses server records, device safe areas and UTC audit timestamps.
- The selected record type shows its total above the list, including on the Service categories screen. The list response includes `data.total` for the selected type, optional parent and search across cursor pages. Active and inactive records are both counted.
- Search accepts a case-insensitive literal `q` up to 160 characters. All types match the record name. Accounts also match email, branches match city, and businesses and categories match business type. A cursor belongs to the type, parent and search that produced it.
- Blocking an account invalidates existing access and refresh credentials through the account authorization version. Existing sockets are disconnected after commit. Blocking an Owner also deactivates the company. Unblocking preserves the saved verification result and the company’s deactivated state. Reactivation requires an active Owner and an explicit audited company decision.
- Company, business, branch and service deactivation prevents new public operations through the affected records. Existing references and historical records remain stored.
- Review hiding or removal immediately excludes that review from source-based public and analytics totals. Visible reviews can be hidden or removed, and hidden reviews can be restored. Removal is terminal.
- Product moderation uses a status alongside the company’s publication setting. Restoring moderation visibility preserves the original publication setting.
- Service category names are normalized and unique within each type. Rename and activation changes are audited. Deactivation keeps saved references and excludes the category from new assignments.
- In **Overview → Service categories → category**, **Delete category** permanently removes an unused category after confirmation and records the Admin action. Categories assigned to any service, including inactive services, can be deactivated or unassigned before deletion. Deletion and new assignments are coordinated in MongoDB transactions.

## Contracts

| Purpose | API |
| --- | --- |
| Submit and list own reports | `POST /api/v1/reports`, `GET /api/v1/reports` |
| Admin workload | `GET /api/v1/admin/overview` |
| Case list, detail and decision | `GET /api/v1/admin/reports`, `GET /api/v1/admin/reports/{id}`, `POST /api/v1/admin/reports/{id}/decision` |
| Restricted evidence ticket | `POST /api/v1/admin/reports/{id}/evidence/{assetId}/access`, `POST /api/v1/admin/verification-submissions/{id}/evidence/{assetId}/access` |
| Admin record list, detail and decision | `GET /api/v1/admin/records/{kind}`, `GET /api/v1/admin/records/{kind}/{id}`, `POST /api/v1/admin/records/{kind}/{id}/decision` |
| Create and rename categories | `POST /api/v1/admin/service-categories`, `PATCH /api/v1/admin/service-categories/{id}` |
| Delete unused category | `DELETE /api/v1/admin/service-categories/{id}` returns `204` for success or retry, `404` for an unknown category, and `409 CONFLICT` with detail code `category_in_use` when assigned |

All lists enforce bounded cursors, newest-first UTC creation time with descending ID for ties, and current role. Admin record list cursors also bind the kind and parent, and report list cursors bind account, audience and status. Errors use the existing typed envelope. [OpenAPI implementation](../../servoryx-api/src/modules/moderation/openapi.ts)
