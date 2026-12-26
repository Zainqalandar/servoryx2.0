# Servoryx — implementation planning pack

Planning baseline: **11 December 2026**. Yeh pack Chapters 1–3, database diagram, current code aur local database ke review par based hai. Phase evidence aur remaining checks [progress](PROGRESS.md) mein recorded hain. Local setup aur demo ke liye [handover](27-handover.md) se shuru karein.

## Kaise use karna hai

1. Pehle [project review](00-project-review.md) aur [master plan](01-master-plan.md) parh lein.
2. Current phase [progress](PROGRESS.md) se dekhein. P24 handover available hai. Agla outstanding numbered phase **P22** hai. Outstanding native requirements progress mein recorded hain.
3. AI us phase ka code, required dependency installation, configuration aur checks karega aur [progress tracker](PROGRESS.md) update karega.
   Mobile UI changes seedha React Native mein implement hongi. Implementation ke dauran `.pen` files ko open, edit, create ya save na karein. Purane phase prompts ke Pen.dev steps par yeh rule apply hota hai.
4. Result dekhne ke baad agla prompt dein. Har prompt ke liye context dobara likhne ki zaroorat nahi; rules aur progress files continuity rakhein gi.

Aap seedha `Prompt 01 implement karo` bhi keh sakte hain. Sirf yeh planning pack banana implementation phases ki execution request nahi hai.

## Files

| File                                                   | Kis liye hai                                                                                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| [Project review](00-project-review.md)                 | Report, running DB aur source code ki actual situation; gaps aur decisions.                   |
| [Master plan](01-master-plan.md)                       | Android/iOS architecture, complete feature scope, phase order, deliverables aur acceptance.   |
| [Database plan](02-database-plan.md)                   | Collections, constraints, indexes, permissions, transactions aur retry behavior.              |
| [Mobile design](03-mobile-design.md)                   | Professional visual direction, colors, typography, components, screens aur platform behavior. |
| [Pen.dev mobile canvas](../design/servoryx-mobile-ui.pen)  | Mobile components, account, media, discovery, Company workspace, Manager access aur inquiry chat ke editable designs. |
| [Dependencies and setup](04-dependencies-and-setup.md) | Existing packages, planned installs, compatibility checks aur Android/iOS setup.              |
| [24 copy-paste prompts](05-step-by-step-prompts.md)    | Har implementation step ka scope, prerequisites aur completion criteria.                      |
| [Progress tracker](PROGRESS.md)                        | Kya complete hua, kya verify hua aur agla prompt kya hai.                                     |
| [Local development runbook](06-local-setup.md)          | P01 runtime, reproducible installs, native toolchain aur API/device networking.               |
| [Mobile foundation](07-mobile-foundation.md)          | P02 component gallery, typed shells, dependency decisions aur native checks.                  |
| [API foundation](08-api-foundation.md)                | P03 configuration, HTTP/DTO/error contracts, readiness, logging aur shutdown.                 |
| [Database foundation](09-database-foundation.md)      | P04 persistent replica set, 24 schemas/indexes, contracts aur isolated transaction tests.      |
| [Accounts and sessions](10-auth-and-sessions.md)       | P05 authentication, secure mobile sessions, Admin setup aur API contracts. |
| [Media setup and access](11-media.md)                 | P06 upload, preview, attachment aur provider verification. |
| [Company profile and verification](12-company-verification.md) | P07 Owner draft, verification revisions, Admin decisions aur test fixtures. |
| [Owner business, branches and catalogue](13-owner-catalogue.md) | P08 catalogue management, branch hours, availability aur price rules. |
| [Manager invitations and access](14-manager-access.md) | P09 invitation lifecycle, membership, scoped grants aur Manager catalogue routes. |
| [Public discovery and profiles](15-public-discovery.md) | P10 location filters, saved map data, public visibility, pricing aur paging. |
| [Customer discovery on mobile](16-customer-discovery-mobile.md) | P11 Explore, filters, public profiles, providers aur location permissions. |
| [Owner workspace on mobile](17-owner-workspace-mobile.md) | P12 verification, company profile, branches, catalogue aur branch prices. |
| [Manager access on mobile](18-manager-workspace-mobile.md) | P13 invitations, grants, native linking, Manager scope aur revocation. |
| [Inquiry and message contracts](19-inquiries-and-messages.md) | P14 REST aur P15 mobile inbox, chat, media aur retry behavior. |
| [Live inquiry events and reconnect](20-realtime-inquiries.md) | P16 live events, room authorization aur missed-message recovery. |
| [Notifications and device alerts](21-notifications-and-push.md) | P17 durable history, device bindings aur Android/iOS Firebase setup. |
| [Inquiry reviews and ratings](22-reviews-and-ratings.md) | P18 review submission, scoped feedback aur source rating calculation. |
| [Informational products](23-products.md) | P19 informational product catalogue, media aur visibility. |
| [Scoped analytics](24-scoped-analytics.md) | P20 access, UTC date ranges, metric definitions aur dashboard. |
| [Admin and moderation](25-admin-and-moderation.md) | P21 verification, platform records, reports aur restricted evidence. |
| [App audiences and deployment](26-packaging-and-deployment.md) | P23 native builds, signing, hosted API/worker aur recovery runbook. |
| [Final handover](27-handover.md) | P24 reproducible setup, API examples, release runbook links aur design coverage. |
| [Demo and role guides](28-demo-and-user-guides.md) | Customer, Owner, Manager aur Admin ka local walkthrough. |
| [Acceptance evidence](29-acceptance-evidence.md) | 18 FR, 10 use cases, quality criteria aur build/release inventory. |
| [Dependency inventory](30-dependency-inventory.md) | Current lockfile versions aur verified toolchain. |
| [Root AI rules](../../AGENTS.md)                       | Har AI contributor ke liye automatically discoverable working instructions.                   |
| [API rules](../../servoryx-api/AGENTS.md)              | Backend aur database implementation rules.                                                    |
| [Mobile rules](../../servoryx-mobile/AGENTS.md)        | React Native aur UI implementation rules.                                                     |

## Agreed planning direction

- Android **aur iOS** dono; yeh original Android-only academic scope ki user-requested extension hai.
- Existing TypeScript Express/Mongoose API aur React Native CLI scaffold ko extend karna hai.
- Shared mobile code se **Servoryx Customer** aur **Servoryx Company** builds; Admin mobile module Company build mein authorized role se accessible hoga.
- Local MongoDB se development shuru hoga; transaction workflows se pehle replica-set topology chahiye. Hosted production ke liye Atlas planned hai.
- Clean navy/teal visual identity, warm neutral surfaces, strong photography, readable screens aur native Android/iOS interactions.
- Har phase ki required dependencies AI install/configure karega. Credentials, signing access aur iOS build hardware ki actual availability progress mein alag record hogi.

Brand direction aur two-app packaging planning assumptions hain; aap ki future instruction inhein badal sakti hai. Business rules Chapter 3 se aligned rahenge.
