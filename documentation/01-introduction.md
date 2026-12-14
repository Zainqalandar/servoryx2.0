# Chapter 1 — Introduction

## 1. Introduction

Yeh chapter Servoryx ka problem, proposed solution, objectives aur project scope define karta hai. Servoryx customers ko verified Plumbing aur Electrical companies ki relevant branches aur available services discover karne mein madad dega. Companies ko apni profiles, businesses, branches aur manager permissions aik central account se manage karne ki sahulat milegi. Is chapter ki scope aur objectives [Chapter 2](02-requirements-analysis.md) ki requirements ke liye bunyaad hain.

## 1.1 Problem Statement

Plumbing ya Electrical service ki zaroorat par customers ko aksar pehle yeh maloom karna parta hai ke kaun si company unke area mein kaam karti hai. Personal referrals aur direct calls se kuch options mil sakte hain, magar branch coverage, available services aur indicative prices alag alag sources se check karna par sakta hai. Aik company ki multiple branches hon to customer ke liye relevant branch identify karna bhi mushkil ho sakta hai. Company ka portfolio aur customer feedback milne se service provider select karna asaan hota hai. Reviewed marketplaces local provider discovery, contact aur quotation ya booking ke options offer karte hain [1]–[3]. Servoryx jis gap ko address karta hai woh company, business, branch aur available service ko aik linked profile aur inquiry workflow mein organize karna hai. Company side par Plumbing aur Electrical operations alag catalogues aur branches rakh sakte hain. Har branch par service availability aur price bhi different ho sakte hain. Jab company multiple managers ke darmiyan responsibilities divide karti hai, to har manager ke authorized businesses aur branches clearly define karne ki zaroorat hoti hai. Customer inquiry ko relevant branch aur service se link karne se authorized company user ko response dene ke liye context milta hai. Is liye project ka focus customer discovery aur company-side multi-branch management ko aik marketplace mein support karna hai.

## 1.2 Problem Solution

Servoryx independent companies ko separate central company accounts provide karega. Company Owner registration information aur required documents submit karega. Platform Administrator submitted information review karke verification decision record karega. Verified company apne account mein aik Plumbing profile, aik Electrical profile, ya dono profiles create kar sakegi. Har business ke under multiple branches hongi. Company Owner branches create karega aur managers ko selected business aur branch permissions assign karega. Authorized Manager assigned scope mein sirf granted operations perform karega. Har business ka aik central service catalogue hoga. Har branch apne business catalogue se services enable karegi aur zaroorat par branch-specific price set karegi. Customer business type, country, city aur area ke mutabiq branches search karega. Customer profiles, available services, products, portfolio aur feedback dekh kar apni choice bana sakega. Inquiry start karne ke liye customer relevant branch aur us branch ki enabled service select karega. Customer aur company chat mein text, images, service details aur estimated quotations share kar sakenge. Customer apni inquiry ke context mein rating aur review de sakega. Business aur company ratings underlying reviews se calculate hongi, aur authorized company users apne scope ke mutabiq analytics dekh sakenge.

## 1.3 Objectives of the Proposed System

| Objective | Evaluation criterion |
|---|---|
| **O1 — Company accounts aur verification** | Do test companies ke separate accounts create hon. Admin verification decision record kare aur customer discovery mein sirf verified, active companies show hon. |
| **O2 — Business aur branch management** | Aik company aik Plumbing aur aik Electrical profile create kar sake. Same type ki duplicate profile reject ho. Har business mein multiple branches location aur working hours ke saath manage ho saken. |
| **O3 — Manager access control** | Owner aik manager ko dono businesses ki selected branches assign kar sake. Manager ko assigned operation ki access mile aur unassigned ya revoked access reject ho. |
| **O4 — Service catalogue aur branch pricing** | Aik service business catalogue mein aik martaba create ho. Isi service ko do branches mein enable karke different branch prices show ki ja saken. |
| **O5 — Customer discovery aur profiles** | Customer registration, login aur profile update kar sake. Selected location aur business type ke mutabiq relevant branches milen aur profile, catalogue, portfolio aur ratings accessible hon. |
| **O6 — Inquiry aur communication** | Customer enabled branch service select karke inquiry create kare. Customer aur authorized company user text, images aur estimated quotation share kar saken aur relevant notifications receive karein. |
| **O7 — Reviews aur analytics** | Aik inquiry par aik review save ho. Branch, business aur company ratings review records se accurately calculate hon. Company analytics user ke authorized scope ke mutabiq show hon. |
| **O8 — Mobile administration** | Admin mobile module se verification, account moderation aur reported content ka decision record kar sake. Administrative operations authorized Admin account tak restricted hon. |

