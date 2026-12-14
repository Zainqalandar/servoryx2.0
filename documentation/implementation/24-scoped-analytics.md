# P20 scoped analytics

Open **View company analytics** from Owner Overview. Managers with an analytics grant can open **View analytics** from their current company Overview and pick another authorized scope. The app offers the last 7, 30 or 90 UTC days and a text version of daily chart values.

## API and access

| Operation | Query | Result |
| --- | --- | --- |
| `GET /api/v1/company/analytics/scopes` | `level=COMPANY\|BUSINESS\|BRANCH`, optional `limit` and `cursor` | Paginated ID, level, scope name and relevant parent names |
| `GET /api/v1/company/analytics/{scope}/{id}` | Required `from` and `to`, both `YYYY-MM-DD` | Scope, period, inquiries, enabled services, rating, views and daily trend |

The half-open UTC range includes `from` at midnight and ends before `to` at midnight. It spans 1 to 90 days and can include today. For example, `from=2026-12-08&to=2026-12-15` includes 8–14 December. Each response has one row per UTC day, including zero-activity days. Scope pages use descending creation time and ID, with an account- and level-bound cursor.

Owners can access their active company's company, business and branch scopes. Managers need an active membership and the exact `ANALYTICS_READ` action. A business grant covers the business total and its child branches. Branch grants cover their individual branches, even when all branches are assigned. Manager company scope lists are empty. Unknown and unauthorized dashboard targets return `403 FORBIDDEN`. Reads recheck authorization and aggregate within the same snapshot. Inactive businesses and branches retain historical activity under an active company for current authorized accounts.

## Metric definitions

| Metric | Source and interpretation |
| --- | --- |
| Inquiries | Accepted inquiries created in the period. Retries use the same saved inquiry. Deactivating an offering preserves its historical inquiries. |
| Rating and feedback count | Individual reviews created in the period and currently visible with valid stars. The average is rounded to one decimal. Zero eligible reviews gives `{ "average": null, "count": 0 }`. |
| Enabled services | Current available branch-service offerings at read time. Requires public parent eligibility, an enabled link, an active same-scope service and a valid effective price in the branch currency. A service offered at two branches contributes two offerings. |
| Views | Successful public detail GETs for company, business, branch, branch service, product and portfolio. Repeat requests count. Search, lists, reviews, HEAD requests, private previews and rejected requests are outside this metric. |

Views count requests from the start of collection. Existing inquiries and reviews are included through their source records. Public reads continue if the view write fails. That failure is logged by event type. The view ledger holds a subject ID, derived scope and timestamp. It collects no viewer identifier, IP address, request body, private content or search term. The dashboard reports aggregate counts. It has no visitor metric.

A business profile or business product belongs at business and company level. A branch profile, service detail or branch portfolio detail contributes at branch, business and company level. Company portfolio activity stays companywide. Portfolio details follow the scope of their saved post. The series reads from indexed scopes and periods before grouping.

Inquiry and review writes record a source-backed activity row in the same transaction as the domain and pending event records. Unique indexes protect both source event and subject IDs. The dashboard derives their totals from the canonical collections so that historical records and current moderation state are represented once.

The Postman collection includes scope listing, dashboard read and a Manager denial example. [OpenAPI implementation](../../servoryx-api/src/modules/analytics/openapi.ts)
