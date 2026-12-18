# Explore aur Search branches — Pakistan

**Status: Implemented.** [Editable Pen.dev frames](../servoryx-mobile-ui.pen), app aur API changes ready hain. Native verification ka status [progress tracker](../../implementation/PROGRESS.md#17-december-2026--explore-pakistan-implementation) mein hai.

**Proposed next revision:** [City-first Explore aur service feed](../explore-city-feed/plan.md) home ke liye selected city, branch slider aur service feed plan karta hai. Neeche implemented nationwide search aur uski historical home behavior ki reference hai.

## Visual mockups

- [Explore aur city search](01-explore-and-city-search.png): mixed branch feed, Pakistan map on entry, aur Karachi ke clustered pins ke neeche branch list.
- [Search interactions](02-search-interactions.png): company search across cities, selected branch ka **View company** action, aur map unavailable hone par usable results.

Maps aur sample data illustrative hain. Implementation mein real map tiles, saved coordinates aur API data use honge. [Image generation prompts](image-prompts.md).

## 1. Explore: Available branches

- Existing **Explore** design, including the **Search branches** banner, Pakistan control, Plumbing/Electrical controls and bottom tabs, stays unchanged. As clarified before implementation, tapping Pakistan opens the new Search screen instead of a country picker. The feed defaults to both categories; the existing controls refine it and tapping the selected category clears that refinement.
- **Available branches** ke neeche Pakistan ki sabhi *publicly available* companies ki eligible branches ek hi mixed, shuffled list mein dikhein. Company ya city ke hisaab se grouping nahi hogi. Har branch ki ek card hogi, chahe us par kitni services hon. Unverified/inactive companies aur unavailable branches public list mein nahi aayengi.
- Existing branch card ka design rakhein: branch name, company/logo, city, business type aur rating. Service preview ka API-returned effective price aur currency, jaise `PKR 2,000.00`, preserve karein. Card tap se **Company Profile** usi branch ke saath open ho; wahaan se current services/inquiry flow preserve rahe.
- Pehli page server se aaye, phir **Load more** se baqi branches. Shuffle poori eligible directory par ho, sirf pehli page par nahi. Scroll, retry aur profile se Back par order stable rahe; pull-to-refresh naya shuffle shuru kare. Browse state aur scroll position Back par restore hon.

## 2. Search branches: ek field, map, phir list

| Screen order | UI aur behavior |
| --- | --- |
| Header | Back chevron aur **Search branches**. |
| Search field | Placeholder **City, company or branch name**. Search icon, clear button aur keyboard ka Search action. Country, category, service aur area ke alag fields nahi honge. |
| Map | Field ke neeche responsive native map card. Start par Pakistan ka overview, bina GPS prompt aur bina guessed pins ke. Result aane par map returned pins ko fit kare; same location ke multiple branches cluster mein khul sakein. |
| Results | Map ke neeche ek scrollable branch list. Exact city par heading jaise **Branches in Karachi**; baqi searches par **Search results**. Branch name, company, city/address aur category scan karna asaan ho. |

- Exact city, misal `Karachi`, us saved city ki tamam eligible branches match kare, dono categories aur sab companies se. Company name, misal `Demo Meridian Electrical`, us company ki eligible Pakistani branches mukhtalif cities mein dikhaye. Branch name, misal `Karachi Saddar`, naam se matched branch(es) dikhaye. Partial names bhi search ho sakein. `Clifton` tabhi match ho jab kisi searchable naam ka hissa ho, na ke sirf address ya service area mein.
- Typing par short debounce, keyboard Search par foran apply. Clear se query, pins aur results reset hon aur map Pakistan overview par wapas aaye. Nayi query purani request aur pin loading cancel kare; purane results naye text ke neeche na dikhayein.
- City search mein **map us city ke poore matching set** ke saved pins load kare, chahe list mein abhi sirf pehli page ho. Company/branch search bhi matching pins hi dikhaye. Ek result par comfortable street zoom; multiple par padded fit. Marker loading complete hone par full set auto-fit ho, agar user ne map move ya branch select na ki ho. **Fit results** se full set dobara frame ho sake.
- Marker tap se branch preview (branch name, company, **View company**) khule. Cluster tap se zoom ya grouped branches ki list khule, including pins at identical coordinates. Result card ka accessible **Show on map** action wahi pin select kare; main card existing Company Profile khole. Pin ki list page abhi load na hui ho tab bhi preview aur profile link kaam kare. Back par query, loaded pages, selection aur map viewport restore hon.

## 3. Design aur states

- [Existing Pen.dev canvas](../servoryx-mobile-ui.pen) ke Customer discovery page par eight editable Search branches frames add kiye: entry, city, company, branch selected, fallback, no matches, loading and dark mode. Existing Explore frames, [banner/card design](../explore-service-refresh/explore-available-branches.png) aur [mobile design tokens](../../implementation/03-mobile-design.md) preserve kiye.
- 384 dp base, 20 dp gutters, compact map roughly 240–280 dp tall on a standard portrait phone, and a visible start of results below it. Warm off-white canvas, navy type, teal selected marker, restrained category accents. Light aur dark styles, 48 dp Android / 44 pt iOS touch targets, readable wrapping, and no fixed row height. Search field keyboard ke saath visible rahe; map gestures aur list scrolling alag se usable hon. Screen-reader users ko map ke baghair bhi har result aur profile action milna chahiye.
- Initial map ko error na samjhein. Loading mein branch skeletons; additional marker pages par **Loading locations**. Zero results par **No branches found** aur clear/search again; city ya branch ka fake pin nahi. API failure par same query retry, aur offline par available cached results ke saath offline label. Map provider ya marker request fail ho to map card mein retry dein aur list usable rakhein. Agar legacy location invalid ho, card rakhein lekin pin na banayein; sirf us branch par location unavailable state dein.

## 4. API aur mobile implementation

[Explore](../../../servoryx-mobile/src/features/discovery/SearchScreens.tsx) now uses the directory below instead of the old two-highlight request. The legacy [public branch endpoint](../../implementation/15-public-discovery.md) and its filters remain available to existing API callers.

| Request | Contract |
| --- | --- |
| `GET /api/v1/public/branch-directory?mode=feed&seed=…` | Cards for all eligible PK branches; cursor-paged shuffled order. Seed fixed for this feed session. Optional `businessType` for the retained Explore controls. |
| `GET /api/v1/public/branch-directory?mode=search&q=Karachi` | Same public cards and cursor page. Return the resolved match scope (`city` plus saved display name, or `text`) so subsequent card and marker pages use the same filter. |
| `GET /api/v1/public/branch-directory?mode=markers&q=Karachi&match=city` | Same filter, cursor-paged lightweight projection of branches with valid saved coordinates: branch ID/name, company ID/name, city, category and coordinates. `match` comes from the first card page; it does not bypass validation. |

1. **Visibility aur matching.** Server `countryCode: 'PK'` enforce kare, dono types include kare, aur existing [discovery pipeline](../../../servoryx-api/src/modules/discovery/pipelines.ts) ke parent/tenant, verification, activation, enabled offering aur effective pricing checks reuse kare. Query normalize kare (trim, collapse whitespace, case-insensitive; exact city ke liye saved `cityKey`). Exact eligible city pehle resolve ho, warna literal partial match sirf city, company aur branch names par ho. Koi network geocoder ya service/address search nahi. Raw regex/options allow na karein. Search filter poore eligible dataset par pagination se pehle apply ho.
2. **Stable paging.** Feed mein per-seed deterministic rank, phir branch ID tie-breaker; page-by-page `$sample` nahi. Initial approach: [MongoDB hash expression](https://www.mongodb.com/docs/manual/reference/operator/aggregation/toHashedIndexKey/) on seed + branch ID with cursor bound to mode/seed/rank/ID. Preserve full rank precision in the cursor. Measure the active-PK query plan on representative data because the computed sort is not index-backed. Search and marker pages use deterministic keyset ordering and bind cursors to their normalized query and resolved match mode. Keep default 20/max 100, compute ratings only for returned cards, and apply the same publication rules to each page/retry. Changes in availability between requests may remove rows; deduplicate by branch ID, and recheck on profile open.
3. **Map loading.** Reuse existing [MapLibre/OpenFreeMap setup](../../implementation/16-customer-discovery-mobile.md#company-profile--branches--map) from Company Profile for Android/iOS; no extra map key or GPS permission for this flow. Reuse map attribution, theme and recovery, and use clustered GeoJSON layers for directory-scale marker sets. Start marker requests once the search resolves, fetch bounded pages automatically and sequentially until exhausted, independently of card scroll. Don't silently cap the map to one page or label a partial set complete. If the marker stream fails, keep loaded pins as partial and offer retry; API and tile errors don't block existing result cards.
4. **Mobile integration.** Route **Search branches** to the new typed search screen instead of the current filter/list toggle. Reuse the [discovery API client](../../../servoryx-mobile/src/features/discovery/discoveryApi.ts), [query hooks](../../../servoryx-mobile/src/features/discovery/queries.ts) and virtualized [PublicList](../../../servoryx-mobile/src/features/discovery/parts.tsx). Keep server data in TanStack Query, and field/selection/camera state local. Preserve existing public profiles and Owner branch picker. No new dependency or native configuration is expected; verify the already installed map version on both platforms.
5. **Documentation.** Update OpenAPI, Postman, discovery setup and progress with the shipped route, exact search rules, cursor examples, map fallback and verification results. No booking/payment, location tracking, City administration, or Owner/Manager changes are part of this update.

## 5. Implementation aur acceptance

1. **Pen.dev first:** review Explore, empty search, city results with several companies, selected/clustered pins, no matches, and map unavailable. Check light/dark, 360/384/414 dp, larger text and keyboard.
2. **Isolated API:** create overlapping city/company/branch names, both business types, multiple pages, a non-PK branch and unavailable records. Verify feed pages together include every eligible branch once, fixed seed survives retries, two known seeds change order, and cursors can't be reused across modes/queries/seeds. Verify `Karachi`, a company name and a branch name return the expected sets; inactive/unverified/unavailable or foreign records never appear on cards or pins. Check query plans, API build, test types and OpenAPI validation.
3. **Mobile:** test Search branches → map above list, incomplete card pagination with the full matching marker set, cluster/marker selection, fast query changes, clearing, offline/tile failure and Back from profile. Verify list pagination and shuffle refresh. Run mobile typecheck, lint and Discovery tests. On Android and iOS separately check live tiles, saved pins, gestures, screen-reader labels and safe areas. iOS native verification needs macOS/Xcode; record it as unrun if unavailable.

**Implementation prompt:** `Explore Pakistan search plan implement karo — pehle Pen.dev frames, phir API, mobile aur verification.` Existing numbered phase P22 unchanged hai.
