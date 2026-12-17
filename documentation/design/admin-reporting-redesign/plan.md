# Admin queues and reporting — redesign plan

Design only · 17 December 2026 · Pencil page `nRfLM` in the [editable canvas](../servoryx-mobile-ui.pen).

## Audit

The twelve original screens have the right functional coverage, but use nearly identical cards for queues, detail, evidence and history. Actions are often stacked with equal emphasis; some look like immediate decisions rather than steps that require a note. The sample form reports a service while the receipt and case show a message. Record filters occupy most of the first screen, and the stale-decision state omits the note retained by the current form.

## Direction

Make review work quick to scan but deliberate to finalize. Use 384 × 844 dp artboards with 20 dp gutters, the existing Servoryx navy/teal palette and semantic state labels. Keep verification and reports in their Admin tab shell. Put protected material in explicitly labeled evidence blocks and use the dark viewer only for the restricted PDF. Use fictional data throughout.

| Pencil frame | Redesign |
| --- | --- |
| [Admin overview](01-admin-overview.png) | Pair pending counts with their queue links, then distinguish records and categories. |
| [Verification queue](02-verification-queue.png) | Show company, pending status, revision, date and document count per row. |
| [Verification details](03-verification-details.png) | Keep the selected revision visible, expose only its listed evidence, and offer approve/correction/reject choices that require a note before saving. |
| [Protected document preview](04-protected-document.png) | Show a restricted file tile, not real document contents; open through the device PDF viewer. |
| [Report form](05-report-form.png) | Use the same fictional conversation-message report as the receipt and case; require a reason. |
| [Report receipt and history](06-report-receipt.png) | Confirm the saved receipt and offer the reporter’s own history, without promising an outcome. |
| [Moderation queue](07-moderation-queue.png) | Offer Open, Under review, Resolved and Dismissed filters, with target and submission context visible. |
| [Moderation evidence and decision](08-moderation-evidence.png) | Show only the exact reported message and attached evidence while the case is under review. Resolve or dismiss opens a note step. |
| [Account and listing moderation](09-platform-records.png) | Organize supported record-type filters compactly. Inspect the account identity, not the company’s name as an account. |
| [Categories](10-categories.png) | Keep Plumbing and Electrical fixed, with visible category states, row inspection and Add category. |
| [Stale decision](11-stale-decision.png) | Show an unsaved decision note, reload the record before another attempt, and permit canceling the decision. |
| [Moderation history](12-moderation-history.png) | Show the separate published-review case’s saved result and read-only audit timeline. |

## Boundaries and verification

No global Admin chat browser, private links, real documents or private messages appear. Report decisions and review visibility are distinct; resolving the sample message case does not hide the message. Existing backend authorization, state transitions and API behavior remain unchanged.

All 12 frames were reviewed at 384 dp, with layout checks at 360 and 414 dp and individual previews for representative screens. The original page and frame IDs are preserved. Key status and action colors meet the 4.5:1 contrast target. Each final PNG is 768 × 1688 px (2×). No Android, iOS or live moderation checks were run for the design pass.
