# Customer Explore — city-first discovery aur service feed

**Status: Implemented in API and Customer app.** Explore selected Pakistani city ke liye **Available branches** ka horizontal slider aur real branch services ki photo-led feed dikhata hai. Nationwide **Search branches** alag hai. Native iOS verification open hai; editable Pen.dev ko user ki instruction ke mutabiq touch nahi kiya.

## Visual review

- [Karachi Explore](01-karachi-explore.png): selected city, category filters, local branch slider aur pehla service post with exact branch price.
- [City aur area picker](02-city-and-area-picker.png): searchable manual city selection, optional service coverage area aur ek clear Apply action.
- [Service detail se inquiry](03-service-to-inquiry.png): service, branch aur displayed price dono screens par same; inquiry ka action booking se alag.

Built-in ImageGen se banaye gaye design mockups hain, native screenshots ya
editable Pen.dev frames nahi. Photos, ratings, logos aur prices illustrative
hain. [Generation prompts](image-prompts.md).

## 1. Kya badlega, kya rahega

[Existing Pakistan Explore plan](../explore-pakistan-search/plan.md) aur [current Explore screen](../../../servoryx-mobile/src/features/discovery/SearchScreens.tsx) mein Pakistan pill search kholti hai aur home branches poore mulk se shuffle hoti hain. [Existing map search](../../../servoryx-mobile/src/features/discovery/BranchSearchScreen.tsx) city, company aur branch names dhoondhta hai. Naya home shuffle ko **selected city** ke saath replace karega; nationwide directory aur company/profile flows backward compatible rahenge. Search karna city preference change nahi karega.

| Hissa | Faisla |
| --- | --- |
| Location | Customer khud city select kare; area optional. GPS, exact address aur location permission zaroori nahi. |
| Branch slider | Usi city aur current category/area ki eligible branches ka short preview; **See all** se poori filtered list. |
| Service feed | Har listing ek real company ki exact **branch-service** offer hai. Card post jaisa browse hota hai, magar comparison aur inquiry ke liye hai. |
| Company posts | V1 mein catalogue offers automatically feed cards banti hain. Actual published project posts existing Portfolio mein rahengi; city feed mein optional follow-up alag explain kiya hai. |
| Boundaries | Sirf Plumbing aur Electrical, real public data, existing Customer → service → inquiry flow. Likes, follows, comments, ads, bookings, payments aur tracking nahi. |

## 2. City aur area selection

1. **First visit:** Explore header mein `Choose city`; keyboard-friendly picker mein `Search city`, existing preference ho to current city selected. Picker dismiss karne par neutral Explore aur `Search branches` available rahe, lekin koi city guess ya nationwide feed na dikhe.
2. **City lookup:** Server-owned supported Pakistan city list use karein, branch inventory se alag. Display name, province/territory aur stable city key rakhein. Selected key se exact match ho; typing mein case, spacing aur confirmed aliases handle hon. `Islamabad` aur `Rawalpindi` alag hain; same-name cities ko province ya district se distinguish karein. Legacy saved `cityKey` values ko audit karein: confidently matched aliases resolve hon, ambiguous branch records city-specific results mein guess na hon aur legacy directory se na hatayein. Unsupported search aur supported city jahan inventory zero hai, dono alag states hain.
3. **Manual preference:** Tap karke city confirm karein, phir same signed-in Customer ke liye device par yaad rakhein. `Karachi, PK` ya `Karachi · Clifton` header mein visibly changeable ho. Preference account ke andar scoped ho; exact device position, home address ya cross-device sync store na karein. City badalne par purana area clear ho, category choice retain ho, dono sections nayi city par reset hon aur purane results naye header ke neeche flash na hon. Cancel par purani selection unchanged rahe.
4. **Area optional:** Default `All areas`. Supported coverage labels branch ke saved service areas se aayen; `Clifton` select karne ka matlab branch **Clifton serve karti hai**, zaroori nahi ke branch address Clifton mein ho. City matching phir bhi strict hai. Zero result par `Clear area` ya `View all categories`; doosri city ka data tabhi jab Customer explicitly `Change city` kare.

