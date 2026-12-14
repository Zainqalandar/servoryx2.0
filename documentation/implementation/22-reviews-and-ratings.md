# P18 — Inquiry reviews and ratings

## Submit and reopen a review

A signed-in Customer opens an owned conversation and selects **Review this
inquiry**. Enter a whole rating from 1 to 5 and written feedback of up to 3,000
characters. The server derives the company, business, branch and service from
the accepted inquiry. Review eligibility follows ownership and remains available
if the original offering is disabled. One review per inquiry is enforced by
a database unique index.

The request trims leading and trailing whitespace. A repeat with the same
rating and trimmed text returns the saved state, including when two writes race.
Changing either value after a successful submission returns `409 CONFLICT`.
A failed request leaves both form fields available for retry. A review hidden
or removed by moderation still occupies its inquiry slot and the Customer sees
the submitted state without the review content.

## Read feedback

| Request under `/api/v1` | Behavior |
| --- | --- |
| `GET /inquiries/{inquiryId}/review` | Returns `{ submitted, review }` for the owning Customer. `review` is null when there is no visible review. |
| `POST /inquiries/{inquiryId}/review` | Accepts `{ stars, text }` and returns the same state with HTTP 201 on creation or 200 on exact replay. |
| `GET /public/companies/{id}/reviews` | Anonymous review page and rating for a discoverable company. |
| `GET /public/businesses/{id}/reviews` | Anonymous review page and rating for a discoverable business. |
| `GET /public/branches/{id}/reviews` | Anonymous review page and rating for a discoverable branch. |
| `GET /company/feedback/{scope}/{id}` | Company Owner or Manager feedback with historical branch and service labels. `scope` is `COMPANY`, `BUSINESS` or `BRANCH`. |

A list returns `scopeName`, `rating`, `items` and `page`. Reviews are sorted
newest by UTC `createdAt` and descending ID. The limit defaults to 20 and is
bounded to 100. Cursors are bound to the same visibility mode and selected
scope, and private cursors are bound to the signed-in account. A cursor gives
its holder no access to an otherwise inaccessible scope.

A review DTO has a stable review ID, stars, text and UTC creation time.
Company feedback adds historical branch and service labels. Customer identity,
inquiry IDs and moderation fields are omitted from list responses. The stable
ID is the future P21 report target with type `REVIEW`. P21 will implement
report creation and moderation actions.

Owners can read feedback at their company, business and branch scopes.
Managers need an active membership and `REVIEW_READ` at the requested scope.
Business grants include child branches. Branch grants give feedback for that
branch alone. Access is checked again on each request, including later pages.
The mobile feedback view checks access while open and drops the visible
feedback when access is revoked.

## Rating arithmetic and availability

The three review lists and the existing public profile ratings use the same
eligible source records. Only visible reviews contribute. Ratings are rounded
to one decimal place after dividing the sum of individual stars by the count.
One 5-star review and nine 1-star reviews yield `{ "average": 1.4, "count": 10 }`.
An empty source returns `{ "average": null, "count": 0 }`. The summary is
independent of the current page.

Public review routes follow the existing public listing rules. A deactivated
branch stops exposing its own public page. Its visible inquiry reviews remain
part of the historical rating at publicly available parent scopes and remain
accessible as authorized company feedback. Hiding or removing a review
immediately affects subsequent public and company feedback responses.
