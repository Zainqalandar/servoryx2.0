# Explore and Choose a service — image prompts

Tool: built-in ImageGen. These are design proposals with the local Meridian
demo branch and service data. The generated thumbnails and monogram are
illustrative; implementation should use the existing public media assets.

## [Explore — Available branches](./explore-available-branches.png)

```text
Use case: ui-mockup
Asset type: first of two new native mobile app design-review pictures for Servoryx, a Pakistani plumbing and electrical marketplace.
Primary request: redesign Explore so its available branches are visible immediately and easy to compare. Render one production-quality mobile screen, not a pitch deck, not multiple screens.
Composition: portrait, front-on, edge-to-edge native smartphone screenshot designed at roughly 390x844 logical dp. Show safe areas and lightly understated status bar. No hardware bezel, no background beyond app canvas, no decorative title outside UI. One consistent 20dp gutter and 8dp spacing grid. System-like polished type (Inter / Android native sans), strong hierarchy, off-white canvas #F6F7F4, white surfaces, navy text #142D3E, teal #006B5F for actions, pale mint #E6F3EE for selection, blue #235C9A accents only for Plumbing, faint #D9E1DD dividers. Practical high contrast. Use restrained details and tidy thin outline icons.
Screen from top:
1. Big 'Explore' heading. Right aligned small functional location pill with map pin, 'Pakistan' and down chevron.
2. Two balanced segment tabs 'Plumbing' selected and 'Electrical' unselected; simple droplet and bolt outline icons.
3. Slim 72–86dp search feature block, not a tall hero. Dark teal surface with high-contrast white action text 'Search branches' and a search icon; a restrained photograph of a clean work surface and plumbing tools in the right third, tinted so the block reads as one functional tap target. This is the only large photo; prioritize actual listings over decorative display.
4. Section heading 'Available branches' and no fake total or badges. Show two full stacked white branch cards, no carousel. The card surface has 16dp corners and thin border. Keep the same repeatable hierarchy: small simple teal/neavy company logo tile with a white bolt monogram, branch name as strong prominent title, supporting 'Demo Meridian Electrical' with a small teal verified check next to it, then city and real branch rating paired with a small star. Slim divider and a short service preview row with the text 'Exposed pipe joint repair' and an aligned right price. A clean chevron at top right implies tap anywhere to open company profile with this branch selected. Do not duplicate the city inside the title area unnecessarily: real title and then the compact meta line with city and rating. 
Card 1 exact text: 'Rawalpindi Satellite Town', 'Demo Meridian Electrical', 'Rawalpindi  ·  5.0 (1)', 'Exposed pipe joint repair', 'PKR 2,000'.
Card 2 exact text: 'Lahore Johar Town', 'Demo Meridian Electrical', 'Lahore  ·  4.0 (1)', 'Exposed pipe joint repair', 'PKR 1,800'.
5. Sticky bottom tabs, 'Explore' selected with teal outline compass and pale mint background, 'Inquiries', 'Account'. 
Constraints: Render text exactly, ensure fit and readability, pin prices and use tabular-looking digits, genuine accessibility-sized controls. Good UX is to put the list above the fold. No pretend distance, no open-hours claims, no promotions, no instant booking, no filters labeled Near me, no tagline, no watermarks. Do not duplicate cards. Keep the rest of the UI clean and bridge to a matching Choose a service design.
```

## [Choose a service](./choose-a-service.png)

The Explore result was supplied as a visual style reference.

```text
Use case: ui-mockup
Asset type: second separate native mobile app design-review picture for Servoryx, companion to the Explore design.
Input image: use the first Explore mockup only as a reference for screen density, typography, color, spacing, subtle outline icons and native tab bar. Do not copy its Explore content or render it side by side.
Primary request: design a production-quality native mobile Choose a service screen for the selected Rawalpindi Satellite Town branch of Demo Meridian Electrical, browsing six real plumbing services. The experience is: confirm branch, optionally see the map, find and scan the actual services and exact branch prices, tap one row to open its details. No cart, no payment, no selection footer.
Composition: one upright, front-on, edge-to-edge portrait app screenshot, designed at roughly 390 x 844 logical dp. Absolutely no device hardware frame, desk, decorative caption, logos around the screen, or second screen. Safe-area-aware. Compose precise aligned grids and clear typography, natural legible type. Same warm canvas #F6F7F4, paper white #FFFFFF, navy text #142D3E, muted slate #536472, primary teal #006B5F, pale mint #E6F3EE, hairline border #D9E1DD. Match Explore's visual identity. Single layout should be realistic at Android widths.
Content in order top to bottom:
1. Small low-weight app bar with back arrow and 'Demo Meridian Electrical'; one large display title 'Choose a service'. No subtitle above or redundant heading.
2. Compact pale mint selected branch card with a small teal 'Selected branch' label, bold 'Rawalpindi Satellite Town', and muted 'Plumbing · Rawalpindi, PK'. One tightly outlined 'Map' button with pin icon on the right, clearly independent. This is a branch summary, not a map image: do not insert a map preview or fake routing.
3. An optional light input with neutral teal outline magnifier and placeholder 'Search services', then 'Available services' heading with '6 services' aligned to the right at the same level. Keep these compact so the service list is primary.
4. A single highly readable stacked service catalogue. Six rows with small matching realistic square photo thumbnails at left (illustrative close-ups of the specific plumbing work or fixture, no faces and no text), dark bold natural service names, teal slab of price typography with currency immediately below name, and a slim chevron at far right. Each row is one full-width tappable target. Repeating a calm white card or one white grouped surface with hairline dividers, 56–66dp row height, consistent indent. No long descriptions, no chips above each row, no badges, no colored busy assets. Use these six exact names and values:
'Exposed pipe joint repair' — 'PKR 2,000'
'Water tank float valve replacement' — 'PKR 1,800'
'Toilet flush repair' — 'PKR 1,600'
'Kitchen sink drain unclogging' — 'PKR 1,700'
'Tap and mixer replacement' — 'PKR 1,250'
'Water leak inspection' — 'PKR 1,500'
5. Existing sticky app tab bar, 'Explore' active with compass icon and pale mint treatment, 'Inquiries', 'Account', same as the reference. Keep it compact without pushing the list out.
Constraints: One mockup only. The price hierarchy and service row alignment must be readable at phone size. Exact spellings and prices, each service exactly once. If vertical space needs adjustment, reduce header height and whitespace instead of reducing primary legibility. No fabricated features, no availability/timing promises, no discount/stock badges, no instant booking, no extra promotional text or footer action.
```