**Example:** Karachi select karne par Lahore ya Islamabad offers nahi aayengi, chahe company nationwide ho. Karachi + Plumbing par Karachi ki saari eligible Plumbing companies compare ho sakti hain. Clifton choose karne par sirf woh Karachi branches aur services rahengi jinki saved coverage mein Clifton hai. Yeh distance-based sorting nahi hai; labels `In Karachi` ya `Serves Clifton`, `2 km away` ya `Nearest` nahi.

## 3. Explore ka screen order

| Order | UI | Expected interaction |
| --- | --- | --- |
| Top | `Explore` + location pill | Pill city/area picker khole, map nahi. Header 1.5× text par wrap ho sake. |
| Search | Compact `Search branches` control | Existing Pakistan-wide city/company/branch search aur map khole. V1 mein is field ko service search label na dein. |
| Category | `All` · `Plumbing` · `Electrical` | Dono sections par apply; `All` default. Chips selected state text/icon aur accessibility semantics se show karein. |
| Branches | `Available branches` + `See all` | Swipeable branch cards. **See all** selected city, category aur area preserve karke full list khole. V1 mein is scoped list ka separate map nahi; existing nationwide search map aur Company Profile map unchanged. |
| Feed | `Services in Karachi` | Single-column scroll; first post ki start typical phone par early nazar aaye. `View service` se exact offer detail khule. |
| Bottom | `Explore` · `Inquiries` · `Account` | Existing Customer tabs aur native back gestures preserve. |

### Branch slider

- Shuru mein **8 cards tak**, poore data ka carousel nahi. 1–2 cards hon to unhein duplicate ya loop na karein. Agle card ka chhota visible edge swipe ka hint de; auto-play, decorative dots aur fake totals nahi. `See all` horizontal gesture ke baghair poora data accessible banata hai.
- Card mein company logo/monogram, branch name, company name, area/address ka short real label, category, aur valid branch rating with count ya `No reviews yet`. Company verified badge company ke naam ke saath. Service price yahaan repeat na karein; prices feed mein dikhengi.
- Pehle cards mein imkon ke mutabiq alag companies; company ki multiple branches hide nahi karni. Card tap → existing **Company Profile** usi branch ke saath selected; Back par rail position aur vertical feed scroll restore.

### Service feed card

1. Context row: logo/monogram, company name + verification indicator, branch aur city/area. Company identity tap karne par usi branch ke saath Company Profile.
2. Real public service photo, roughly **16:10**. No photo reference → compact text-first card. Photo load fail ho → reserved slot mein semantic fallback, taake scroll jump na ho. Kisi aur company ka portfolio photo ya generic stock image ko real completed work bana kar na dikhayein.
3. Service title, short real description aur exact branch price/currency, misal `PKR 2,000.00`. Override present ho to wahi effective price hai; absent ho to compatible base price. Invalid/incompatible effective price wali offer public nahi; `0.00` valid value hai. `From`, discount, urgency ya service star rating tab tak nahi jab tak source us meaning ko support na kare. V1 mein rating branch slider/profile par kaafi hai.
4. Ek clear action: **View service** → existing detail → **Start inquiry**. Composer ko exact `branchId`, `serviceId` aur `branchServiceId` context mile. Chat estimate ko listing price ya confirmed booking na banayein.

**Illustrative card:** `Harbor Plumbing · Clifton branch` → `Tap leak repair` → `PKR 2,000.00` → `View service`. Yeh example design fixture hai, real advertised price nahi. Ek underlying catalogue service do branches mein different price par available ho sakti hai; dono valid offers hain, magar ek hi `branchServiceId` repeat nahi hoga.

## 4. Data rules aur 100–1,000+ companies

### Source of truth

- Dono sections backend par same scope aur [existing eligibility policy](../../../servoryx-api/src/modules/discovery/pipelines.ts) use karein: PK + resolved city + optional saved coverage/category → same company/business/branch relationships → verified active company, active business, branch aur service, enabled `BranchService` aur valid effective price. Branch tabhi available hai jab current filters mein uski kam az kam ek eligible offer ho. No private media, staff details, verification evidence or raw records on feed.
- Feed ka primary ID `branchServiceId` hai, `serviceId` ya company ID nahi. Server company/business IDs relation se derive kare; city is a discovery scope, authorization grant nahi. Detail, media access aur inquiry create par latest eligibility dobara check ho. Disable/unpublish hone par next API read/refetch se listing nikle; stale card tap par unavailable state aaye. Existing inquiry history unchanged.
- [Current public discovery contracts](../../implementation/15-public-discovery.md) aur [showcase rules](../../implementation/23-products-and-portfolio.md) preserve karein. Existing branch-directory search response ko silently repurpose na karein.

