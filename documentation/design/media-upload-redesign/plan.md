# Media upload and preview — redesign plan

Design only · 17 December 2026 · Pencil page `p69lC` in the [editable canvas](../servoryx-mobile-ui.pen).

## What the original screens missed

The seven 390 × 530 artboards read as individual component samples, not mobile screens. Six repeated the same heading and card shell; progress, cancellation and failure depended mostly on a small colored panel. The selected PDF was text only, the privacy boundary appeared late, and a successful upload did not clearly distinguish staging from submitting verification. The dark catalogue example did not show the selected photo at all.

## Direction

Rebuild all seven screens at 384 × 844 with 20 dp content gutters, consistent back navigation and a bottom action area. Keep Servoryx’s navy, teal, warm off-white and semantic colors. Use the document tile as the visual anchor for the light verification flow; use a large photo for the dark catalogue example. Reuse the canvas status bar and button components. Use text and icons together for outcomes, not color alone.

| Existing frame | New composition and action |
| --- | --- |
| [Choose media](01-choose-media.png) | Show where the evidence goes, explain private access and show limits beside the two native picker choices: **Choose PDF** and **Choose photo**. |
| [Review selection](02-review-selection.png) | Make the selected PDF, filename and size easy to inspect before **Upload file**. Offer **Choose new PDF** and **Choose new photo**. |
| [Upload progress](03-upload-progress.png) | Make **45%** and a matching progress bar the focus. Keep the filename visible and **Cancel upload** within reach. |
| [Cancelled upload](04-upload-cancelled.png) | Say that transfer stopped and the current selection is still available. Offer **Retry upload** or another selection. |
| [Upload failed](05-upload-failed.png) | Show a connection failure, keep the selected file, and separate **Retry upload** from choosing a different file. |
| [Private preview ready](06-private-preview-ready.png) | Confirm upload, not submission. Show a private PDF tile with **Open PDF** and a distinct **Remove staged file** action. The tile represents a file, not exposed document contents. |
| [Image upload example](07-catalogue-image.png) | Keep the dark theme, show a large sample photo for a kitchen mixer replacement and clarify that it becomes public only after the listing is published. |

## Behavior to preserve

- One PDF (up to 10 MiB) or JPEG/PNG/WebP image (up to 5 MiB) per selection. Native pickers, no camera action and no new permission flow.
- Cancellation stops the local transfer; retry uses the same selection. The failure mockup shows a retryable connection error, not invalid media or lost access.
- Opening a private PDF still requires authorization and uses the device’s PDF handler. No real files, private links or document contents appear in the design. Catalogue imagery is a design fixture only.
- No React Native, API, storage, or native configuration changes in this pass.

## Design review

All seven editable frames were rendered at 384 dp; layout was checked again at 360 and 414 dp, with individual renders of representative screens. The PNGs are 768 × 1688 px (2×). The original page and frame IDs were preserved. The [catalogue photo](catalogue-sample.webp) was generated for this mockup; no genuine verification evidence is used. Device accessibility, picker interactions and live media behavior were not part of this design check.
