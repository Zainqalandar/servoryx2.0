# Role guides and local demo

Start the [seeded local stack](27-handover.md#start-the-local-demo) and open both apps. Every address below uses the operator-selected password. Sign out from Account/More before changing roles in the same audience. Customer and Company can remain installed together.

| Audience | Demo email | Use it for |
| --- | --- | --- |
| Customer | `customer@demo.servoryx.test` | Explore, review existing inquiries, start a Clifton inquiry |
| Customer | `customer-two@demo.servoryx.test` | Separate customer identity and report history |
| Company | `owner-plumbing@demo.servoryx.test` | Company, catalogue, invites and plumbing inquiries |
| Company | `owner-electrical@demo.servoryx.test` | Separate electrical tenant and branch scopes |
| Company | `owner-pending@demo.servoryx.test` | Pending review and correction workflow |
| Company | `manager@demo.servoryx.test` | Two tenant memberships with different scopes |
| Company | `admin@demo.servoryx.test` | Verification queue, moderation and categories |

## Optional expanded marketplace

After the base demo, run `npm run seed:demo:marketplace` from the API project
to add twelve verified local companies in two additive batches. Together they
add 19 businesses, 43 branches, 76 catalogue services and 129 enabled branch
offerings (three per branch). If the original seven are already present, the
command adds only the five-company expansion.
The seed preserves the original demo profiles and history; reruns do not reset
or duplicate anything. It also attaches one custom logo per company and one
dedicated photo per catalogue service. For an existing marketplace demo, the
next run upgrades the original seed artwork without overwriting Owner edits.
New profiles are unrated and have no Manager assigned.

| Company | Businesses | Branches | Owner login |
| --- | --- | ---: | --- |
| Demo Cedar Home Works | Plumbing + Electrical | 4 | `owner-cedar@demo.servoryx.test` |
| Demo Axis Utility Works | Plumbing + Electrical | 4 | `owner-axis@demo.servoryx.test` |
| Demo Ridge Property Care | Plumbing + Electrical | 4 | `owner-ridge@demo.servoryx.test` |
| Demo Nova Building Services | Plumbing + Electrical | 4 | `owner-nova@demo.servoryx.test` |
| Demo Bluewell Plumbing | Plumbing | 3 | `owner-bluewell@demo.servoryx.test` |
| Demo Flowline Plumbing | Plumbing | 3 | `owner-flowline@demo.servoryx.test` |
| Demo Spark Electrical | Electrical | 3 | `owner-spark@demo.servoryx.test` |
| Demo Beacon Property Works | Plumbing + Electrical | 4 | `owner-beacon@demo.servoryx.test` |
| Demo Atlas Utility Care | Plumbing + Electrical | 4 | `owner-atlas@demo.servoryx.test` |
| Demo Indus Property Services | Plumbing + Electrical | 4 | `owner-indus@demo.servoryx.test` |
| Demo Clearstream Plumbing | Plumbing | 3 | `owner-clearstream@demo.servoryx.test` |
| Demo Voltline Electrical | Electrical | 3 | `owner-voltline@demo.servoryx.test` |

Set `SERVORYX_DEMO_PASSWORD` for the new logins if you already have an
operator-selected local password. Otherwise, the command generates one common
local password for the seeded marketplace owners and stores it in the API project's
ignored `.cache/marketplace-owner-password` file with owner-only permissions.
It never changes any existing owner's credentials. In the Customer app,
use **Search branches** and look up a city or company name.
See [local demo image delivery](11-media.md#local-demo-images).

## Customer

1. Open **Explore** and select Plumbing, Pakistan, Karachi, Clifton. Select **Karachi Clifton** from the saved results. The service **Leak inspection** has an overridden price of **PKR 1,250.00**. Compare Lahore/Gulberg, where the same service has its **PKR 1,500.00** base price. Electrical/Karachi/Saddar has a **PKR 0.00** override for **Safety inspection**. Use List when location or map tiles are unavailable.
2. Open the branch, business and company profiles. Review the branch hours, coverage, contact and available services. Demo Harbor Plumbing starts at **3.0 from 3 reviews**, from Clifton (5) and Gulberg (2, 2). Demo Meridian Electrical starts unrated. Products and portfolio have demo metadata, with image fallbacks until live media is added.
3. Select **Contact company**, choose the branch and enabled service and send a first text. For example, ask what the leak inspection covers. A selected photo requires a working Cloudinary upload. On a failed send keep your text and use Retry. View the saved conversation from **Inquiries**.
4. After the company replies, open the same conversation to see the saved text or quotation. The quotation describes an estimate. Open the notification history if you missed a reply. Use the review action on an owned inquiry without an existing review. The first three seeded reviewed inquiries already used their one review.

## Owner

1. On Company, open **Overview** to see verification and setup; use **Workspace** for businesses, branches and catalogue. The Plumbing Owner is verified and can manage Clifton and Gulberg. The Applicant starts pending; company business tools follow the current verification state.
2. In the Plumbing workspace, open Clifton and its branch services. Confirm override/base prices. To demonstrate changes without changing the starting price example, edit the Gulberg override, verify the changed public price, and use **Reset to base price**. Deactivation hides eligibility while preserving existing inquiry history.
3. Open **Inquiries** and reply to the new Clifton request. Add a quotation and confirm it appears on the Customer phone. The company can also inspect retained feedback and switch Analytics from company to business to branch.
4. Open Manager access, invite a fresh email under your control as a **new demo identity**, assign a branch and select the intended actions. Open the link on the Company audience and follow enrollment with its matching email. On a repeat demo, use a fresh invitation. Revoking the seeded manager changes later demos, so use the new membership to demonstrate revocation unless you intend to edit the seed data.

## Manager

1. Sign in to the Company app as the seeded Manager; open **Assigned** and inspect both memberships. The Harbor Plumbing business grant covers Clifton and Gulberg and allows catalogue changes, inquiry replies and business analytics. It also covers future branches in that business for the granted actions.
2. Switch to Meridian Electrical. The Saddar branch grant allows branch updates, branch services and inquiry reading. It has no inquiry reply action, shared catalogue editing or business analytics. Islamabad F-10 is outside this Manager's scope. Compare it using the Electrical Owner.
3. Ask the Owner to revoke the newly enrolled demo membership while it is open. Try another protected operation. The app reloads access state and removes the old scope; shared or cross-tenant data stays behind server permission checks.

## Admin

1. Sign in on Company with the seeded Admin and open **Verification**. Demo Horizon Services is pending. Open the submitted profile and revision. The synthetic document displays an unavailable preview and cannot satisfy approval; to demonstrate a successful approval, configure Cloudinary and use a newly submitted real test document. The request-correction decision on the seeded pending revision can be used to demonstrate state history.
2. Open **Reports** and inspect the seeded review report. The queue opens case-scoped evidence. Resolve or dismiss after reviewing the target; hiding the Clifton review changes the public Harbor aggregate to 2.0 across 2 reviews, so do the rating demonstration before moderation.
3. Use Overview to open platform records/categories. Inspect one record and its permitted actions. To demonstrate private message review, first report a message from an authorized participant and inspect that exact report; the Admin case opens the reported message only.

## Suggested presentation order

Show discovery and the two prices, send a Customer inquiry, reply as Owner and open the saved response/notification. Switch to the Manager and compare the two grants. Finish with the pending company and review report in Admin. Save destructive-to-the-demo state changes such as review moderation for the end. Changes to seed records are preserved across reruns. For additional rehearsals, use fresh accounts through the app or a separate disposable MongoDB instance with no local data mounted.

The baseline can show stored list results, text communication, in-app alerts, scoped permissions and rating aggregates without provider accounts. Use your own configured Maps, Cloudinary and Firebase apps to demonstrate live tiles, media and push; review the [provider setup](26-packaging-and-deployment.md#links-and-push) and [remaining acceptance checks](29-acceptance-evidence.md).
