# Customer discovery on mobile

The signed-in Customer shell opens **Explore**. The editable Pen.dev page
**Customer discovery and profiles** contains the approved Explore, filters,
list and map, company, business, branch and service designs. It also includes
loading, empty, offline, map recovery, listing-unavailable and dark previews.
Linked inquiry, review, product and report screens live on their
existing feature pages in the same canvas.

## Search and profiles

- Explore opens across Pakistan until the Customer chooses a city. The city and optional coverage area are saved on the device per account. The header collapses to a pinned title, location control, search and notifications. The pin remains tappable when only the icon fits. Scroll back or tap the active Explore tab to return to the full header.
- **What needs fixing?** offers Leaks, Sockets, Drains and Lighting. Each opens matching service results. The adjacent filter toggles **All / Plumbing / Electrical** for the branch rail and recommendations. A shortcut searches its own trade.
- **Local branches** shows up to eight branches for the selected city and coverage area. **See all** pages the same scope. With no location, **Available branches** uses the national feed.
- **Recommended for you** prioritizes the chosen area, city and surrounding cities and includes offers across Pakistan. Pull to refresh starts a new service shuffle. Explore and service search share the [service card](../design/explore-service-cards/android-service-card.png). Tap its company header for the branch-specific profile. The photo, title, description and **View service** open the selected offer. The price shares a row with **View service** and **Chat** at standard phone sizes. Whole amounts omit trailing zeros. Long prices and enlarged text can use extra lines.
- **Chat** checks the current branch and service when tapped. It resumes the matching discussion or opens a draft with the current price. The shortcut is disabled offline. An unavailable or mismatched offer cannot start a chat. Back returns directly to the feed or search results.
- **Long names** use the space left by the badge, rating and actions. Company names use one line. The branch rail allows two lines for the area and aligns the company names along the bottom. The service header allows one line for the area. Service titles and descriptions each have two lines. Text that exceeds these limits ends in an ellipsis. Action labels retain the complete names for screen readers.
- **Service details** uses the same full-screen viewer from Explore, search, branch profiles and chat. The initial online load reserves space for the photo, details and controls. Back stays available, and reduced motion keeps the placeholders still. The viewer starts with the selected offering even when it falls outside the first branch page. Swipe up to move the rounded panel over the photo. The provider card below **About this service** opens the company profile with that branch selected. Its accessibility label retains the full names. Back returns to the same service.
- **More from [branch]** previews up to four other enabled services at the same branch, with photos, names and effective prices. A compact grid becomes a single column for narrow screens or large text. Each card opens that offering. **All services** opens a searchable bottom sheet in the viewer. The section stays hidden if there are no other available services.
- **Search services or companies** opens service results for a name, company, branch or city. **Branches & map** switches to the [Pakistan directory](15-public-discovery.md#pakistan-branch-directory) with the same search text. Search leaves the preferred location intact. Clearing the map search resets it to Pakistan. Back from a profile preserves the query and selection.
- An Explore highlight, search result or selected map card opens the company
  directly with the matching branch selected. The public company branch page
  supplies counts across both businesses. Only **Branches** and **About**
  are tabs on the company profile. Under **Company branches**, the **All**,
  **Electrical** and **Plumbing** filters apply to both the map and list. The
  short map sits directly above the selected branch card. A pin or row selects the
  highlighted card with its service count and **View services** action.
- **View services** on a company or business profile opens the first available service directly in `BranchServiceViewer`. Back returns to the originating profile. With no services the viewer shows an empty state and keeps branch details and the map accessible.
- Swipe horizontally, tap an arrow or use a page indicator to browse the branch. The next page loads near the end. The photo and service details slide beneath a fixed header. The page marker follows the movement, and the arrows and message action stay in place. Reduced motion makes arrow and indicator changes immediate.
- **All services** is available beside the related offers and in the three-dot menu. The sheet highlights the current service, supports server-side search and pagination, and shows the branch, result count, photos and prices. Selecting a result closes the sheet and updates the current viewer. Closing without a selection preserves the current offering.
- **View branch details** in the three-dot menu shows the address, map link, service area, branch-local hours and expandable week. Open status accounts for shifts carried over from the previous day. A missing phone number hides **Call branch**. Reviews and reporting use the branch ID. The menu also offers service reporting.
- The viewer and sheet omit a trailing `.00` while retaining fractional prices. **Message company** uses the active, revalidated branch service. Inquiry drafts keep the original decimal string. The separate **Message company** chooser still opens a discussion directly after selection.
- The company **About** tab groups the description, business branch counts and
  public contacts. Reviews are available from the business profile's Reviews
  shortcut. Portfolio has been removed from the application.
- Opening a business from **About → Businesses** shows its company logo and cover,
  business identity, published rating, description and
  **Products / Reviews** shortcuts. The header uses the business
  response's company logo while the full company query loads, then its current
  media. An absent cover falls back to the company logo; an absent logo uses a
  trade icon. Cover delivery and company-image requests provide retry controls.
  A short, full-content-width map
  sits above **Available branches**. The list shows actual branch addresses,
  ratings and service counts from the existing company-branch response when
  available. The business-branch endpoint remains the paginated list source.
  Tapping a branch card, its **View services** label or an individual map pin
  opens `BranchServiceViewer` with that branch's company, business and branch
  IDs, matching the company profile's **View services** action. Back
  returns to the business list, then to the company About tab.
- Results and profiles show currency codes and effective prices, including
  zero prices. Profiles show public rating summaries and counts,
  verified company status, employee count, contact details, coverage and
  branch-local hours, including overnight intervals. Media uses P06 public
  delivery where a listing has an image.
- Explore branch cards use the public company logo or service-type icon.
  Service posts show the service's own authorized image, with a text-first
  card when there is no reference. See the [expanded Explore](../design/explore-feed-kits/problem-and-budget-v2/01-explore-local-branches.png) and [scrolled service cards](../design/explore-feed-kits/problem-and-budget-v2/02-explore-service-cards.png) for the approved visual references. The four shortcut pictures and header illustration are bundled with the app.
- A branch service opens the existing inquiry flow with the selected branch,
  service and currency. From the feed, **Start inquiry** opens a composer
  with the same listing context; it is not a booking or checkout. Profiles
  link to published reviews and business products. Public review cards display
  the rating, comment and date, with a report action.

## Maps and permissions

### Company Profile → Branches

The Company Profile map uses [MapLibre React Native](https://maplibre.org/maplibre-react-native/docs/setup/react-native/)
and [OpenFreeMap vector tiles based on OpenStreetMap](https://openfreemap.org/quick_start/).
It needs no Maps API key, Google billing, or additional environment variables.
Rebuild the Android app; for iOS, install Pods and build the workspace on macOS.
The map uses the existing branch results, selected branch card, category filters,
nearby branch groups, and **View services** action. It does not request device
location. Map credits are visible and a failed or offline map still offers the
branch list. OpenFreeMap is a public best-effort service; the app only loads
tiles for interactive viewing and does not download offline regions.

The map spans the list width at a 2.75:1 aspect ratio, with a height between
96 and 168 logical pixels plus provider credits. It fits the loaded branches
in the active category. Pins display branch names. Tap a pin, its name, a
branch row or the selected card's branch details to center the map on the
saved coordinates at neighborhood zoom (14). A numbered pin opens the nearby
branch names so you can choose the exact location. After panning, tap the
branch again to recenter. **All locations** floats inside the lower-right
corner of the map, so restoring the overview keeps the selected card in place.
At large font sizes the control uses the expand icon with a screen reader label.
Long pin labels are shortened. The selected card gives the branch name two
lines and retains the full name for accessibility. **View services** has its
own full-width row below the branch details. **View on map** in the branch
details sheet opens the same neighborhood view. Back returns to the viewer.

The business profile reuses this map in a compact overview above its branch
list. Pan and zoom gestures are disabled in the small preview; pins still open
branch services, and grouped pins offer the affected branches. Attribution stays
visible. The map fits loaded business branches and indicates when more pages
remain. Offline/tile failure leaves the list usable, with map retry on failure.
This 21 December design was implemented from the approved image without Pen.dev
changes at the user's request; native verification is still outstanding.

### Pakistan search map

The **Branches & map** tab reuses the MapLibre/OpenFreeMap setup
above, with the Liberty street style in light mode and Dark at night. It
needs no new native dependency or location permission. It loads saved
pins in independent marker pages, not just the cards currently on screen. It
fits completed results unless a customer has interacted with the map, and
**Fit branch locations** restores the result overview. Nearby pins cluster;
coincident pins can be opened as a list. A pin and **Show on map** both select
the existing branch, and **View company** opens its public profile. Tile or
marker failures leave the list usable and provide separate retry actions.

### Owner branch picker

The existing RN CLI projects autolink `react-native-maps@1.29.11` and
`@react-native-community/geolocation@3.4.0`. The maps release supports Fabric
with React Native 0.81.1 and newer. Geolocation supports TurboModules. See
[maps installation](https://github.com/react-native-maps/react-native-maps/blob/master/docs/installation.md)
and the [geolocation configuration guide](https://github.com/michalchudziak/react-native-geolocation).
On Android, the package's generated JNI calls an overload that RN 0.89 still
implements for older bindings and marks deprecated. The app CMake file keeps
deprecation warnings nonfatal for the generated `react_codegen_RNMapsSpecs`
target. React Native's standard application CMake setup handles autolinking.

- The Owner picker still uses Maps SDK for Android. Set
  `ANDROID_MAPS_API_KEY` in the ignored `.env.company.debug` and rebuild the
  matching APK. In Google Cloud, restrict the key to Maps SDK for Android,
  `com.servoryxmobile.company.debug` and its signing certificate SHA-1.
  Keep provider credentials outside tracked files.
- iOS uses Apple Maps through the existing CocoaPods project. On macOS,
  follow the [native setup guide](06-local-setup.md) for `bundle exec pod install`
  and build the CocoaPods workspace. Apple Maps needs no Google key.

With a configured Android build or a Mac running an iOS build, verify the
following on a device or simulator against a replica-backed API with a visible
listing in its database. Use the [local API networking instructions](06-local-setup.md)
for the target device.

1. Sign in to a Customer build. Open search and select **Branches & map**.
   Search a known saved city, company and branch
   by name. Check the map appears above the list, city pins finish loading
   before card pagination, and pin selection opens the matching company.
2. Confirm Pakistan search does not request location permission. Test map
   fallback separately from the list, and verify retry using a connected build.
3. Open a branch, service and linked profiles. Check back gestures, large text,
   screen reader labels, keyboard behavior and safe areas against the Pen.dev
   frames. The [progress tracker](PROGRESS.md) records completed checks.