O1–O6 aur O8 ke verification aur authorized access workflows pehle implement kiye jayenge. O7, portfolio aur supplementary analytics ko core workflows ke integrate hone ke baad evaluate kiya jayega. Proposed schedule aur milestones §1.11 mein diye gaye hain.

## 1.4 Scope

Servoryx ke stakeholders **Customer, Company Owner, Company Manager aur Platform Administrator** hain. Initial release Android aur iOS ke liye design ki gayi hai aur independent companies ko aik marketplace mein support karegi. Companies apni branches different cities aur countries mein register kar sakengi. Customer discovery selected location aur branch ke defined service area par based hogi.

| Component | Initial release ka scope |
|---|---|
| **Customer Mobile Application** | Registration aur profile management, location-based search, branch list aur map, company profiles, branch service prices, products, portfolio, ratings, inquiries, chat aur notifications. |
| **Company Mobile Application** | Owner ke liye company setup, business profiles, branches, service catalogues, products, posts, employee count, manager access aur analytics. Manager ke liye granted business aur branch operations, inquiries aur scoped analytics. |
| **Admin Mobile Module** | Company verification, account moderation, supported business types aur service categories ki administration, aur submitted complaints, reports, listings aur reviews ka management. |
| **Backend aur integrations** | Authentication, company data isolation, permission checks, catalogue aur branch-service records, inquiry history, media, notifications, review aggregation aur analytics. |

Aik company har supported business type ki maximum aik profile rakh sakegi. Har business multiple branches rakh sakta hai. Products aur materials business-level informational listings honge. Customer branch screen se relevant business catalogue dekh sakega. Portfolio posts company, business ya branch se associate ki ja sakengi. Company profile par total employee count display hoga.

Customer offerings dekh kar options compare kar sakega aur selected branch/service ke liye company se chat mein service arrangements discuss karega. Aik eligible inquiry par aik review submit hoga. Reviews customer ki inquiry aur interaction ko represent karenge.

**Initial release ki boundaries**

- Formal service booking, acceptance/rejection, scheduling, job assignment, completion tracking aur live employee tracking future scope mein hain.
- Employee accounts aur internal employee management company ke apne process mein rahenge.
- Online payments, product checkout aur independent third-party product marketplace future scope mein hain.
- Additional business types, video calls, AI recommendations aur separate Admin web dashboard initial release ke scope se bahar hain.

## 1.5 System Components

### 1.5.1 Customer Mobile Application

- Customer registration, login aur profile update.
- Company, business aur branch discovery by location, including branch list aur map.
- Available services, branch prices, products/materials, portfolio, employee count aur ratings dekhna.
- Selected branch aur enabled service par inquiry, chat, image sharing, quotations, notifications aur feedback.

### 1.5.2 Company Mobile Application

- **Company Owner** company register karega, verification documents submit karega aur company profile, business profiles, branches, catalogues, posts aur company analytics manage karega.
- **Company Owner** managers invite karega aur unki business aur branch permissions assign, update aur revoke karega.
- **Company Manager** assigned branches update karega aur granted permissions ke mutabiq branch availability, prices, listings, inquiries aur analytics access karega. Shared business catalogue ko edit karne ke liye explicit business-level permission required hogi.
- Company-side analytics mein profile, branch, service aur product views, portfolio views aur engagement, inquiries, enabled services aur ratings ka summary shamil hoga.

### 1.5.3 Admin Mobile Module

- Company documents review karna aur verification decision record karna.
- Customer aur company accounts, listings, supported business types aur service categories administer karna.
- Reported reviews, posts, messages aur complaints review karna. Zaroorat par content moderate ya account block karna.
- Company profiles, branches, Company Owners, Company Managers aur overall platform activity monitor karna.

### 1.5.4 Authentication and User Management

- Customer aur Owner self-registration, Manager invitation acceptance aur authorized Admin login.
- Account, tenant, business aur branch permissions ka backend validation.
- Manager permission updates aur revocation, aur company private data isolation.

