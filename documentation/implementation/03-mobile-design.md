# Android and iOS — professional UI/UX specification

## Visual direction

Servoryx should feel calm, trustworthy and carefully made: deep navy typography, rich teal actions, warm off-white backgrounds, generous spacing and strong real work photography. Plumbing/Electrical indicators add restrained blue/amber accents. Photos communicate work quality; permission and analytics screens favor clear information hierarchy.

This is the proposed direction, not an existing final brand. Chapter 3 wireframes define actions/context; final screens will use this system. App interface starts in English. Keep copy centralized and layout ready for future Urdu/RTL; translation is not silently added to this release.

## Pen.dev design workflow

Open the editable [Servoryx mobile canvas](../design/servoryx-mobile-ui.pen) in the Pen.dev VS Code extension. It contains the P02 shared controls, development gallery and role navigation, plus the P05 account screens and session states. Additional canvases and their assets belong in `documentation/design/`. See the [Pen.dev design-to-code guide](https://docs.pen.dev/design-and-code/design-to-code) for editor and Codex integration.

1. Inspect the existing React Native screens, components and tokens. Define the user action and the visible data for each changed screen.
2. Build or update the editable Pen.dev frames first. Reuse variables, component instances and light/dark semantics. Show the relevant loading, empty, validation, offline, error, unavailable and permission states.
3. Review the frames at phone widths and settle hierarchy, typography, spacing, controls and accessible contrast. Use the platform status and navigation areas for reference while the app keeps native safe-area behavior.
4. Implement the reviewed frames with shared React Native components and real data. Compare the available native preview against the canvas, including narrow widths and keyboard use. Record the frame names and what was verified in [PROGRESS.md](PROGRESS.md).

## Design tokens

| Semantic token        | Proposed value | Usage                                              |
| --------------------- | -------------- | -------------------------------------------------- |
| `color.canvas`        | `#F6F7F4`      | Warm app background                                |
| `color.surface`       | `#FFFFFF`      | Cards, sheets and forms                            |
| `color.ink`           | `#142D3E`      | Main text and dark feature panels                  |
| `color.muted`         | `#536472`      | Secondary readable text                            |
| `color.primary`       | `#006B5F`      | Main actions, selected state with white foreground |
| `color.primarySoft`   | `#E6F3EE`      | Selected card/background with dark text            |
| `color.accent`        | `#E9A53B`      | Small highlights, dark text only                   |
| `color.border`        | `#D9E1DD`      | Decorative separators, card borders                |
| `color.controlBorder` | `#75857E`      | Input/control boundaries needing stronger contrast |
| `color.danger`        | `#B42335`      | Errors and destructive actions                     |
| `color.success`       | `#146C43`      | Positive status with text/icon                     |
| `color.warningInk`    | `#795000`      | Pending/correction labels on pale amber            |
| `color.plumbing`      | `#235C9A`      | Plumbing marker/icon accent                        |
| `color.electrical`    | `#80520B`      | Electrical marker/icon accent                      |

Verify actual foreground/background pairs as components are built: normal text target 4.5:1; large text and meaningful control graphics 3:1. Never use amber as small text on white. Selected, rejected and pending states have text/icons as well as color. Dark mode uses semantic tokens with separately verified pairs; ship complete light mode first and complete dark mode during polish, before release.

| System        | Specification                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------- |
| Typography    | Native system font initially: SF on iOS, platform sans on Android; native weights, no downloaded font dependency    |
| Scale         | Display 32/38; page title 28/34; section 22/28; subtitle 18/24; body 16/24; metadata 14/20; label 13/18             |
| Spacing       | 4, 8, 12, 16, 20, 24, 32, 40; base screen gutters 20 on small phones, 24 on larger phones                           |
| Radius        | Controls 12, cards 16, feature cards/sheets 24, badges fully rounded                                                |
| Controls      | Primary button minimum height 52; input minimum height 52, expands for accessibility text                           |
| Touch targets | At least 48dp Android / 44pt iOS; RN logical units and hitSlop chosen per platform                                  |
| Icons         | One Lucide outline family, usually 20–24 units; accessible label for every icon-only control                        |
| Elevation     | Low, soft card elevation; layering/shadow mainly for sheets, floating controls and pinned bars                      |
| Motion        | 160–240ms transitions, modest press feedback; reduce/disable nonessential motion when requested by OS               |
| Layout        | Fluid 320–430 phone widths, safe-area-aware; tablet content constrained around 720 with suitable list/detail layout |

## Reusable UI inventory

Build and preview these before feature screens:

- `Screen`, `AppHeader`, `SectionHeader`, `BottomActionBar`, `KeyboardForm`, `Divider`.
- `Button` with primary/secondary/ghost/destructive/loading/disabled states; `IconButton`.
- Labelled `TextField`, `PasswordField`, `TextArea`, `SelectField`, `PriceField`, `SearchField`; helper/error text.
- `StatusBadge`, `VerificationBadge`, `RatingSummary`, `Avatar`, `ScopeBreadcrumb`, `ScopePicker`, `FilterChip`.
- `CompanyCard`, `BranchCard`, `ServiceCard`, `ProductCard`, `MetricCard`.
- `PermissionRow`, grouped `GrantEditor`, `DocumentUpload`, `ImageUpload`, `AttachmentPreview`.
- `InquiryRow`, `MessageBubble`, `QuotationCard`, `MessageComposer`, `NotificationRow`.
- `Skeleton`, `EmptyState`, `ErrorState`, `OfflineBanner`, `PermissionChangedState`, `ConfirmSheet`, `Toast`.

Each component's gallery shows long text, disabled/loading/error, large font and light/dark variants as those themes become available. Keep development fixtures out of production screens.

## Navigation

| Audience / role        | Primary destinations                    | Secondary flows                                                     |
| ---------------------- | --------------------------------------- | ------------------------------------------------------------------- |
| Customer               | Explore, Messages, Account              | Notifications from header; search/map, profiles, review, reports    |
| Company Owner          | Overview, Workspace, Messages, Account  | Business/branch/catalogue, Managers, Analytics, Notifications       |
| Company Manager        | Overview, Assigned, Messages, Account   | Granted catalogue/branch tools, feedback and analytics              |
| Admin in Company build | Overview, Verification, Reports, More   | Accounts, companies/branches, categories/listings and audit details |

Three or four clearly labelled bottom tabs. Do not force every tool into the tab bar. Owner/Manager workspace shows company → business → branch breadcrumb and a scope switcher. Grant access determines available tools; backend still validates every request.

Auth gate restores a secure session before private routes. Deep links hold their destination until sign-in and fresh authorization. After logout the back gesture cannot reopen private screens. Customer deep links open Customer audience; invitations and Admin/company records open Company audience.

## Screen inventory and delivery phase

| Area                      | Screens and visible details                                                                                          | Phase            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Launch                    | Audience splash, secure session restore, offline/retry state                                                         | P02, P05         |
| Authentication            | Sign-in, Customer signup, Owner signup, invitation enrollment/acceptance, profile/account, session expiry            | P05, P13         |
| Explore home              | Selected city, welcome line, prominent search, Plumbing/Electrical choices, matching branch highlights               | P11              |
| Search/results            | Search text, country/city/area/type filters, filter sheet, result count, sort only for supported query modes         | P11              |
| Map                       | Saved branch markers, selected branch preview, list toggle, provider-unavailable state                               | P11              |
| Company profile           | Cover/logo, verification, employee count, About, businesses, inline map below branch filters, branch list and rating | P11              |
| Business profile          | Business identity, branches, service catalogue, products and reviews                                    | P11, P19         |
| Branch details            | Branch identity, timezone-aware hours, service coverage, map/address, enabled services/prices, reviews               | P11              |
| Service detail            | Image, service description, selected branch, indicative price with currency and **Message company**                   | P11, P15         |
| Inquiry chooser           | Choose branch then enabled service when entering from Message company                                                | P15              |
| New inquiry               | Persistent branch/service summary, required problem text, optional image, send/progress/retry                        | P15              |
| Inbox                     | Branch chats with search, unread badges, latest activity and permitted filters                                        | P15              |
| Conversation              | Context header, grouped messages, images, estimated quotation cards, composer and send state                         | P15, P16         |
| Quotation composer        | Company-only: description, decimal amount, currency; labelled estimate without booking/payment actions               | P15              |
| Notifications             | History, unread/read state, contextual destination and permission-change handling                                    | P17              |
| Review                    | Own inquiry context, 1–5 stars, required written feedback, submitted state                                           | P18              |
| Feedback list             | Rating/count, review cards, unrated/empty state, report action                                                       | P18              |
| Products                  | Business informational list/detail; clear pricing/details without purchase CTA                                       | P19              |
| Report/complaint          | Target context, reason, submit state and case confirmation                                                           | P21              |
| Owner overview            | Verification progress, real inquiry/activity summaries, setup next action                                            | P12; metrics P20 |
| Company setup/edit        | Name/contact/address/description/count, logo/cover, draft validation                                                 | P12              |
| Verification              | Document upload/list, current status, correction note, submit/resubmit, decision history                             | P12              |
| Business tools            | Plumbing/Electrical profiles, create/edit, duplicate-type feedback                                                   | P12              |
| Branch tools              | Branch list, create/edit, country/city/address/map pin, timezone, hours, coverage and deactivation                   | P12              |
| Catalogue tools           | Service list/create/edit, image and base price; category compatible with business type                               | P12              |
| Branch availability       | Parent catalogue rows, enabled switches, override/base-price controls and effective price                            | P12              |
| Manager list              | Active/revoked memberships and pending/expired invitation states                                                     | P13              |
| Invite/access editor      | Intended email, business/branch targets, separate action toggles, grant summary, create/share link                   | P13              |
| Manager detail            | Assigned targets/actions, edit/revoke with confirmation and effective access summary                                 | P13              |
| Manager overview          | Exact current assignments and permitted actions, no companywide private totals                                       | P13              |
| Manager workspace         | Assigned branch details, permitted service availability/pricing, explicit shared-catalogue access                    | P13              |
| Product editors      | Required public media, business scope according to permissions                                        | P19              |
| Analytics                 | Period/scope picker, rating and activity cards, labelled activity charts and accessible daily values                                      | P20              |
| Admin overview            | Actual pending verification/report counts and operational queue links                                                | P21              |
| Verification queue/detail | Submitted company data, restricted document preview, approve/reject/correction with note                             | P21              |
| Report queue/detail       | Reason/target/reporter metadata, limited reported content, decision/note/history                                     | P21              |
| Admin records             | Accounts, company/business/branch/listing inspection and allowed status actions                                      | P21              |
| Categories                | Plumbing/Electrical types remain fixed; manage supported service categories and active state                         | P21              |

Password recovery or email OTP screens require a real delivery/security workflow and are a future extension unless requested. Do not add non-working links to auth screens.

## Key screen compositions

**Explore:** compact location header → large search field → two business-type tiles → “Branches serving your area” → photo-led branch cards. Each card shows branch name, company/verification, location, rating/count and a small service cue. Use honest no-review states and avoid fabricated nearby distance without coordinates.

**Branch services** opens directly from company and business profiles at the first available service. The three-dot menu provides All services, View branch details and service reporting. The branch details sheet contains the address, map action, branch-local hours, service areas, phone when available, reviews and reporting. Show open status only with valid timezone and hours. Keep the service list in its own searchable bottom sheet.

**Service viewer** uses a full-width photo, trade label, name, effective price, description and provider. Direct links from Explore, search, branch profiles and chat start at the chosen offering. Horizontal swipes, previous and next controls and page indicators change the whole service. Swipe up to raise the rounded panel over the photo and reveal other offers from that branch. Use a grid so horizontal gestures still change the service. All services opens the list with the current service highlighted. Selecting an offer closes the list and updates the same viewer. Message company resumes the selected discussion or attaches that offering to a draft. The standalone branch profile remains available from chat.

**Messages** groups each Customer’s conversations by branch, even when two branches share an Owner or Manager. Customer rows identify the company and branch. Company rows identify the customer by name and initials and include the branch. Owner and Manager filters use the current access scope. The tab badge counts unread messages and the Unread filter counts chats. See the [design references](../design/messages-branch-chat/image-prompts.md) and [REST and mobile behavior](19-inquiries-and-messages.md).

**Chat** uses the [company conversation mockups](../design/company-chat-preview/image-prompts.md). A compact back chevron and the tappable branch identity lead the header. The Service chip changes the discussion. Company staff with reply access also see Estimate. The opening message retains the original service card. White incoming and teal outgoing bubbles show the saved time. Private images appear inline and expand on tap. Voice notes show a playback control, waveform and duration. The outgoing bubble displays a small clock during submission. Plus sends the selected photo immediately. The microphone swaps the input for a timer, live levels, discard and send controls. Failed sends preserve the draft and offer retry.

Outgoing bubble timestamps carry an accessible receipt label and one tick for
sent, two ticks for delivered, or two blue ticks for seen. Live refreshes keep
the loaded chat visible. The timeline spinner appears for initial loading or a
manual pull-to-refresh.

**Owner workspace:** clear current business/branch scope above operations. Use compact lists for branches and catalogue, generous forms for editing. Manager access editor has separate target rows and action checkboxes with a final readable summary; avoid a single “full access” toggle that conceals scope.

**Admin:** neutral, readable queues with textual status and timestamps. Decision screens show the exact affected record and require a deliberate action; corrections/rejection/moderation include a note. Private media only loads through authorized report/submission context.

## Platform behavior and quality

| Concern     | Android                                                          | iOS                                                                                              |
| ----------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Navigation  | Hardware/predictive back and native modal behavior               | Native back swipe, modal gestures and safe-area home indicator                                   |
| Layout      | Edge-to-edge system bars and keyboard resize checked             | Notch/island, keyboard and safe area checked                                                     |
| Permissions | Runtime notifications/location/media as applicable to OS version | Clear purpose strings; Photos limited access; location optional; notification request in context |
| Haptics     | Optional, lightweight and only if native support selected        | Optional selection/success feedback; do not add a dependency just for decoration                 |
| Maps        | Proposed Google Maps adapter with restricted native key          | Proposed Apple Maps default; same server search/list data                                        |
| Text        | Dynamic font scaling, TalkBack focus/labels                      | Dynamic Type scaling, VoiceOver focus/labels                                                     |

Discovery works with manual location selection when location permission is denied. Maps are optional display; saved search data remains authoritative. Ask permission when the user invokes an action, not as a stack of launch prompts. Repeated API errors retain entered form values and explain an actionable retry.

## Visual acceptance

- Preview new mobile designs at **384 dp** logical width (the V2409 test phone), but never lock React Native layouts to 384 dp. At 20 dp gutters, the usable content width is about 344 dp; let rows wrap or stack instead of shrinking text or clipping.
- Check at 360, 384 and 414 dp when possible, using real-length names, addresses and emails plus larger system text. Keep tap targets, safe areas and scrolling intact.
- Screens use shared tokens and real controls with consistent spacing and alignment.
- Primary action is clear; destructive actions and estimates have accurate labels.
- Long company/service names, addresses, prices and localized text do not clip.
- Loading/empty/error/offline/unavailable/access-revoked states receive the same design care as success.
- Real photography is licensed or provided; do not use broken random remote URLs. Add polished placeholders until assets are available.
- Review Explore, branch details, chat, Owner overview, permission editor and Admin decision screen on both platforms with screenshots when a device/runner is available.
- A screenshot supports visual review; a working interaction and real API flow are required for feature completion.
