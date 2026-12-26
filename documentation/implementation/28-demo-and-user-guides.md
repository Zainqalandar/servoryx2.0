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

For Demo Meridian Electrical, run `npm run seed:demo:meridian-products` from
`servoryx-api` after the base seed. Each active Meridian business receives six
informational products with illustrative PKR prices and original AI-generated
photos. A fresh base seed includes Electrical. The extended local demo also
includes Plumbing. Run the command again if the second trade is added later.
It preserves existing listings and their visibility. In the Customer app,
open **Demo Meridian Electrical → About → Businesses**, choose the business
and tap **Products**.

After the base demo, run `npm run seed:demo:marketplace` from the API project
to add 72 verified local companies in seven additive batches. Together they
add 93 businesses, 237 branches, 298 catalogue services and 711 enabled branch
offerings (three per branch). If the first 57 marketplace companies
are already present, the command adds the latest 15-company batch.
The seed preserves the original demo profiles and history; reruns do not reset
or duplicate anything. It also attaches one custom logo per company and one
dedicated photo per catalogue service. For an existing marketplace demo, the
next run upgrades the original seed artwork without overwriting Owner edits.
New profiles have no Manager assigned and begin unrated.

For a 45-company rating spread, run `npm run seed:demo:feedback` from the API
project after the marketplace seed. It writes directly to `servoryx_demo` for
the original 45 demo companies. The fixture keeps existing feedback and adds valid
inquiries, first messages, events and reviews using 24 synthetic Customer
accounts. Nine companies remain unrated (including the pending company), 15
have 1–3 reviews, 14 have 4–15 and seven have 16–32. Ratings vary from 1 to 5.
Rerunning the command adds nothing. The synthetic accounts have random
unpublished passwords and are used only to anchor demo feedback.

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
| Demo Safeguard Home Works | Plumbing + Electrical | 4 | `owner-safeguard@demo.servoryx.test` |
| Demo Copperleaf Property Care | Plumbing + Electrical | 4 | `owner-copperleaf@demo.servoryx.test` |
| Demo Delta Works Services | Plumbing + Electrical | 4 | `owner-deltaworks@demo.servoryx.test` |
| Demo Cedarvale Maintenance | Plumbing + Electrical | 4 | `owner-cedarvale@demo.servoryx.test` |
| Demo Pipebrook Plumbing | Plumbing | 3 | `owner-pipebrook@demo.servoryx.test` |
| Demo Watercrest Plumbing | Plumbing | 3 | `owner-watercrest@demo.servoryx.test` |
| Demo Basinline Plumbing | Plumbing | 3 | `owner-basinline@demo.servoryx.test` |
| Demo Brightarc Electrical | Electrical | 3 | `owner-brightarc@demo.servoryx.test` |
| Demo Relaypoint Electrical | Electrical | 3 | `owner-relaypoint@demo.servoryx.test` |
| Demo Gridlane Electrical | Electrical | 3 | `owner-gridlane@demo.servoryx.test` |
| Demo Summitline Home Services | Plumbing + Electrical | 4 | `owner-summit@demo.servoryx.test` |
| Demo Harborstone Utility Services | Plumbing + Electrical | 4 | `owner-harborstone@demo.servoryx.test` |
| Demo Meadowpipe Plumbing | Plumbing | 3 | `owner-meadowpipe@demo.servoryx.test` |
| Demo Marshflow Plumbing | Plumbing | 3 | `owner-marshflow@demo.servoryx.test` |
| Demo Valvecrest Plumbing | Plumbing | 3 | `owner-valvecrest@demo.servoryx.test` |
| Demo Glacierpipe Plumbing | Plumbing | 3 | `owner-glacierpipe@demo.servoryx.test` |
| Demo Ambervolt Electrical | Electrical | 3 | `owner-ambervolt@demo.servoryx.test` |
| Demo Circuitgrove Electrical | Electrical | 3 | `owner-circuitgrove@demo.servoryx.test` |
| Demo Citybeam Electrical | Electrical | 3 | `owner-citybeam@demo.servoryx.test` |
| Demo Lumenridge Electrical | Electrical | 3 | `owner-lumenridge@demo.servoryx.test` |
| Demo Terracepoint Home Services | Plumbing + Electrical | 4 | `owner-terrace@demo.servoryx.test` |
| Demo Stonebridge Utility Care | Plumbing + Electrical | 4 | `owner-stonebridge@demo.servoryx.test` |
| Demo Mistwater Plumbing | Plumbing | 3 | `owner-mistwater@demo.servoryx.test` |
| Demo Pinebrook Plumbing | Plumbing | 3 | `owner-pinebrook@demo.servoryx.test` |
| Demo Riverbend Plumbing | Plumbing | 3 | `owner-riverbend@demo.servoryx.test` |
| Demo Duneflow Plumbing | Plumbing | 3 | `owner-duneflow@demo.servoryx.test` |
| Demo Switchharbor Electrical | Electrical | 3 | `owner-switchharbor@demo.servoryx.test` |
| Demo Arcstone Electrical | Electrical | 3 | `owner-arcstone@demo.servoryx.test` |
| Demo Halobeam Electrical | Electrical | 3 | `owner-halobeam@demo.servoryx.test` |
| Demo Saffronvolt Electrical | Electrical | 3 | `owner-saffronvolt@demo.servoryx.test` |
| Demo Brassleaf Home Utilities | Plumbing + Electrical | 4 | `owner-brassleaf@demo.servoryx.test` |
| Demo Tidegate Property Works | Plumbing + Electrical | 4 | `owner-tidegate@demo.servoryx.test` |
| Demo Slatewell Home Care | Plumbing + Electrical | 4 | `owner-slatewell@demo.servoryx.test` |
| Demo Amberflow Plumbing | Plumbing | 3 | `owner-amberflow@demo.servoryx.test` |
| Demo Fieldstone Plumbing | Plumbing | 3 | `owner-fieldstone@demo.servoryx.test` |
| Demo Aquacrest Plumbing | Plumbing | 3 | `owner-aquacrest@demo.servoryx.test` |
| Demo Orchardrun Plumbing | Plumbing | 3 | `owner-orchardrun@demo.servoryx.test` |
| Demo Brooklane Plumbing | Plumbing | 3 | `owner-brooklane@demo.servoryx.test` |
| Demo Wellspring Plumbing | Plumbing | 3 | `owner-wellspring@demo.servoryx.test` |
| Demo Lumenforge Electrical | Electrical | 3 | `owner-lumenforge@demo.servoryx.test` |
| Demo Relaycraft Electrical | Electrical | 3 | `owner-relaycraft@demo.servoryx.test` |
| Demo Sparkcanopy Electrical | Electrical | 3 | `owner-sparkcanopy@demo.servoryx.test` |
| Demo Voltmeadow Electrical | Electrical | 3 | `owner-voltmeadow@demo.servoryx.test` |
| Demo Clearcircuit Electrical | Electrical | 3 | `owner-clearcircuit@demo.servoryx.test` |
| Demo Nightbeam Electrical | Electrical | 3 | `owner-nightbeam@demo.servoryx.test` |
| Demo Alderwick Home Utilities | Plumbing + Electrical | 4 | `owner-alderwick@demo.servoryx.test` |
| Demo Mosaic Peak Property Services | Plumbing + Electrical | 4 | `owner-mosaicpeak@demo.servoryx.test` |
| Demo Juniper Yard Home Care | Plumbing + Electrical | 4 | `owner-juniperyard@demo.servoryx.test` |
| Demo Springarch Plumbing | Plumbing | 3 | `owner-springarch@demo.servoryx.test` |
| Demo Rainspur Plumbing | Plumbing | 3 | `owner-rainspur@demo.servoryx.test` |
| Demo Fountainrail Plumbing | Plumbing | 3 | `owner-fountainrail@demo.servoryx.test` |
| Demo Willowjet Plumbing | Plumbing | 3 | `owner-willowjet@demo.servoryx.test` |
| Demo Oaksluice Plumbing | Plumbing | 3 | `owner-oaksluice@demo.servoryx.test` |
| Demo Coralwell Plumbing | Plumbing | 3 | `owner-coralwell@demo.servoryx.test` |
| Demo Glassvolt Electrical | Electrical | 3 | `owner-glassvolt@demo.servoryx.test` |
| Demo Citrusspark Electrical | Electrical | 3 | `owner-citrusspark@demo.servoryx.test` |
| Demo Northrelay Electrical | Electrical | 3 | `owner-northrelay@demo.servoryx.test` |
| Demo Copperhalo Electrical | Electrical | 3 | `owner-copperhalo@demo.servoryx.test` |
| Demo Daybreak Electrical | Electrical | 3 | `owner-daybreak@demo.servoryx.test` |
| Demo Prismwire Electrical | Electrical | 3 | `owner-prismwire@demo.servoryx.test` |

