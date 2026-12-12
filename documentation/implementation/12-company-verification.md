# P07 company profile and verification

## Owner requests

Use a COMPANY access token for an active Owner. All paths below start with
`/api/v1`.

| Method and path | Result |
| --- | --- |
| `POST /owner/company` | Create the Owner's single company in `DRAFT`. |
| `GET /owner/company` | Retrieve the Owner's profile, verification status and current discovery eligibility. |
| `PATCH /owner/company` | Update selected profile fields. Editing requires an active company in `DRAFT`, `CORRECTION_REQUIRED` or `VERIFIED`. |
| `POST /owner/company/verification-submissions` | Submit evidence or a corrected revision. |
| `GET /owner/company/verification-submissions` | List the Owner's submissions, newest first, with a bounded cursor page. |
| `GET /owner/company/verification-submissions/{submissionId}` | Read the submitted profile snapshot, evidence references, review date and decision note for one owned revision. |

Draft creation requires a name, description, contact email, contact phone, address
and employee count. Employee count is a whole number from 0 to 1,000,000. Email
is trimmed and lowercased. Phone input can include spaces, parentheses, dots and
hyphens. It is stored as 7–15 digits with an optional leading plus. The optional
`logoAssetId` and `coverAssetId` must point to the Owner's staged P06 assets of
the corresponding purpose. A patch with `null` clears that image from the company
profile. API callers cannot set ownership, activation or verification fields.

Submission input is a UUID `requestKey` and 1–10 distinct
`documentAssetIds` with purpose `VERIFICATION_DOCUMENT`. Select files using
[P06 staging](11-media.md). Initial submission starts at revision 1. A
correction adds a new revision with `previousSubmissionId` set to the latest
correction request. It can include new staged files and available evidence from
that preceding revision. The older revision keeps its own submitted profile,
evidence references, decision and reviewer. The saved profile snapshot contains
the submitted textual and contact details and employee count. The current logo
and cover are managed on the company profile.

A matching replay of the UUID, predecessor and set of document IDs returns HTTP
200 with the original revision's latest review status. A new revision returns
201. Reusing the UUID with different evidence or predecessor returns 409. A
pending review freezes profile edits. A rejected company cannot be resubmitted
under the initial policy.

## Admin requests

Use a COMPANY access token from a separately provisioned active Admin. Follow
the [controlled Admin provisioning instructions](10-auth-and-sessions.md).

| Method and path | Result |
| --- | --- |
| `GET /admin/verification-submissions` | List managed pending revisions with cursor pagination. Queue rows exclude the full profile, notes and documents. |
| `GET /admin/verification-submissions/{submissionId}` | Read the immutable submitted profile and evidence references of a pending or historical revision. |
| `POST /admin/verification-submissions/{submissionId}/decision` | Decide one pending submission with its expected state. |

Decision input requires `expectedStatus: "PENDING_REVIEW"`, an `action` and a
trimmed note of 1–2,000 characters. A company must also be active and pending.
Stale and competing decisions return 409.

| Action | Submission | Company |
| --- | --- | --- |
| `APPROVE` | `APPROVED` | `VERIFIED` |
| `REJECT` | `REJECTED` | `REJECTED` |
| `REQUEST_CORRECTION` | `CORRECTION_REQUIRED` | `CORRECTION_REQUIRED` |

Submission and decision writes share a transaction with their company state
and append-only audit entry. New media attachments commit with the submission.
A partial unique index allows one pending submission per company. Request key
and revision indexes protect concurrent writes. The application does not
rewrite legacy submission rows lacking a captured profile and revision. Their
historical detail remains readable with those fields null. The managed Admin
queue and decisions require P07 revisions. [MongoDB partial indexes](https://www.mongodb.com/docs/manual/core/index-partial/)
and [Mongoose transactions](https://mongoosejs.com/docs/transactions.html).

To open evidence, use `POST /media/{assetId}/access` with the relevant Owner or
Admin session. The access route rechecks the attached evidence and issues a
short-lived link. Anonymous users, unrelated Owners and Managers cannot view
verification documents. Only active, verified companies satisfy the eligibility
predicate for public discovery, public company media, business setup and new
inquiries. The public discovery endpoints are scheduled for P10.

## Postman and fixtures

Use the Company verification folder of the [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json).
Use `accessToken` for the Owner and `adminAccessToken` for the separately
provisioned Admin. For live uploads, set up a test Cloudinary account on the API
and stage a synthetic file with the existing Media request. Keep credentials
and issued download links local. Run an Admin decision between the initial
submission and any correction request. In separate Postman sends, keep the
asset ID, submission ID and retry UUIDs in local variables. Use a new UUID for
a new revision and retain the original UUID for retry of the same request.

For automated integration tests, the `verificationFixture()` helper in
`servoryx-api/tests/database/companies.ts` owns its disposable
MongoMemoryReplSet. It creates predictable verified and pending companies
through P07 services with real role sessions and provider-mocked evidence.
It does not take a user database URI or run as a production seed.

Run the API verification checks from `servoryx-api`.

```bash
npm run build
npm run test:types
npm run openapi:validate
npm test
```
