# Servoryx Messages UI concepts

Built-in ImageGen produced four paired mockups for review. Names, photos, logos, times and prices are illustrative. Each pair shows two mobile screens.

| Board | Left | Right |
| --- | --- | --- |
| [01 · First contact](01-service-and-first-message.png) | Service details with Message company | First message with selected service and optional photo |
| [02 · Customer](02-customer-messages.png) | Separate rows for Clifton and DHA | Service card and company estimate |
| [03 · Company](03-owner-manager-inboxes.png) | Owner across branches | Manager with access to Clifton and DHA plumbing only |
| [04 · Conversations](04-team-chat-and-discussions.png) | Staff attribution inside the company | Customer switching discussions within Clifton |

Each customer has one conversation per branch. Each service discussion keeps its own inquiry, estimate history and review eligibility. The first message requires text. The service card shows the listed price. The estimate is a separate message.

## ImageGen prompts

Generate board 02 first using the shared prompt and its board prompt. For the other boards, combine the shared prompt, the reference instruction and the individual board prompt. Use board 02 as reference 1. Board 01 also uses [the previous service detail concept](../service-detail-recommendations/01-more-from-branch.png) as reference 2. Apply the correction to the first draft of board 01.

### Shared prompt

```text
Use case: ui-mockup. Make a pixel-perfect high-fidelity mobile UI design for Servoryx, a Pakistani home service marketplace. Render one square image showing exactly TWO complete, separate, tall app screenshots side by side, aligned flush to the top and bottom. Both are full flat mobile screen artboards, each approx 390 x 844 logical px, square external corners. Hairline edges, with just a narrow pale cool gray vertical gutter between them. Straight-on orthographic Figma export, no device casing, no mock phone, no angle, shadow, bezel, notch, caption, canvas title, annotation or marketing text. UI fills the image. All text crisp, precise English. Each screen starts with a native status bar (10:48, signal, wifi, battery) and ends with a thin black gesture line. Both entire bottom controls must be visible.
Servoryx visual identity: premium but practical. Warm white backgrounds, deep navy #142D3E headings, slate gray secondary copy, rich dark teal #006B5F actions, pale mint #E6F3EE accents. Native modern SF Pro or Roboto sans, bold 28px screen titles, 16-17px names, 14-15px secondary type, generous 18px side margins, balanced vertical rhythm, polished simple Lucide outline icons, thin gray dividers. Expressive high-quality, original circular company logos. Flowline Services logo is a white simplified water droplet with two sweeping white wave lines on a deep teal circle. Tiny teal scalloped verified check badge after company names. Distinct readable typographic hierarchy. Avoid excessive decoration, background patterns, gradients, lorem ipsum, repeated rows, bottom controls cut off, stray text, made-up read ticks, phone/video icons, pricing actions, bookings or payments. Respect each phone's independent navigation.
```

### Reference instruction for 01, 03 and 04

```text
Reference image 1 is the approved visual style sample of the customer Messages app. Create a matching pair of NEW screens in this exact product, keeping the edge-to-edge two-screen split layout, colors, header rhythm, font sizes, icon weights, spacing and status bars. Replace content with the following two screens. Do not print role headings, panel labels or specifications on the canvas.
```

### 02 · Customer

```text
LEFT SCREEN — Customer conversation list. White, large title "Messages" aligned left. Muted gray rounded search field with small magnifier "Search company, branch or service". Under search two compact horizontal pills, selected solid teal "All" and pale "Unread  2". Six distinct conversations stacked in one clean white list with thin inset dividers, no boxed cards. Each row has 48px circular brand logo left, bold name + small verification, time right, branch and city line, then a one-line last message. Teal unread number circles at far right on first two rows only. Show the same Flowline logo in both its branches. Use these exact six entries in order:
1. "Flowline Services" 10:48 / "Clifton Branch · Karachi" / tiny document icon "Estimate · PKR 2,800" unread badge 1.
2. "PowerFix Electric" 10:24 / "Gulshan Branch · Karachi" / "Can you share a photo?" unread badge 2. Gold lightning mark on navy.
3. "Flowline Services" Yesterday / "DHA Branch · Karachi" / "You: Thank you!"
4. "Aqua Care" Tue / "PECHS Branch · Karachi" / "We can check the pipe." Blue wave logo.
5. "Volt Works" Mon / "North Nazimabad · Karachi" / camera outline and "Photo". Violet geometric mark.
6. "Copperleaf" Sun / "Saddar Branch · Karachi" / "You: Is the fitting included?" Orange leaf on forest green.
Fixed white bottom navigation, three equal tabs with outline icons above labels "Explore" compass, "Messages" two overlapping chat bubbles active in teal, "Account" person. 
RIGHT SCREEN — Customer opens the first conversation. Chat header white with back chevron, same circular Flowline logo, bold "Flowline Services" + verified, smaller subtitle "Clifton Branch · Karachi", vertical three-dot menu. No tabs. Very pale neutral background. Small centered "Today". This is a refined modern chat timeline. Right-aligned outgoing pale mint bubble with a white compact embedded service card ABOVE text. The card features a detailed realistic square photo of a steel kitchen sink drain being cleaned on its left. On right precise lines "Drain cleaning", "Clifton Branch", teal "PKR 2,500" and small chevron. Below card within same bubble "My kitchen sink is draining slowly. Can you help?" tiny "10:40". Then a white left bubble "Sure. Is it just the kitchen sink?" "10:42". Right mint bubble "Yes, just the kitchen." "10:44". Then an incoming white estimate card, left aligned with elegant slim teal accent, a small file icon beside "Estimate", large bold teal "PKR 2,800", "Drain cleaning" and "Includes inspection and drain clearing." and quiet gray time "10:48". At bottom a slim context selector with tiny layers icon "Discussing · Drain cleaning" down chevron. Composer dock anchored to base with plus icon, rounded white field "Message" with photo icon, solid round teal paper-plane send action. No other buttons.
```

