# Customer discovery on mobile

The signed-in Customer shell opens **Explore**. The editable Pen.dev page
**Customer discovery and profiles** contains the approved Explore, filters,
list and map, company, business, branch and service designs. It also includes
loading, empty, offline, map recovery, listing-unavailable and dark previews.
Linked inquiry, review, product, portfolio and report screens live on their
existing feature pages in the same canvas.

## Search and profiles

- Explore retains its existing header, Pakistan location control, category
  controls, search banner, and card styling. Its directory starts with a stable
  shuffle across both categories. Tap a category to refine it or tap again to
  clear the refinement. **Load more** continues that order; pull to refresh
  starts a new shuffle. Cards retain real names, ratings and service prices.
- The Pakistan control and **Search branches** both open one search field and
  a map above the results. Search by city, company or branch name using the
  [Pakistan directory contract](15-public-discovery.md#pakistan-branch-directory).
  Clearing resets the map to Pakistan. Back from a profile preserves the
  current query, loaded cards and selection.
- An Explore highlight, search result or selected map card opens the company
  directly with the matching branch selected. The public company branch page
  supplies counts across both businesses. **Branches**, **About**, **Reviews**
  and **Portfolio** are available on the profile. Branches support company-wide
  List and Map views with the same category filters and selection. If nearby
  pins group at low zoom, the group opens a list of the affected branches.
- **View services** opens the selected branch catalogue with its images and
  effective prices. From there, open a service detail to start an inquiry or
  open branch details for coverage, hours and contact information.
  The [approved chooser PNG](../design/explore-service-refresh/choose-a-service.png)
  uses a compact branch summary and a stand-alone **Map** action. Search
  filters service names across the server catalogue, not just loaded results.
- The company **About** tab groups the description, business branch counts and
  public contacts. **Reviews** shows the published rating and up to three recent
  reviews, with the full review list available from the tab. **Portfolio** shows
  up to three published projects with their photos, opens an individual project,
  and links to the full company gallery. The two previews use the existing
  public endpoints with `limit=3` and fetch when their tabs are opened.
- Results and profiles show currency codes with the original decimal strings,
  including zero prices. Profiles show public rating summaries and counts,
  verified company status, employee count, contact details, coverage and
  branch-local hours, including overnight intervals. Media uses P06 public
  delivery where a listing has an image.
- The Explore hero is bundled brand photography. Branch cards use the public
  company logo or service-type icon because the branch DTO has no branch photo.
  Service, company and gallery photos use their own authorised media references.
  The canvas sample photos and listing values are design fixtures.
- A branch service opens the existing inquiry flow with the selected branch,
  service and currency. Profiles link to published reviews, products or
  portfolio entries at their supported scopes. Public review cards display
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

### Pakistan search map

The dedicated Search branches screen reuses the MapLibre/OpenFreeMap setup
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

1. Sign in to a Customer build. Search a known saved city, company and branch
   by name. Check the map appears above the list, city pins finish loading
   before card pagination, and pin selection opens the matching company.
2. Confirm Pakistan search does not request location permission. Test map
   fallback separately from the list, and verify retry using a connected build.
3. Open a branch, service and linked profiles. Check back gestures, large text,
   screen reader labels, keyboard behavior and safe areas against the Pen.dev
   frames. The [progress tracker](PROGRESS.md) records completed checks.