### Proposed reads aur pagination

Route names illustrative hain; final OpenAPI implementation ke waqt lock hoga.

| Read | Proposed contract |
| --- | --- |
| City picker | `GET /api/v1/public/explore/cities?q=…` — canonical city key, display name, province/territory where needed. Bounded results, approved aliases, inventory ho ya na ho. |
| Area options | `GET /api/v1/public/explore/areas?cityKey=karachi&q=…` — bounded matching coverage keys/labels from eligible branches in that city; load on picker open, not home first paint. |
| City branches | `GET /api/v1/public/explore/branches?cityKey=karachi&limit=8` — optional `businessType`, `areaKey`, `cursor`. Compact public branch summaries. Same scoped read `See all` mein additional pages ke liye reuse ho. |
| City services | `GET /api/v1/public/explore/services?cityKey=karachi&limit=12` — same filters plus cursor. Explicit offer/company/branch/service IDs, labels, description preview, decimal-string amount + currency, authorized media reference, UTC timestamp, page cursor. Known city with no matching listings returns an empty page, not a cross-city fallback. |

- **Scale implementation:** Active branch index se city/coverage narrow hoti hai. Feed ek snapshot mein 201 tak candidate IDs check karta hai: small sets existing ordered branch-service index use karte hain, dense sets additive ordered offer index se pehli eligible page nikaalte hain. Har returned offer ka branch scope, parents, service aur price dobara validate hote hain; candidate threshold results ki limit nahi. Rails/feed parallel aur independently retryable hain. Rail 8, feed default 12, scoped full list default 20; maximum 30 per page.
- **Stable order:** Server pehle canonical stream `(createdAt DESC, _id DESC)` se eligible branches/offers keyset-page kare. Feed session ka server `asOf` anchor new rows ko scroll ke darmiyan upar insert nahi hone deta. Cursor normalized city, area, category, stream aur anchor se bind ho; old scope cursor reject ho. Pull-to-refresh nayi session se start; Back aur retry same fetched pages rakhein. Visibility har page par current rehti hai, isliye deactivation order stability se zyada important hai. Client ID se defensive dedup kare.
- **Company diversity:** Canonical eligible page ko server response mein company-wise interleave karein jab page mein doosri companies available hon; cursor **canonical page boundary** se bane, displayed last card se nahi. Koi row drop na ho, kisi company ki hard quota na ho; agar sparse page mein ek company hai to uski real inventory hi dikhayein. Rail ke liye isi tarah bounded preview; first viewport ki diversity guarantee nahi ki jayegi jab data support nahi karta. Rating ya paid placement se ranking V1 mein nahi.
- **Performance:** Isolated 1,000-company fixture mein 24,004 offers aur 2,147 Karachi branches ke saath warm HTTP p95 branch rail **201 ms**, services **338 ms**, 20 concurrent reads per wave. Yeh local fixture result hai, mobile network ya production capacity measurement nahi. No new search provider, cache service, native permission, or RN dependency.
- **Media/cache:** Existing public-media ticket flow reuse karein. Feed list virtualized, thumbnails visible/adjacent cards tak lazy load, fixed aspect ratio to avoid scroll jump. Public API DTO aur image traffic alag measure karein. TanStack Query keys mein city/category/area/stream; location preference non-sensitive AsyncStorage mein current Customer identity ke saath. City switch par obsolete requests cancel/ignore, logout par old scope screen/query state clear; cached public results tabhi show hon jab selected scope match kare.

## 5. States aur design treatment

| State | Customer ko kya dikhe |
| --- | --- |
| Loading / switching city | City label change; scoped rail/feed skeletons. Purani city ka content naye header ke neeche nahi. |
| City has no eligible inventory | `No services available in this city yet` + `Change city`. Nationwide directory alag action ke taur par available, feed mein silently mix nahi. |
| Area/category has no matches | Short reason aur relevant `Clear area` / `View all categories`; city unchanged. |
| Same-scope offline / API error | Cache ho to `Offline — showing last loaded results`; na ho to meaningful retry. One section fail ho to doosra usable. Pagination error footer retry, loaded cards remain. |
| Image missing / expired | Compact fallback, text/price/action usable; no blank giant image or whole-card failure. |
| Offer removed/disabled since loading | `This service is no longer available` + Back to results; invalid inquiry submit na ho. |
| Zero, one, many branches | Zero → no ghost slider; one → a usable single card; many → swipe preview + `See all`. |