### 1.5.5 Profile, Branch and Catalogue Management

- Company logo, cover image, description, contact details aur employee count maintain karna.
- Plumbing aur Electrical business profiles, branch details aur business service catalogues maintain karna.
- Branch par relevant service enable karna. Branch price set ho to woh display hoga. Warna catalogue ka base price applicable hoga.
- Business-level products/materials aur scoped portfolio posts maintain karna.

### 1.5.6 Location Management

- Branch country, city, address, map location, working hours aur service areas record karna.
- Business type aur selected geographic area ke mutabiq relevant branch search karna.
- Registered branch locations map par display karna.

### 1.5.7 Inquiry and Communication Management

- Inquiry ko customer, company, business, branch aur enabled service se link karna.
- Authorized users ko messages, images, estimated quotations aur conversation history access karne dena.
- Relevant company users ko inquiry route karna aur conversation mein service arrangements discuss karne dena.

### 1.5.8 Notifications

- New inquiries, messages, replies, manager invitations aur permission changes ke relevant alerts.
- Authorized users ke liye notification history aur related screen access.

### 1.5.9 Ratings and Reviews

- Customer ki eligible inquiry par 1–5 stars aur written review record karna.
- Branch, business aur company ratings underlying eligible reviews se calculate karna.
- Authorized company users ko feedback dekhne aur users ko inappropriate reviews report karne ki sahulat dena.

### 1.5.10 Backend and Database

- Mobile clients ke liye APIs, real-time messaging aur integration services.
- Company, business, branch aur service relationships, invitations, inquiries, media references, reviews aur analytics events maintain karna.
- Protected requests aur private records par role aur scope verify karna.

### 1.5.11 Testing and Validation

- Android/iOS workflows, REST contracts, real-time chat, media sharing aur notifications verify karna.
- Company isolation, manager permissions, retry behavior aur review aggregation verify karna.
- Defined usability aur performance criteria ke mutabiq demo testing karna.

## 1.6 Related System Analysis / Literature Review

**Table 1-1 — Related systems and proposed project solution**

| Application name | Reviewed approach and limitation for this project | Proposed project solution |
|---|---|---|
| **HanifBaba** | Public website category aur location ke mutabiq professionals discover aur contact karne ka flow show karti hai. Is review ke liye company ke andar branch-wise manager permissions ki public detail limited thi [1]. | Servoryx company, business aur branch profiles ko link karega aur Owner ko branch-scoped manager permissions dega. |
| **PAKELP** | Platform provider profiles, direct contact aur posted jobs par quotations support karta hai. Reviewed business-listing guidance profile, services aur covered areas explain karti hai. Central business catalogue se per-branch availability aur price configuration ki public detail limited thi [2]. | Servoryx business catalogue ki services ko branches par enable karne aur branch-specific prices manage karne ka workflow define karega. |
| **MadadPro** | Public app listing professionals ki discovery, booking, chat aur booking tracking par focus karti hai. Linked company, business aur branch profiles ki administration is public description mein detail se cover nahi ki gayi [3]. | Servoryx company ki selected branch aur service ke context mein inquiry, quotation discussion aur related feedback support karega. |

