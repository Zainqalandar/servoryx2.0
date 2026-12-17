# Owner operations and verification — redesign plan

Design only · Pencil page `Ch1Cf` in the [editable canvas](../servoryx-mobile-ui.pen).

## Audit

The page mixes 12 older, variable-height forms with seven later phone mockups. The visuals, company names, sample addresses and dates change between screens. Branch location and hours need clearer grouping, the previous hours error has no visible second interval, and the two pricing views do not clearly distinguish an edited draft from a current branch price. The newer Overview, Workspace, company grouping and verification history are useful patterns worth retaining.

## Direction

Use one 384 × 844 dp design system: warm neutral canvas, navy and teal scope cards, labels above inputs, 20 dp gutters, and safe-area-aware actions. Keep all 19 original frame IDs. Use a single fictional company and branch, with alternate scenarios explicitly documented below. Preserve the existing workflow, business rules and published pricing semantics.

| Frames | Redesign treatment |
| --- | --- |
| Owner overview and workspace | Put company status first; retain the checklist, exact business destinations and Owner tools. |
| Company profile editor, logo and cover | Show two scroll positions in the same form; distinguish contact data, media controls and the single save action. |
| Verification draft, pending, correction, history and revision detail | Make staged evidence distinct from a submitted revision. Lock editing while pending, prioritize the reviewer note on correction, and keep historic profile/evidence read-only. |
| Business editor and business tools | Keep company/business scope visible; separate branch actions from the shared catalogue. |
| Branch location, hours, save failure and deactivation | Group location fields, make the overlapped intervals visible, retain draft edits on failure and state the effects of deactivation. |
| Catalogue and service editor | Distinguish active/inactive services, show base prices with currencies and use the existing fixture image workflow. |
| Branch price and compatibility error | Separate catalogue base, saved override, effective price and unsaved edits. Show the currency error as an alternate invalid state. |

## Scenario notes

- Company and verification examples depict successive points in one fictional workflow (Draft → Revision 1 under review → correction → Revision 2 under review → verified). Historical snapshots do not silently adopt the corrected address.
- Branch examples use **Garden Branch** and **PKR**. The normal catalogue base for Leak inspection is **PKR 1,200.00**, and the selected branch’s saved override is **PKR 1,500.00**. The compatibility error deliberately depicts an alternate USD base without a valid override. Draft changes are not published until saved.
- Only synthetic copy and existing design photos; no real evidence, uploads or product behavior changes.

## PNG previews

+1. [Owner overview](01-owner-overview.png)
2. [Owner workspace](02-owner-workspace.png)
3. [Company profile editor](03-company-profile.png)
4. [Company profile · Logo and cover](04-logo-and-cover.png)
5. [Verification draft](05-verification-draft.png)
6. [Pending verification](06-verification-pending.png)
7. [Verification correction](07-verification-correction.png)
8. [Submission history](08-submission-history.png)
9. [Verification revision detail](09-verification-revision.png)
10. [Business editor](10-business-editor.png)
11. [Business workspace](11-business-workspace.png)
12. [Branch location editor](12-branch-location.png)
13. [Branch working hours](13-branch-hours.png)
14. [Service catalogue](14-service-catalogue.png)
15. [Service editor](15-service-editor.png)
16. [Branch price editor](16-branch-price.png)
17. [Price compatibility error](17-price-compatibility.png)
18. [Branch save failure](18-branch-save-failed.png)
19. [Branch deactivation confirmation](19-branch-deactivation.png)

All 19 final frames are editable and retain their original IDs. Reviewed the layouts at 360, 384 and 414 dp; PNGs export at 768 × 1688 px (2×). No native, API or live provider check was part of this design pass.