[Shared mobile design](../../implementation/03-mobile-design.md) ka warm off-white, navy text, teal action aur restrained Plumbing blue/Electrical amber use karein. 20dp gutters aur shared card radius se shuru karein; hero ko compact rakhein taake asli company/service content above the fold aaye. No forced first-paint animation, autoplay video, stacked badges, heart icons ya noisy gradients. Info aur price readable solid surface par rakhein, photo par nahi. Screen reader order, full company/branch names, dynamic text wrapping, 48dp Android/44pt iOS targets, reduced motion, dark mode, safe areas aur accessible `See all` check karein. English UI copy existing app ke saath consistent rahe; future Urdu/RTL ke liye layout rigid na ho.

## 6. Useful follow-up ideas (V1 mein required nahi)

1. **Recent work** sab se useful add-on: few real, published **branch-scoped** Portfolio posts from selected city, labelled `Recent work`. Start with a short separate section to keep price/inquiry cards distinct. Existing `POST_MANAGE`, moderation, media and report rules reuse karein. Company-wide/business-wide posts ko city-specific kaam assume na karein; qualified local post detail se `View branch services`, direct inquiry sirf explicitly selected eligible service par.
2. **Service search** tab add karein jab server selected city ke poore eligible offering dataset par searchable title aur useful synonyms support kare. UI mein `Search services in Karachi` aur nationwide `Search branches` ko clearly distinguish karein; loaded cards ko sirf client-side filter karke full search na kahein.
3. **Coverage clarity:** list/detail par `Serves Clifton` aur actual branch address alag dikhana customer ko GPS permission se zyada direct benefit deta hai. Optional location assist baad mein auto-detect ko sirf city suggestion banaye, saved preference ko prompt ke baghair overwrite na kare.

## 7. Verification gates aur next deliverable

- **Design order:** React Native implementation ne upar ke teen approved mockups reference ke taur par use kiye. User ne is turn mein editable [Pen.dev canvas](../servoryx-mobile-ui.pen) postpone kiya hai. Loading, empty, offline/error, photo fallback aur responsive controls app mein implemented hain; future editable frames separate task hain.
- **Isolated API acceptance:** Same company Karachi aur Lahore mein; two categories; Clifton coverage vs address; empty supported city; duplicate city display names; hidden/unverified/wrong-parent/disabled records; base vs override incl. zero; same `serviceId` at two branches. Scope mismatch cursor reject; multi-page IDs unique; no offering omitted by company interleave; visibility changes before next page/detail/inquiry respected.
- **Scale acceptance:** Isolated replica-backed fixture with 100 and 1,000+ companies (e.g. 1,000 × 3 branches × 8 branch offers = 24,000 offers), plus a dense-city skew case. Measure warm/cold separately, p95, payload bytes and query-plan examined rows; initial targets **API p95 ≤ 500 ms per read** at 20 concurrent reads on recorded staging hardware and **first usable results ≤ 2.5 s** on a documented mid-range Android / throttled mobile network, excluding customer typing and waiting for optional images. Targets hain, measured results nahi. Inspect feed scroll and media requests on Android/iOS separately.
- **Mobile acceptance:** First launch city picker → Karachi → Plumbing → Clifton → exact service → inquiry; rapid Karachi/Lahore switching shows no wrong-city flash; Back restores feed/rail; relaunch restores same Customer preference; logout/account switch shows no previous Customer state; retry works separately. Nationwide search/map still works and does not change home city. Verify reduced motion, large text, TalkBack/VoiceOver, safe areas and native Back. Native iOS needs macOS/Xcode; no native checks were run for this plan.
- **Implementation handoff:** See [progress](../../implementation/PROGRESS.md) for current API, mobile, scale and native evidence, and the [public discovery contract](../../implementation/15-public-discovery.md#city-first-explore) for final endpoint behavior.

**Agla focused step:** Native iOS verification on macOS/Xcode; editable Pen.dev work remains separate and deferred.