### 01 · First contact

```text
Reference image 2 is the existing portrait Service details UI in Servoryx. Retain its action hierarchy and image-first rhythm on the left, adapt its content to the drain service, integrate it with the status bar, gesture line and type scale in reference 1. Use 10:39 on both clocks. 
LEFT — "Service details" header with back arrow in pale mint rounded square. Beautiful wide rounded photo, a realistic close-up of black-gloved plumbing technician feeding a flexible drain snake into a clean stainless steel kitchen sink drain. Below, large left aligned title "Drain cleaning", teal price "PKR 2,500". Compact outlined company profile row with Flowline's round logo, "Flowline Services" + verified badge, "Clifton Branch · Karachi" and right chevron. Next "About this service" followed by "Clears kitchen and bathroom drains and checks water flow." small quiet flag action "Report service". Light divider. "More from Clifton" and teal "View all" on same line. Two small side-by-side related photo tiles "Pipe leak repair" and "Tap fitting" with corresponding realistic plumbing photos. Bottom fixed full width generously rounded deep teal button with white outline overlapping chat bubbles icon then white bold "Message company". No tab bar on either screen. No words 'inquiry' or 'start'.
RIGHT — First message draft, seen after the button on the left is tapped. Precisely preserve the top white chat header from reference 1, with back arrow, Flowline's teal drop logo, "Flowline Services" next to verification and "Clifton Branch · Karachi", and vertical ellipsis. Very pale neutral chat background. This is BEFORE sending. No message bubbles, no timeline, no estimates. In the open space under the header center a quiet mint circle with a simple outline double-chat icon, then "Message Clifton Branch" in medium bold and "Describe the problem or add a photo." in secondary text. Place an attached service preview directly above and connected to the input area. White sheet, small teal text "Asking about" and close x, the same photo thumbnail as on left, text "Drain cleaning", "Clifton Branch", bold teal "PKR 2,500". White composer strip with plus circle, multiline rounded input containing the actual typed draft "My kitchen sink is draining slowly. Can you help?" and a slim teal blinking cursor, solid teal round send icon. Under that, a realistic native English QWERTY mobile keyboard in standard layout fills the lower third with three lines of white letter keys on light gray, space bar, return, and gesture line. Precisely balanced, handsome and easy to read.
```

### 01 · Final correction

```text
Use case: precise-object-edit. Make a precise text correction on the attached square pair of app screenshots, preserving everything else. Edit only these two short text strings, retaining their original styling:
1. On the left at the very bottom below the small photo of a pipe with a wrench, the "Pipe leak repair" related service tile currently reads "PKR 2,000". Replace its price with exactly "PKR 1,800" in teal. Leave the "Tap fitting" tile at PKR 2,400. Drain cleaning stays PKR 2,500 on both screens.
2. On the right directly below the heading "Message Clifton Branch", replace the gray instruction line with exactly "Describe the issue. Photo optional." keeping the font, size and alignment.
Do not change any other text, photos, icons, spacing, full QWERTY keyboard, composition, gesture indicators or colors. Same image size and square framing, both complete screens included, no extra margins.
```

### 03 · Company