[References used in Chapter 1](references.md#chapter-1--related-systems)

## 1.7 Vision Statement

Servoryx ka vision customers ko reliable company aur relevant branch ki information aik jagah par provide karna hai, taake woh apni location ke mutabiq service samajh kar company se direct baat kar saken. Plumbing aur Electrical companies ke liye Servoryx aik central account mein business profiles, branches, catalogues aur customer inquiries organize karega. Company Owners manager access ko business aur branch ke mutabiq divide karke multiple locations ke operations manage kar sakenge.

## 1.8 System Limitations and Constraints

**Limitations**

- Discovery, chat aur administrative operations internet availability par depend karte hain. Map, media aur push notification features apni integrations ki availability par bhi depend karte hain.
- Branch location, service areas, prices, working hours aur employee count ki accuracy company ki provided information par depend karegi.
- Service staff ki actual availability company ke operational process par depend karegi. Review ki eligibility platform inquiry se verify hogi. Actual service completion platform independently verify nahi karega.

**Constraints**

- Android aur iOS builds Plumbing aur Electrical support karti hain. Android debug check available hai. iOS native build aur store delivery signing aur platform verification par depend karti hai.
- Development available team resources aur proposed 16-week schedule ke andar plan ki gayi hai.
- Company access account ownership aur assigned permissions ke mutabiq enforce hogi. Initial release ki service, payment aur employee boundaries §1.4 mein defined hain.

## 1.9 Tools and Technologies

**Table 1-2 — Tools and technologies used in the implementation**

| Tool or technology | Selected version or configuration | Purpose |
|---|---|---|
| Visual Studio Code | Development setup mein selected version | Code editing aur debugging |
| Android Studio, Android SDK aur emulator | React Native build ke saath compatible versions | Android builds aur device testing |
| Postman aur Swagger/OpenAPI tooling | Selected tool versions aur API specification version | API testing aur documentation |
| Git aur GitHub | Selected Git client version aur GitHub repository | Version control aur team collaboration |
| Pen.dev | VS Code extension | Editable mobile screen prototypes |
| React Native CLI aur TypeScript | React Native 0.89.0, React 19.3.0, TypeScript 6.0.3 | Shared Android and iOS interfaces |
| Node.js aur Express.js | Node 26.15.0, Express 5.3.0, TypeScript 5.9.3 | Backend aur REST APIs |
| MongoDB aur Mongoose | Development replica set 8.2.11, Mongoose 9.13.4, hosted Atlas configuration | Data storage, validation aur transactions |
| Socket.IO | Client aur server 4.8.4 | Real-time messaging |
| Cloudinary | API SDK 2.11.0 | Public images aur scoped private media |
| Firebase Cloud Messaging | RNFirebase 27.2.0, Firebase Admin 13.10.0 | Android push aur Apple APNs integration |
| Map integration | React Native Maps 1.29.11, Google Maps on Android, Apple Maps on iOS | Saved branch locations map par show karna |
| Android device aur Apple toolchain | Android 14 V2409 smoke device, Xcode/CocoaPods on Mac required for iOS verification | Build, testing aur demonstration |

Exact lockfile-resolved versions [dependency inventory](implementation/30-dependency-inventory.md) mein hain. [Handover evidence](implementation/29-acceptance-evidence.md) completed checks aur baqi acceptance record karti hai.

## 1.10 Project Deliverables

- Project planning document aur development schedule.
- Software Requirements Specification.
- System design document, including architecture, database relationships aur permission model.
- Customer, Owner, Manager aur Admin interfaces ke UI/UX prototypes.
- Android/iOS Customer aur Company applications, Company ke andar authorized Admin Module, API aur database integration.
- Testing report with test cases, observed results aur resolved issues.
- User guide aur deployment documentation.
- Final project report aur relevant appendices.

## 1.11 Project Planning

**Table 1-3 — Proposed 16-week Gantt plan**

Filled cells us week range mein planned activity show karti hain.

| Phase | Weeks 1–4 | Weeks 5–8 | Weeks 9–12 | Weeks 13–16 | Resources and milestone |
|---|---|---|---|---|---|
| Requirements analysis | ■ 1–2 | | | | Project team aur supervisor feedback. Scope aur initial SRS agreed. |
| Related systems review | ■ 3–4 | | | | Project team aur public sources. Related systems analysis complete. |
| System design | | ■ 5–6 | | | Design aur backend resources. Data model, permissions aur architecture drafted. |
| UI/UX design | | ■ 7 | | | UI/UX resources aur Pen.dev. Core screen prototypes ready. |
| Backend development | | ■ 8 | ■ 9–10 | | Backend resources, MongoDB Atlas aur API tools. Core APIs ready. |
| Mobile development | | | ■ 11–12 | ■ 13 | Mobile resources, React Native aur Android SDK. Customer aur Company workflows ready. |
| Admin module | | | | ■ 14 | Mobile aur backend resources. Verification aur moderation workflows ready. |
| System integration | | | | ■ 15 | Project team, device aur integration services. End-to-end build ready. |
| Testing and documentation | | | | ■ 16 | Project team, test users aur Android devices. Demo, test results aur report prepared. |

## 1.12 Summary

Chapter 1 ne Servoryx ka problem, proposed solution, objectives aur scope define kiya. Project ka focus location-based discovery, company aur branch management, controlled manager access aur branch/service inquiries hai. Proposed planning aur deliverables [Chapter 2](02-requirements-analysis.md) ki requirements aur baad ke design, implementation aur testing ka reference hain.
