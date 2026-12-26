# Servoryx Admin · Accounts and listings

26 December 2026 · [4 safhon ki PDF](admin-designs.pdf) · [More tab](09-more.png)

Yeh design proposal hai. Naam, contacts, audit notes, prices aur locations misaali hain. Maujooda lists, search aur totals apni jagah rahenge. Kisi row par tap karne se us record ki details khulengi. Back par pichli list ka filter, search aur scroll position barqarar rahega.

## Company se business tak

![Company ke Branches aur About tabs aur Business details](boards/companies.png)

- [01 · Branches](01-company-branches.png) mein Customer ki [company profile](../company-profile-tabs/branches-inline-map.png) ka logo, verification line, tabs, map, trade filters aur selected branch card reuse karein. **Active** operational status hai, **Verified** verification ka result hai. Dono alag dikhayen. Pin ya row select karne par card update ho. **View branch** se Admin ki branch details khulen. Disabled branches bhi list aur totals mein rahen.
- [02 · About](02-company-about.png) mein company ka taaruf, Electrical aur Plumbing ki business rows, Owner account, contact aur creation date rakhein. Sirf maujood businesses dikhayen. Verification documents ka access alag verification flow mein rahe.
- [03 · Business](03-business.png) mein Customer ke business cover aur trade label ke neeche parent company rakhein. Services aur Products ki rows sirf isi business ki lists kholen. Branch ka status har row par ho.

## Branch, service aur product

![Branch, Service aur Product ki detail screens](boards/listings.png)

- [04 · Branch](04-branch.png) mein company aur business links ke baad saved location, address, timezone, weekly hours, coverage aur contact hon. Sirf ek jaisay schedules ko group karein. Overnight intervals aur multiple shifts poori dikhayen. Pin na ho to address rakhein. Map fail ho to coordinates aur retry bhi milen.
- [05 · Service](05-service.png) mein **Base price** shared catalogue ki qeemat hai. Branch ka override yahan apply nahi hota. Category ho to us ki detail tak link dein.
- [06 · Product](06-product.png) mein **Listed price** sirf available honay par dikhayen. Company ki publication setting aur Admin ka moderation status alag rahen. Customer ki tarah photo aur description ko ahmiyat dein. Admin ko inquiry, purchase ya public reporting controls ki zaroorat nahi.

## Account, category aur More

![Owner account, Lighting category aur Admin More tab](boards/accounts-more.png)

- [07 · Account](07-account.png) mein initials, naam, email, role, join date aur recent decision dikhayen. Owner block karne ka asar pehle samjhayen. Admin account par status change ka control na ho.
- [08 · Category](08-category.png) mein trade fixed rahe. Rename ke liye decision note aur delete ke liye alag confirmation ho. Agar services is category ko use kar rahi hain to deletion reject honay par deactivate ka rasta dikhayen.
- [09 · More](09-more.png) signed-in Admin ka apna profile hai. **Edit profile** se existing name editor khule. Notifications, saved theme aur Sign out apni maujooda functionality rakhein. **Platform records** ke dono shortcuts Overview se bhi milenge. Neeche Overview, Verification, Reports aur More hi rahen.

## Status ka faisla aur history

![Block confirmation, account history aur product ke actions](boards/decisions.png)

- **History** recent audit entries khole. **Manage status** sirf allowed actions dikhaye. Pehle tap par koi record change na ho.
- [10 · Owner block](10-block-owner.png) par target, current aur proposed state, asar aur required note ek saath dikhayen. Blocking par sessions khatam aur company deactivate hogi. Account unblock karne ke baad company ko alag reactivate karna hoga.
- [11 · History](11-history.png) mein latest decision pehle ho. Actor, waqt, state change aur note mein se sirf jo fields aayen woh dikhayen. Empty audit par “No decisions yet” likhein. Audit se private messages ya documents na khulen.
- [12 · Product actions](12-product-actions.png) mein Hide aur permanent Remove alag options hain. Dono ke baad note aur confirmation ho. Hidden item restore karne par company ki publication choice barqarar rahe. Removed record read-only ho.

