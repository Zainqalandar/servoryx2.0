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
- **Recommended for you** prioritizes the chosen area, city and surrounding cities and includes offers across Pakistan. The card shows the actual branch, its review summary, service photo when available, category, description and exact price. Whole prices omit trailing zeros on these cards. Tap the company for its profile or **View service** for the selected branch offer. Pull to refresh starts a new service shuffle.
- **Long names** use the space left by the badge, rating and actions. Company names use one line. The branch rail allows two lines for the area and aligns the company names along the bottom. The service footer allows one line for the area. Service titles and descriptions each have two lines. Text that exceeds these limits ends in an ellipsis. Action labels retain the complete names for screen readers.
- On **Service details**, the provider card above **About this service** keeps the company and branch labels to one line with an ellipsis. The whole card opens the company profile with that branch selected; its accessibility label retains the full names. Back returns to the same service.
- Below the service report action, **More from [branch]** previews other enabled services from the same branch in a horizontal photo, name and effective-price rail. The current service is excluded. A card opens that service's details, and **View all** opens the existing selected-branch **Choose a service** screen used by the company profile's **View services** action. The rail is hidden when there are no other available services.
- **Search services or companies** opens service results for a name, company, branch or city. **Branches & map** switches to the [Pakistan directory](15-public-discovery.md#pakistan-branch-directory) with the same search text. Search leaves the preferred location intact. Clearing the map search resets it to Pakistan. Back from a profile preserves the query and selection.
- An Explore highlight, search result or selected map card opens the company
  directly with the matching branch selected. The public company branch page
  supplies counts across both businesses. Only **Branches** and **About**
  are tabs on the company profile. Branches support company-wide
  List and Map views with the same category filters and selection. If nearby
  pins group at low zoom, the group opens a list of the affected branches.
- **View services** opens the selected branch catalogue with its images and
  effective prices. From there, open a service detail to start an inquiry or
  open branch details for coverage, hours and contact information.
  The [approved chooser PNG](../design/explore-service-refresh/choose-a-service.png)
  uses a compact branch summary and a stand-alone **Map** action. Search
  filters service names across the server catalogue, not just loaded results.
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
  opens `InquiryServices` with `browse: true` and that branch's company/business
  IDs, matching the company profile's existing **View services** action. Back
  returns to the business list, then to the company About tab.
- Results and profiles show currency codes with the original decimal strings,
  including zero prices. Profiles show public rating summaries and counts,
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

### Company Profile → Branches → Map

The Company Profile map uses [MapLibre React Native](https://maplibre.org/maplibre-react-native/docs/setup/react-native/)
and [OpenFreeMap vector tiles based on OpenStreetMap](https://openfreemap.org/quick_start/).
It needs no Maps API key, Google billing, or additional environment variables.
Rebuild the Android app; for iOS, install Pods and build the workspace on macOS.
The map uses the existing branch results, selected branch card, category filters,
nearby branch groups, and **View services** action. It does not request device
location. Map credits are visible and a failed or offline map still offers the
branch list. OpenFreeMap is a public best-effort service; the app only loads
tiles for interactive viewing and does not download offline regions.

The overview fits all loaded branches in the active category and labels each
pin with its branch name. Nearby branches share a numbered pin until the
zoom level separates them. Groups of two show both names; larger groups show
a featured branch and a nearby count. Tap a pin or its label to select the
branch or open the group. Use **All locations** to restore the overview. Zoom-in buttons
focus the selected branch by default; after a manual pan or pinch they zoom
around the current map center. On **Choose a service**, the selected branch
card opens the Company Profile map centered on that branch's stored
coordinates. Back returns to the same service chooser.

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
