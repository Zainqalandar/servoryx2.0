# Manager invitations and scoped work

Open the COMPANY build. Verified Owners can open **Manage team access** in
Workspace. **Managers** lists active and revoked memberships and shows the
status and expiry of issued invitations. Select an invitation recipient and
one or more business or branch targets, choose actions and review the summary.
Existing memberships can add or replace one target's grant, revoke a grant, or
revoke the company membership after confirmation.

A business grant applies to its current and future child branches for each
selected branch action. A branch grant covers only the selected branch and cannot edit
the shared catalogue or expose business analytics. The editor records required
branch and inquiry read actions with their dependent actions. The API validates
the complete proposal and remains the authority for each operation.

## Invitation delivery

Use the operating system's share sheet to send the issued link directly to its
intended recipient. The app holds the issued link only on the confirmation
screen. A COMPANY build handles the P09 custom URI from a cold launch and
while the app is running. The exact match is
`servoryx-company://manager-invite#token=<43 base64url characters>`.
The credential stays in memory, outside navigation parameters and caches.
It is submitted in the JSON body after an explicit enrollment or accept
action. The API matches the intended email and enforces expiry, single use
and role compatibility. Existing Managers sign in to accept. Successful new
enrollment signs in through normal secure session storage.

Android registers the host on a COMPANY-only activity alias. iOS registers
the scheme in the shared project and the Company audience guard selects the
invite UI. The existing scene delegate forwards warm links. A custom URI
scheme does not verify a publisher domain. Verified HTTPS App Links and
Universal Links require a controlled domain, platform association files and
release signing. See [React Native Linking](https://reactnative.dev/docs/linking)
and [Android deep links](https://developer.android.com/training/app-links/create-deeplinks).

## Manager workspace

Overview and Assigned show membership company names and granted business and
branch context. Switch the company or business to change scope. An exact active
permission is required to read or edit a branch, set availability and prices,
or open shared catalogue tools. Branch pricing reads the branch's service
options and preserves decimal amounts and the branch currency.

Open an assigned branch to see its local hours, location and configured
services. **Edit** requires `BRANCH_UPDATE`, pricing controls require
`BRANCH_SERVICE_MANAGE` and **Feedback** requires `REVIEW_READ` at the
selected scope. Only Owners can deactivate a branch.

The app refreshes access when Assigned receives focus, on manual refresh and
every 12 seconds while the active app is online. A permission denial on a
scoped operation or an updated grant snapshot retires that workspace stack,
cancels its requests and uploads, and removes its query cache. Refresh returns
the user to current assignments. Back cannot reopen discarded scoped screens.
The API rechecks live state on every request.

See [P09 API and Postman instructions](14-manager-access.md) for the routes.
See [progress](PROGRESS.md) for completed device checks and platform limits.