## Implementation ke liye data aur checks

1. [Admin record screen](../../../servoryx-mobile/src/features/admin/RecordScreens.tsx) ke detail renderer ko record type ke mutabiq split karein. [Customer company profile](../../../servoryx-mobile/src/features/discovery/CompanyProfileScreen.tsx), [About](../../../servoryx-mobile/src/features/discovery/CompanyProfileTabs.tsx) aur [business profile](../../../servoryx-mobile/src/features/discovery/BusinessProfileScreen.tsx) ke visual components share karein. Admin data aur actions apne authorized routes se aayen. Public discovery disabled records chhupa deti hai.
2. [Admin contract](../../../servoryx-mobile/src/features/admin/api.ts) mein logo, cover aur listing photos ke references abhi nahi hain. Tasveeron wala layout lagane ke liye scoped Admin media fields, OpenAPI aur mobile consumer ki update chahiye. Tab tak company initials aur trade/product icons rakhein. Photos fail hon to baqi detail readable rahe. Koi private attachment public URL se load na ho.
3. Parent names ko record IDs se authorized Admin detail ke zariye resolve karein. Company ke liye business list aur phir har business ki scoped branches lein. Summary ke liye server totals use karein. Partial page ko poori list na samjhein. Map sirf loaded coordinates dikhaye. Data unavailable ho to scoped list link aur retry dein. Zero aur unknown count ka farq rakhein.
4. Loading mein skeleton, offline mein clear notice aur disabled writes, error par retry, permission change par private data clear ho. Save ke dauran duplicate tap rokein. Conflict par note mehfooz rahe aur reload ke baad state dobara confirm ho. Success par detail, lists, counts aur audit refresh hon.
5. Safe areas aur keyboard ke saath content scroll kare. Long names, prices aur large text wrap hon. Chhoti width par actions stack hon. Har interactive control ka target kam az kam 48 dp ho. Android Back, iOS swipe, screen reader, reduced motion aur dark theme ke checks implementation ke waqt hon.

## Design assets aur verification

12 PNGs 768 × 1688 px par export kiye. Chrome mein 360, 384 aur 414 CSS px widths par misaali content ke bounds check kiye. PDF ke chaaron safhay render karke dekhe. Yeh static light-theme previews hain. Native builds aur interaction tests is design review mein nahi huay.

Company logo aur overview map [Customer reference](../company-profile-tabs/branches-inline-map.png) se hain. Branch ka naqsha illustrative hai. App mein actual saved points, map tiles aur attribution rakhein. Business aur service ki photos local [demo artwork](../../../servoryx-api/demo-media/marketplace/artwork-v2/) se aur [downlight](../../../servoryx-api/demo-media/meridian-products/downlight.webp) product demo se hai. [Lucide licence](lucide-license.txt).

More ke banner ka shield built-in ImageGen se bana. Final prompt yeh tha.

```text
Use case: stylized-concept
Asset type: a single premium tiny 3D icon illustration, transparent background, for the right end of a dark navy to teal administrator profile banner in the Servoryx mobile app.
Primary request: a gorgeous tactile isometric shield emblem, a thick sculpted softly rounded shield in saturated deep teal enamel, with a very clear raised white checkmark, fine beveled mint and white layered edges, a tiny golden four-point sparkle floating near the top right and one smaller mint glint on the left. A subtle golden yellow edge accent. No other objects. Tilted in a subtle three-quarter view, front face very legible.
Style: precision art-directed high-end friendly 3D product rendering, soft studio light, clean reflections, substantial dimensionality, sophisticated and extremely simple. Make it work at 80px.
Framing: square, centered, full silhouette with a little padding, no cropping. Real transparent background. No base or floor, no colored background, no background shadow, no words, no letters, no watermark, no person.
```