Set `SERVORYX_DEMO_PASSWORD` for the new logins if you already have an
operator-selected local password. Otherwise, the command generates one common
local password for the seeded marketplace owners and stores it in the API project's
ignored `.cache/marketplace-owner-password` file with owner-only permissions.
It never changes any existing owner's credentials. In the Customer app,
use **Search branches** and look up a city or company name.
See [local demo image delivery](11-media.md#local-demo-images).

## Customer

1. Open **Explore** and select Plumbing, Pakistan, Karachi, Clifton. Select **Karachi Clifton** from the saved results. The service **Leak inspection** has an overridden price of **PKR 1,250.00**. Compare Lahore/Gulberg, where the same service has its **PKR 1,500.00** base price. Electrical/Karachi/Saddar has a **PKR 0.00** override for **Safety inspection**. Use List when location or map tiles are unavailable.
2. Open the branch, business and company profiles. Review the branch hours, coverage, contact and available services. With the base seed alone, Demo Harbor Plumbing starts at **3.0 from 3 reviews**, from Clifton (5) and Gulberg (2, 2), while Demo Meridian Electrical is unrated. The optional feedback fixture adds a varied rating spread, so read the current totals in the app. The optional Meridian product seed includes a dedicated photo for each item.
3. Open **Leak inspection** on the Clifton branch and tap **Message company**. This resumes the existing discussion for that service. To start a fresh one, use **Switch discussion → New discussion**, choose a service and send a first text. For example, ask what the leak inspection covers. A selected photo requires a working Cloudinary upload. On a failed send keep your text and use Retry. View it in **Messages**. Confirm that Gulberg appears separately.
4. After the company replies, open the same conversation to see the saved text or quotation. The quotation describes an estimate. Open the notification history if you missed a reply. Use the review action on an owned inquiry without an existing review. The first three seeded reviewed inquiries already used their one review.

## Owner

1. On Company, open **Overview** to see verification and setup; use **Workspace** for businesses, branches and catalogue. The Plumbing Owner is verified and can manage Clifton and Gulberg. The Applicant starts pending; company business tools follow the current verification state.
2. In the Plumbing workspace, open Clifton and its branch services. Confirm override/base prices. To demonstrate changes without changing the starting price example, edit the Gulberg override, verify the changed public price, and use **Reset to base price**. Deactivation hides eligibility while preserving existing inquiry history.
3. Open **Messages**, filter by Clifton and reply to the new request. Check that it leaves **Unanswered**. Use **Message options → New quotation** and confirm it appears on the Customer phone. The company can also inspect retained feedback and switch Analytics from company to business to branch.
4. Open Manager access, invite a fresh email under your control as a **new demo identity**, assign a branch and select the intended actions. Open the link on the Company audience and follow enrollment with its matching email. On a repeat demo, use a fresh invitation. Revoking the seeded manager changes later demos, so use the new membership to demonstrate revocation unless you intend to edit the seed data.

## Manager

1. Sign in to the Company app as the seeded Manager; open **Assigned** and inspect both memberships. The Harbor Plumbing business grant covers Clifton and Gulberg and allows catalogue changes, inquiry replies and business analytics. It also covers future branches in that business for the granted actions.
2. Open **Messages** and compare the Clifton and Gulberg chats. Switch to Meridian Electrical. The Saddar branch grant allows branch updates, branch services and inquiry reading. It has no inquiry reply action, shared catalogue editing or business analytics. Islamabad F-10 is outside this Manager's scope. Compare it using the Electrical Owner.
3. Ask the Owner to revoke the newly enrolled demo membership while it is open. Try another protected operation. The app reloads access state and removes the old scope; shared or cross-tenant data stays behind server permission checks.

## Admin

1. Sign in on Company with the seeded Admin and open **Verification**. Demo Horizon Services is pending. Open the submitted profile and revision. The synthetic document displays an unavailable preview and cannot satisfy approval; to demonstrate a successful approval, configure Cloudinary and use a newly submitted real test document. The request-correction decision on the seeded pending revision can be used to demonstrate state history.
2. Open **Reports** and inspect the seeded review report. The queue opens case-scoped evidence. Resolve or dismiss after reviewing the target; hiding the Clifton review changes the public Harbor aggregate. With the base seed alone, it becomes 2.0 across 2 reviews. Do the rating demonstration before moderation.
3. Open **Overview → Service categories** and create a temporary category. Open its details, choose **Delete category** and confirm. Categories assigned to services can be deactivated. To demonstrate private message review, first report a message from an authorized participant and inspect that exact report; the Admin case opens the reported message only.
4. Open **More → Accounts and listings** and search Accounts by name or email. Switch to Companies and open a record. Select a map pin or list row and choose **View branch**. Go back and open **About** to inspect the owner, businesses and catalogue. The total covers the current search across all pages.
5. Open a product and compare the company publication setting with its Admin status. Review **History** and open **Manage status**. Cancel to leave the record unchanged. **More** also has the Admin profile editor, notifications, theme switch and sign out.

## Suggested presentation order

Show discovery and the two prices, send a Customer inquiry, reply as Owner and open the saved response/notification. Switch to the Manager and compare the two grants. Finish with the pending company and review report in Admin. Save destructive-to-the-demo state changes such as review moderation for the end. Changes to seed records are preserved across reruns. For additional rehearsals, use fresh accounts through the app or a separate disposable MongoDB instance with no local data mounted.

The baseline can show stored list results, text communication, in-app alerts, scoped permissions and rating aggregates without provider accounts. Use your own configured Maps, Cloudinary and Firebase apps to demonstrate live tiles, media and push; review the [provider setup](26-packaging-and-deployment.md#links-and-push) and [remaining acceptance checks](29-acceptance-evidence.md).
