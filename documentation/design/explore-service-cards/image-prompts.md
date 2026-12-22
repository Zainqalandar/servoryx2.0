# Explore service card previews

Built-in ImageGen generated each preview using the [existing Android Explore feed](../explore-feed-kits/problem-and-budget-v2/android-services.png) as the visual reference. Both proposals use the same first service to make comparison easier. Sample copy and logos illustrate the layouts.

## Proposed taps

- The photo, service text and **View service** open the current service viewer on the chosen branch service. Keep the existing swipe controls, related services and Back behavior.
- The company row opens the company profile with that branch selected.
- The separate chat control follows **Message company** for that branch and service after the same availability checks. Opening it does not send a message.

## Shared prompt

Each prompt consisted of this shared text followed by the corresponding design direction below.

```text
Use case: ui-mockup
Create one very polished, production-ready native mobile design preview of the Servoryx customer Explore feed in Karachi. The supplied screenshot is a reference for the surrounding UI, listing data, brand and realistic photographs. Completely redesign the service cards. Render ONE straight-on, edge-to-edge, tall, portrait mobile app screenshot, approximately 9:19.5 aspect ratio. No phone frame, side by side samples, annotations, titles outside the UI or mockup background.
Preserve the app shell closely. Compact solid dark teal #006155 toolbar with white 'Explore' on the left, then pin icon, 'Karachi' and downward chevron, search icon and bell icon on the right. A small normal system status bar above it on the same teal. Below with a 16dp gutter place 'Recommended for you' in bold navy on a very light warm gray #F6F7F4 canvas. No extra widgets. At the bottom a fixed white tab bar with three equally spaced outlined icons with labels underneath: selected teal compass 'Explore', muted speech bubble 'Messages' (the updated name), person 'Account'. 
Design like a beautifully executed Figma component using a clean humanist sans-serif, exact text, careful kerning, sturdy typography, clear padding and restrained Lucide outline icons. Card surfaces white, 18dp corners with a hairline light gray-green border and a barely visible shadow, dark navy #142D3E main text, slate #536472 secondary text, rich teal #006B5F for actions. One column, 16dp outer margins, 16dp vertical gaps. Just a little taller per card than the reference. The entire first service card is the main focus, then show the start of the next card clearly repeating the layout, naturally cut off by the sticky tab bar, as a real scrollable feed. Keep control sizes comfortable. No favorites, booking, sales copy, fake ratings, extra actions or decorations. No other text. Do not display the prompt.
First card content, exact strings: 'Electrical' with small amber lightning bolt, 'Store aisle LED batten inspection', 'Check the aisle light fitting for faults and uneven lighting.', 'Demo Delta Works Services' with a small teal verified check seal directly next to the name, 'Shah Faisal Colony' with a small outline map pin, 'PKR 2,050'. Use the maroon square company logo with the geometric orange triangular mark from the reference. Excellent realistic photograph of the same Pakistani electrician wearing a yellow hard hat, navy work shirt, and high-vis vest, focused on checking a glowing linear ceiling light in a store aisle, daylight and warm natural highlights. Keep his face and the light clear of any type. 
Second partial card: 'Plumbing' with blue outline droplet, realistic close-up of a technician fitting a new black rubber washer at the side of a clean white cistern like the reference, 'Toilet side inlet washer fitting', if visible 'Demo Marshflow Plumbing' with verified seal and turquoise geometric mark on charcoal square, 'Clifton', 'PKR 1,920'.
```

## [A · View service button and chat icon](./01-view-service.png)

```text
Design direction A — image-led card with an uncluttered white reading area, like a premium service directory. Follow this exact card structure from top to bottom.
1. Full-width vibrant, sharp, naturally lit work photograph clipped at the two top corners, about 2.15:1 image ratio. Only a compact floating white category pill 'Electrical' with amber bolt inset top left. Keep this photo bright, no gradient or title on photo.
2. White content body with 16dp padding. Full-width bold 21dp navy service title on one or two balanced lines, muted legible 15dp description just below. Then a compact neatly spaced company row, small rounded square provider logo on the left, the verified company name and branch location stacked on its right. A single thin gray right chevron aligned at the far right for profile.
3. A very subtle divider, then a dedicated bottom action row with bold rich teal price 'PKR 2,050' left-aligned, and on the right two independent controls spaced 8dp apart. First a solid deep teal rounded rectangle 'View service' with white type and a thin right chevron, then an equally tall 48dp light mint #E6F3EE rounded square containing a large crisp dark teal OUTLINE CHAT BUBBLE ICON with three horizontal dots. The easy to see chat icon is essential. No text inside this small square. Never combine the two buttons. Aim for elegance and a clean predictable rhythm. Repeat on next card.
```

## [B · Company header and labelled Chat button](./02-chat.png)

```text
Design direction B — provider-first card with a striking cinematic full-bleed photo and high contrast overlaid title, then a pair of clearly labelled actions. Follow this exact card structure from top to bottom.
1. Begin the white card with a compact white 66dp provider header. Rounded square company logo left, bold company name with teal verified seal and the muted location line with pin beneath. A quiet gray right chevron at far right for profile.
2. Immediately beneath it a generous full-bleed landscape work photograph about 1.85:1 across the full width of the card. Electrician's face in the upper right looking at the light, warm light in the background. Place the 'Electrical' category pill in white at the upper left. An elegant deep midnight navy transparent gradient fades up from the bottom of the photograph to allow a crisp high contrast, bold white left-aligned title 'Store aisle LED batten inspection' in the lower left of the photo, naturally balanced over two lines. Do not repeat the title. 
3. Return to pure white below the photo. Muted description across two lines with 16dp padding then a bottom row of bold teal 'PKR 2,050' at left, a clearly tappable teal text link 'View service' with a thin chevron in the middle and a separated solid deep teal rounded button at right with a white outlined CHAT BUBBLE ICON and the exact white label 'Chat' beside the icon. Keep these three elements comfortably spaced. This is a clear, prominent one-tap Chat action. No other buttons. Next card repeats provider header above the photo, creating a recognizable visual rhythm.
```
