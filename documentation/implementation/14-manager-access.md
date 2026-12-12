# P09 Manager invitations and scoped access APIs

All paths below start with `/api/v1`. An active Owner of an active verified
company manages access to that company. Use a COMPANY session.

## Invitations

| Method and path | Operation |
| --- | --- |
| `POST /owner/invitations` | Issue one pending invitation for an email at this company. Returns the token and shareable link once. |
| `GET /owner/invitations` | List invitation metadata and proposed grants with cursor pagination. |
| `DELETE /owner/invitations/{invitationId}` | Revoke an unused invitation. Revoke an accepted membership through its membership endpoint. |
| `POST /invitations/enroll` | Create a new Manager with the invited email, name, password and token. Sign in through the Company audience after enrollment. |
| `POST /invitations/accept` | Accept with a current Manager session and the token. The API uses the authenticated account's email. |

Send an email and 1–100 distinct targets in `grants`. Each target uses `scope`
(`BUSINESS` or `BRANCH`), `targetId`, and the required `actions`.
`expiresInHours` defaults to 48 and can be set from 1 to 168. The server derives
expiry, company and issuer. The intended email is trimmed and lowercased.

Token generation uses 32 random bytes. The server stores a SHA-256 digest and
returns the raw token only from issue. Tokens are single-use and are submitted
in a JSON request body. The one-time link carries the token in its fragment.
The [P13 mobile runbook](18-manager-workspace-mobile.md) covers native link handling.
Share the link directly with the intended recipient. Invitation lists and audit/outbox records
omit the token, link and hash. [OWASP guidance on single-use URL tokens](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html#url-tokens).

Unknown, expired, revoked, accepted and wrong-email tokens return 404. A valid
invite cannot create a second account or convert an existing Customer, Owner
or Admin into a Manager. An existing Manager signs in and accepts. Each company
has its own membership. An active membership is changed through grant
management. A revoked membership can be re-invited and gets only the new
proposal upon acceptance.

The service transitions elapsed pending invitations to expired before
reissuing. Acceptance revalidates the issuer, verified company, intended
account and proposed targets. The invitation, optional new account, membership,
grants, audit record and acceptance event commit together. A failed acceptance
leaves the invitation unconsumed. IP limits are separate for issuance,
enrollment and acceptance.

## Memberships and grants

| Method and path | Operation |
| --- | --- |
| `GET /owner/memberships` | List the company's Managers, including revoked memberships. |
| `DELETE /owner/memberships/{membershipId}` | Revoke the membership and deactivate its grants. |
| `GET /owner/memberships/{membershipId}/grants` | Read grants for the owned membership, including revoked grants. |
| `PUT /owner/memberships/{membershipId}/grants` | Create or replace one scope/target's action set. The target identifies the grant. |
| `DELETE /owner/memberships/{membershipId}/grants/{grantId}` | Revoke one grant. |
| `GET /manager/memberships` | List my active memberships and company names. |
| `GET /manager/memberships/{membershipId}/grants` | List my active grant records. Includes scoped parent ID/name/type, target name and active-target eligibility. Owner grant lists expose the same scope labels. |

Revocation remains scoped to the company or grant. A valid session can still
access other companies where it has permission. A new authorization check
re-reads account, company, membership, grant and target state. Manager catalogue
writes fence their membership inside the transaction so they serialize with
changes or revocation to that membership. The access service persists a revocation
event for future socket/notification consumers. Existing signed media links keep
their P06 expiry. New media access requests recheck authorization.

A business grant can cover its current and future child branches for the exact
action. A branch grant cannot authorize shared catalogue editing or a
full-business analytics read. Required read actions and allowed scope/action
combinations are validated on issue and update. The
[authorization registry](02-database-plan.md#action-registry-and-inheritance)
lists the complete action set.

Manager catalogue paths use `/manager/businesses/{businessId}`.
`BRANCH_READ` permits branch and branch-offering reads, and branch lists are
filtered before pagination. `BRANCH_UPDATE` permits branch edits.
`BRANCH_SERVICE_MANAGE` permits branch-service configuration.
`CATALOGUE_MANAGE` at the business permits shared service reads and edits,
including the compatible category list. Managers have no company profile,
verification, branch creation/deactivation or invitation management endpoints.
The branch `/service-options` list and `/service-options/{serviceId}` detail
require `BRANCH_SERVICE_MANAGE`. They expose only the service name, base
price, active flag and that branch's configured offering or null. Use them
to enable an unconfigured service without shared catalogue access.
The same policy resolves chat media permissions from the inquiry's actual
branch and business. Admin verification document access follows P07.

Use the Manager access folder in the
[Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json).
Provide local Owner and Manager sessions separately and keep one-time
credentials local. The API tests run against disposable MongoDB replicas.