```text
Both panels are Company app inboxes. Customers here are people. Do NOT reuse any list content from the reference, use small circular profile photographs of different adult Pakistani customers, warm natural casual headshots and a couple of pastel initials avatars. No verification checks on customers. White lists with very fine inset gray dividers; aligned time column on far right. For shared customers, repeat the same face on both screens.
LEFT SCREEN — Owner of Flowline Services. Large title "Messages". Just below put the small teal drop logo and text "Flowline Services" then a restrained muted "Owner" tag on right. Two minimal outlined dropdowns "All businesses" and "All branches" with down chevrons, side by side. Search field with magnifier, placeholder "Search customers". Three compact filters "All" (teal active), "Unread", "Unanswered". Five airy rows each with avatar, bold name, secondary branch and service type and a last message. Use exact copy, one name per row, no repetition: 
1 "Ahmed Ali" (young bearded man with navy shirt) 10:48 / "Clifton · Plumbing" / small document icon "Hassan: Estimate · PKR 2,800"
2 "Sara Khan" (woman with cream headscarf) 10:35 / "DHA · Plumbing" / "The pipe is leaking again." unread circle 1
3 "Bilal Ahmed" (man with glasses) 10:12 / "Gulshan · Electrical" / "Can you check the wiring?" unread 2
4 "Mariam Aziz" (pastel MA initials) Yesterday / "Clifton · Plumbing" / little image icon "Photo"
5 "Zain Malik" (man in gray) Mon / "Saddar · Electrical" / "Thank you!"
Owner's fixed white bottom tab bar has exactly four equal tabs with outline icons "Overview", "Workspace", "Messages" (active teal overlapping bubbles), "Account".
RIGHT SCREEN — A manager with permission for only two plumbing branches. Large title "Messages". Same company identity row with teal logo, "Flowline Services" and "Manager" tag on right. One clear scoped section with small blue droplet icon and "Plumbing" and chevron, then horizontally arranged branch selector pills "All assigned" active in teal, "Clifton", "DHA". Same search "Search customers". Same "All", "Unread", "Unanswered" filter row with All selected. Only the following four customers:
1 "Ahmed Ali" 10:48 / "Clifton · Plumbing" / tiny file icon "You: Estimate · PKR 2,800"
2 "Sara Khan" 10:35 / "DHA · Plumbing" / "The pipe is leaking again." unread circle 1
3 "Mariam Aziz" Yesterday / "Clifton · Plumbing" / small photo icon "Photo"
4 "Omar Shah" (pastel OS initials) Sun / "DHA · Plumbing" / "That fixed it, thanks."
Manager's bottom tab bar at exactly same height with four tabs "Overview", "Assigned", "Messages" active, "Account". No other labels. No Electrical branches on right.
```

### 04 · Conversations

```text
This pair demonstrates TWO different points of view on the same Clifton Branch chat, at two moments in time. Preserve the conversation UI from the right panel of the reference, including the pricing, clear sizes and actual photo thumbnails, pale mint outgoing bubbles on RIGHT and white incoming bubbles on LEFT. Both have the same composer dock as reference, no tab bars. 
LEFT — Company app, Owner looking at the team thread with customer Ahmed. Back arrow, small circular portrait of young Pakistani bearded adult in navy shirt, bold "Ahmed Ali" and "Clifton Branch · Plumbing" as header subtitle, vertical ellipsis. Centered "Today". Show the exact chat from the reference from the opposite viewpoint. Customer messages on the LEFT. The first incoming message is one white bubble with embedded tappable service card on top, fine gray outline, square steel sink drain-cleaning photo, "Drain cleaning", "Clifton Branch", bold teal "PKR 2,500" and chevron, then text below inside bubble "My kitchen sink is draining slowly. Can you help?" 10:40. Next right aligned pale mint company reply bubble with tiny teal bold byline "Hassan · Manager" and body "Sure. Is it just the kitchen sink?" 10:42. Then customer's white left reply "Yes, just the kitchen." 10:44. Then right mint bubble containing a small "Hassan · Manager" byline above a compact estimate card with document icon, "Estimate", "PKR 2,800", "Drain cleaning", "Includes inspection and drain clearing." 10:48. Then the slim selector bar "Discussing · Drain cleaning" and white plus, Message field with photo icon, teal round send button.
RIGHT — Customer the following day, selecting the service discussion within the SAME branch, from the composer. Same customer-side white back arrow chat header with Flowline logo, "Flowline Services" verified, "Clifton Branch · Karachi" and ellipsis as in reference. Visually show history with centered Yesterday and a previous small incoming white estimate card for "Drain cleaning" "PKR 2,800". Centered "Today". Then new right outgoing mint bubble with different service card featuring photo of a leaking pipe under a basin, "Pipe leak repair", "Clifton Branch", "PKR 1,800". Below card in same bubble "I also found a leak under the sink." 10:45. This background chat is slightly dimmed since a white native bottom sheet is currently open. White sheet covers lower 40 percent of this screen only, with soft rounded top corners and short drag handle. Bold title "Switch discussion" with x close icon. Under it small "Clifton Branch" in gray. Two clear touchable list rows with square rounded service photo thumbnails, service names and day. Row 1 "Pipe leak repair" smaller "Today" and checkmark in teal circle, pale mint highlight. Row 2 "Drain cleaning" smaller "Yesterday", unselected. Slim border and plus icon "New discussion" teal text. At bottom gesture line. No tab bar or composer over the open sheet. No other text.
```
