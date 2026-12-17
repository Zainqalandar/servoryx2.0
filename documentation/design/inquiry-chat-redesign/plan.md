# Inquiry inbox and chat — redesign plan

Design only · Pencil page `okYQ4` in the [editable canvas](../servoryx-mobile-ui.pen).

## Audit

The old 12 screens cover the right workflow, but change the sample company, service and timestamps between discovery, inbox and chat. Location and service choices read like compact rows rather than touch targets. Quotes look like ordinary messages, the Company scope does not stand out, and pending versus unconfirmed sends are hard to distinguish at a glance. The private photo and access-change states need a clear exit or recovery action without exposing private content.

## Direction

Use the same Servoryx system as the [media redesign](../media-upload-redesign/plan.md): 384 × 844 dp, 20 dp gutters, navy text, warm neutral surfaces, teal actions, and anchored bottom controls. Carry one fictional inquiry through the set: **Flowline Services → Flowline Plumbing → Clifton Branch → Drain cleaning**. Keep the published **PKR 2,500.00** listed price distinct from the later **PKR 2,800.00** estimate. Reuse the existing status bar, shared buttons and sample service photography.

| Pencil frame | Design plan |
| --- | --- |
| [Choose an inquiry branch](01-choose-branch.png) | Company context and business selection above two tappable branch rows with readable addresses. |
| [Choose an inquiry service](02-choose-service.png) | Chosen branch, readable service thumbnails, and listed prices. Tap the service to continue. |
| [New inquiry composer](03-new-inquiry.png) | Keep the selected service and listed price visible, require a problem description, and keep photo optional. |
| [Customer inbox](04-customer-inbox.png) | Search loaded inquiries, refresh, and show service, company, branch and the creation time. |
| [Company scoped inbox](05-company-scoped-inbox.png) | Separate company and business selectors from the scoped results. Retain the Manager tab shell. |
| [Conversation and quotation](06-conversation.png) | Establish the customer thread: service context, accepted messages and a compact composer with photo action. |
| [Company quotation composer](07-company-quotation.png) | Keep the inquiry context; group amount/currency and scope/validity; send an estimate as a message. |
| [Customer conversation · quotation](08-received-quotation.png) | Turn the saved quote into a readable message card showing currency, amount, coverage, and validity without a booking or payment action. |
| [Pending send](09-pending-send.png) | Keep the same draft visible while waiting for server confirmation. No saved timestamp or receipt on it. |
| [Pending and failed send](10-failed-send.png) | Show an unconfirmed send beside the retained draft, with explicit **Retry send**. |
| [Chat photo unavailable](11-chat-photo-unavailable.png) | Show a private viewer failure without exposing photo bytes or a URL. Offer retry and back. |
| [Inquiry permission changed](12-access-changed.png) | Hide earlier results and offer **Refresh access** without suggesting that the previous access is still active. |

## Review

Reviewed 12 editable renders at 384 dp, checked the layout at 360 and 414 dp, and exported one 768 × 1688 px (2×) PNG per frame. The original page and frame IDs are preserved. The layouts depict fictional data and retain the existing API, authorization, picker and retry behavior. No app code or native configuration changed in this pass.
