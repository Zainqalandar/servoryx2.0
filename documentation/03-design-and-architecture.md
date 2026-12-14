# Chapter 3 — Design and Architecture

## 3. System Design

Servoryx aik Android aur iOS marketplace hai jismein Customer App, Company App aur role-restricted Admin Mobile Module aik central backend ke saath operate karenge. Customer location ke mutabiq company ki branch aur available service select karke inquiry start karega. Company Owner businesses, branches aur managers manage karega. Manager sirf granted business ya branch operations perform karega. Administrator company verification aur platform moderation handle karega.

Mobile interfaces TypeScript aur React Native CLI mein hain. TypeScript Express API protected operations handle karti hai. Socket.IO gateway committed messages ki updates provide karta hai. MongoDB replica set data store karta hai. Deployment configuration Atlas, HTTPS/WSS ingress aur separate notification worker support karti hai. Cloudinary media access, Firebase Cloud Messaging Android/APNs push aur native map providers saved branch locations support karte hain.

[Chapter 2](02-requirements-analysis.md) ke performance aur reliability criteria design par asar dalte hain. PER-01 ke liye branch search indexed aur paginated hogi. PER-02 aur REL-01 ke liye inquiry aur message acceptance database commit se confirm hogi aur retries same logical submission ko duplicate nahi karengi. SEC-03 aur SEC-08 ke mutabiq backend aur real-time gateway current record scope verify karenge. In design choices ko agreed demo environment mein test kiya jayega.

## 3.1 Design Considerations

### Assumptions and Dependencies

- Users ke paas supported Android ya iOS device aur active internet connection available hoga. App notifications ke liye device support aur applicable permission required hogi.
- Company apne branches, working hours, service areas aur catalogue ki accurate information provide karegi. Verification decision authorized Administrator record karega.
- Company ko Plumbing aur Electrical mein se har type ki maximum aik profile milegi. Har branch aik business se linked hogi aur apne parent business ki services enable karegi.
- Media, push alerts aur map display external integrations par depend karenge. Search list saved branch aur service-area records se generate hogi.
- Shared React Native CLI packaging mein Admin Module Company App ke andar authorized Admin sign-in se accessible hoga. Customer App separate customer-facing interface hogi.

### Limitations

- Release Plumbing aur Electrical types tak limited hai. Android Google Maps aur iOS Apple Maps use karta hai. Native iOS, live providers aur signed artifacts ka status [acceptance matrix](implementation/29-acceptance-evidence.md) mein hai.
- Actual staff availability aur service completion company ke operational process par depend karte hain. Inquiry, quotation discussion aur inquiry-based feedback platform ke workflows hain.
- Booking, scheduling, employee assignment, payments aur checkout Chapter 1 ki release boundaries ke mutabiq future scope mein hain.
- Push delivery device aur external service ki availability par depend karti hai. User app reopen karke saved inquiries aur messages dekh sakta hai.

### Risks and Design Responses

| Risk | Design response |
|---|---|
| Aik company ya Manager ko unrelated data mil jaye | Backend requested record ka company, business aur branch scope resolve karega. Membership aur action grants verify honge. Real-time channels par current authorization bhi check hogi. |
| Unstable network se duplicate inquiry, message ya review ban jaye | Inquiry aur message submissions ke liye retry key enforce hogi. Review ke liye inquiry ID unique hogi. Failure aur retry state user ko show hogi. |
| Branch service ya Manager access submission se pehle change ho jaye | Write action ke waqt current service availability aur access revalidate honge. Revocation ke baad new protected requests reject hongi aur active subscriptions ka access re-evaluate hoga. |
| Attachment ya notification processing fail ho jaye | Confirmed records database mein rahenge. Pending events retry ho sakenge. Failed media upload par user ko retry aur correction state milegi. |
| Verification documents ya chat images public ho jayein | Documents aur private media restricted delivery use karenge. Backend allowed user ya relevant moderation case verify karne ke baad media access provide karega. |
| Search aur analytics large records par slow ho jayein | Query patterns ke liye compound indexes aur pagination use hongi. Analytics queries authorized scope aur requested period tak filter hongi. Performance demo dataset par measure hogi. |

## 3.2 Design Models

**Domain class model.** Account Company Owner ya Manager ko represent kar sakta hai. Company ka aik Owner hota hai aur uske under zero se do business profiles setup state ke mutabiq exist kar sakti hain. Branch aur Service dono Business se related hain. BranchService in dono ko link karke availability aur optional branch price store karti hai. Manager ka CompanyMembership record usay tenant se link karta hai. AccessGrant scope aur permitted operations define karti hai. Inquiry aik Customer aur aik BranchService se linked hoti hai. Iske under first message aur later messages store hote hain. Aik inquiry ki maximum aik review ho sakti hai.

**Figure 3-1 — Domain UML class diagram**

![Company, business, branch, service, membership, access grant, inquiry, message and review classes with association multiplicities.](assets/3-01-domain-class-diagram.png)

[Open Figure 3-1 in Draw.io](diagrams/3-01-domain-class-diagram.drawio)

**Application class model.** CustomerApp aur CompanyApp boundary objects hain. InquiryController aur CompanyOperationsController mobile requests ko handle karte hain. InquiryService inquiry business rules apply karta hai. AccessService Owner aur delegated scope checks apply karta hai. ManagerService invitation aur proposed grants validate karta hai. DataStore persistence operations expose karta hai aur NotificationService saved event se notification processing start karta hai.

**Figure 3-2 — Application UML class diagram**

![Mobile boundaries, controllers, access and application services, data store and their operations.](assets/3-02-application-class-diagram.png)

[Open Figure 3-2 in Draw.io](diagrams/3-02-application-class-diagram.drawio)

**Interaction models.** Figure 3-7 UC-05 ki inquiry creation aur Figure 3-8 UC-03 ki Manager invitation dikhati hai. In figures mein operation names Figure 3-2 ke model se match karte hain.

**State transition model.** Figure 3-9 UC-02 ke verification states aur allowed transitions show karti hai. Verification state public discovery aur new inquiry eligibility mein use hoti hai.

## 3.3 Architectural Design

Servoryx ka architecture **layered client–server** hai. Mobile interfaces presentation aur user feedback handle karengi. REST controllers aur Socket.IO gateway client requests aur connection events receive karenge. Application services business rules aur authorization decisions execute karengi. Persistence aur integration components database, media aur push services ka interface provide karenge. Figure 3-1 domain class relationships show karti hai aur Figure 3-3 runtime components aur connections show karti hai.

**Figure 3-3 — UML component diagram of the layered client–server architecture**

![Customer App and Company App connect to REST and Socket.IO interfaces, application modules, MongoDB, media, notifications and maps.](assets/3-03-component-diagram.png)

[Open Figure 3-3 in Draw.io](diagrams/3-03-component-diagram.drawio)

| Layer | Modules and components | Responsibility |
|---|---|---|
| **Presentation** | Customer App, Company Owner interface, Company Manager interface, Admin Mobile Module | Screens, input, search filters, selected branch/service context aur response feedback. |
| **Interface** | Express REST controllers, input validation, Socket.IO gateway | Authenticated requests receive karna, application services invoke karna aur authorized real-time updates forward karna. |
| **Application** | Account and Access, Company and Verification, Catalogue and Discovery, Inquiry and Messaging, Review, Analytics, Notification and Moderation services | Company rules, branch availability, authorization, workflow validation, review aggregation aur moderation decisions execute karna. |
| **Persistence** | Mongoose models aur MongoDB replica-set collections | Protected reads aur writes, indexes, unique constraints, paginated queries aur multi-record commits. |
| **External integrations** | Cloudinary, Firebase Cloud Messaging aur selected map integration | Media delivery, optional push alerts aur saved branch coordinates ka map display. |

HTTPS par REST calls account, catalogue aur admin operations handle karengi. Socket.IO gateway authorized inquiries mein new message updates forward karega. Connection restore hone par app conversation ko stored history se sync karegi, kyun ke transient events ke liye default delivery guarantee limited hai [D3]. Notifications saved pending events se process hoti hain. Development mein worker API ke saath run ho sakta hai. Deployment Compose API aur worker ko separate rakhti hai, aur Caddy TLS terminate karta hai. Customer side par branch map external provider use karega aur branch list saved application data se show hogi.

Protected request mein backend authenticated identity use karke target record aur tenant scope resolve karega. Owner checks company ownership par based honge. Manager checks membership, active grant aur requested action par based honge. Customer private inquiry access inquiry ke customerId se validate hogi. Admin moderation related submitted report aur authorized administrative action ki boundary mein operate karegi.

## 3.4 Data Design

MongoDB replica set mein 25 domain collections hain. Local development replica set aur Atlas deployment configuration wahi Mongoose contracts use karte hain. References ObjectId se store honge. Small bounded values, jaise location, working hours, money aur scope options, relevant document mein embed honge. Messages, reviews aur analytics events separate documents honge kyun ke inki number time ke saath grow kar sakti hai. Company-scoped documents par companyId backend set karega aur related business aur branch identifiers server-side validate honge.

**Figure 3-4 — Logical data relationship model for key collections**

![Primary links between account, company, access, offering, inquiry, message and review document families.](assets/3-04-database-structure.png)

[Open Figure 3-4 in Draw.io](diagrams/3-04-database-structure.drawio)

**Availability aur price.** Service business catalogue mein define hogi. BranchService branchId aur serviceId ka unique pair rakhegi. Service customer ko available tab show hogi jab company verified aur active ho, parent business, branch aur service active hon, aur BranchService enabled ho. Valid overridePrice available ho to branch price display hogi. Doosri surat mein basePrice use hogi. Money amount Decimal128 aur currency code se represent hota hai. API decimal strings return karti hai. Branch IANA timezone aur currency rakhti hai. Compatible zero override valid hai.

**Inquiry aur messages.** Inquiry customerId, companyId, businessId, branchId, serviceId aur branchServiceId preserve karegi. First message aur pending notification event inquiry ke saath atomic commit mein save honge [D1]. Valid retry key same request ke liye pehle saved result return karegi. Later messages existing inquiry se link honge. Private media reference ownership aur access validation ke saath store hogi. Related records history mein readable rakhne ke liye inactive branches aur services ka reference preserve kiya jayega.

**Review aur analytics.** Review inquiry ID se unique link rakhti hai. Review access current Customer account aur inquiry ownership se determine hoti hai. Branch rating us branch ke eligible reviews ke stars ka arithmetic mean hogi. Business aur company ratings relevant individual reviews par calculate hongi. Admin ki taraf se hidden ya removed reviews public rating mein count nahi hongi. No-review state mein count zero aur rating unrated hogi. Analytics views, inquiries aur feedback events se derive hongi. Manager ke private analytics queries authorized scopes tak filter hongi.

| Collection or operation | Key constraint or index |
|---|---|
| Accounts | Normalized email unique. |
| Businesses | (companyId, type) unique. Dono supported types individually validate honge. |
| Company memberships and grants | Membership ke liye (companyId, accountId) unique. Grant ke liye (membershipId, scope, targetId) unique. Granted actions same scoped grant mein maintain hongi. |
| Branch services | (branchId, serviceId) unique. Service aur branch same business se belong karengi. |
| Branch discovery | Active records ko country, city aur relevant service area se filter karne ke liye indexed lookup. Matching parent business type aur verified company validate hongi. |
| Inquiry and message writes | Inquiry ke liye (customerId, requestKey) unique. Messages ke liye (inquiryId, senderId, requestKey) unique. Keys ka reuse different payload par reject hoga. |
| Message history | (inquiryId, createdAt, _id) se stable ordering aur pagination. |
| Reviews and analytics | Review inquiryId unique. Rating aur analytics queries ke liye company/business/branch scope aur date indexes. |
| Notification history | (recipientId, eventId) unique. Event processing retry par duplicate in-app alert create nahi hoga. |

Unique constraints database level par enforce hongi [D2]. DataStore cross-record company/business/branch integrity validate karega. Validation failure par write reject hogi.

### 3.4.1 Data Dictionary

Major entities alphabetical order mein di gayi hain. ObjectId linked record ko identify karta hai. Date timestamps UTC mein store hote hain aur API unhein ISO UTC mein return karti hai. Enum allowed values ki defined set ko indicate karta hai. Array bounded values ya object references store kar sakti hai.

| Object or major data | Data types and purpose |
|---|---|
| **AccessGrant** (accessGrants) | membershipId, companyId, targetId ObjectId. scope Enum {BUSINESS, BRANCH}. actions Action[]. active Boolean. Delegated operations ka current grant. |
| **Account** (accounts) | id ObjectId, name aur normalizedEmail String, role Enum {CUSTOMER, OWNER, MANAGER, ADMIN}, status Enum, credentialHash String. Authentication identity aur account status. |
| **ActivityEvent** (activityEvents) | companyId ObjectId, businessId aur branchId optional ObjectId, subjectId ObjectId, type Enum, occurredAt Date. Profile/branch/listing/portfolio views, engagement aur related analytics activity. |
| **AuditLog** (auditLogs) | Actor, action, target, request ID aur allowed state changes ka append-only record. |
| **AuthSession** (authSessions) | Account/audience/installation, hashed refresh token, expiry, rotation aur revocation. |
| **Branch** (branches) | companyId aur businessId ObjectId, name aur address String, countryCode aur city String, location GeoPoint {latitude Number, longitude Number}, serviceAreas String[], workingHours Object[], timezone IANA String, priceCurrencyCode String, active Boolean. Indexed normalized city aur area keys search support karti hain. |
| **BranchService** (branchServices) | companyId, businessId, branchId aur serviceId ObjectId, enabled Boolean, overridePrice optional Money. Branch availability aur optional price override. |
| **Business** (businesses) | companyId ObjectId, type Enum {PLUMBING, ELECTRICAL}, name aur description String, active Boolean. Company ka business profile aur catalogue scope. |
| **Company** (companies) | ownerId ObjectId, name, description aur contact details String, logo aur cover optional MediaRef, employeeCount non-negative Integer, verificationStatus Enum, active Boolean. Tenant aur central company profile. |
| **CompanyMembership** (companyMemberships) | companyId aur accountId ObjectId, status Enum {ACTIVE, REVOKED}, createdAt Date. Manager ka company account ke saath link. |
| **DeviceRegistration** (deviceRegistrations) | Current account/session, audience, platform aur authorized device token binding. |
| **Inquiry** (inquiries) | customerId, companyId, businessId, branchId, serviceId aur branchServiceId ObjectId, requestKey/fingerprint aur createdAt. Offering snapshot selected scope aur price preserve karta hai. |
| **ManagerInvitation** (managerInvitations) | companyId aur invitedBy ObjectId, invitedEmail aur tokenHash String, proposedGrants Object[], expiresAt Date, status Enum {PENDING, ACCEPTED, EXPIRED, REVOKED}. Manager invite aur suggested initial scope. |
| **MediaAsset** (mediaAssets) | Provider ID, purpose, uploader, visibility, scope, MIME, size aur attachment lifecycle. |
| **MediaRef** (embedded value) | assetId aur resourceType String, visibility Enum {PUBLIC, RESTRICTED}. Uploaded asset ka internal reference. Private delivery client ko authorized backend access ke through milegi. |
| **Message** (messages) | inquiryId aur senderId ObjectId, requestKey String, kind Enum {TEXT, IMAGE, QUOTATION}, body optional String, attachments MediaRef[], createdAt Date. Conversation content aur timestamps. |
| **Money** (embedded value) | amount Decimal128, currencyCode String. Base price, branch override ya available product price ko currency ke saath represent karta hai. |
| **Notification** (notifications) | recipientId ObjectId, eventId ObjectId, type Enum, targetId ObjectId, createdAt Date, readAt optional Date. Authorized user ki in-app event history. |
| **PendingEvent** (pendingEvents) | subjectId aur companyId ObjectId, type Enum, status Enum {PENDING, PROCESSING, PROCESSED, FAILED}, lease/retry fields aur attempts. Saved changes se notification processing aur retry coordinate karta hai. |
| **PortfolioPost** (portfolioPosts) | companyId ObjectId, scope Enum {COMPANY, BUSINESS, BRANCH}, targetId ObjectId, caption String, media MediaRef[], status Enum. Work sample ya business update at chosen scope. |
| **ProductListing** (productListings) | companyId aur businessId ObjectId, name aur description String, image MediaRef, price optional Money, status Enum. Business-level product ya material information. |
| **PushDelivery** (pushDeliveries) | Notification aur device pair, delivery state aur attempts. |
| **Report** (reports) | reporterId aur targetId ObjectId, targetType Enum, reason String, status Enum, reviewerId optional ObjectId, decision optional String. Listing, review, post, message ya complaint moderation record. |
| **Review** (reviews) | inquiryId, customerId, companyId, businessId, branchId aur serviceId ObjectId, stars Integer 1–5, text String, moderationStatus Enum, createdAt Date. Inquiry-based feedback aur rating source. |
| **Service** (services) | companyId aur businessId ObjectId, categoryId optional ObjectId, name aur description String, image MediaRef, basePrice Money, active Boolean. Parent business catalogue ka service record. |
| **ServiceCategory** (serviceCategories) | name String, businessType Enum, active Boolean. Administrator-managed service grouping within the supported business types. |
| **VerificationSubmission** (verificationSubmissions) | companyId aur submittedBy ObjectId, documents MediaRef[], status Enum, revision, profile snapshot aur prior submission link. ReviewedBy, note aur review time decision preserve karte hain. Submitted evidence aur decision history. |

**Application objects aur method parameters**

Figure 3-2 aur sequence diagrams logical responsibilities use karti hain. Source mein [inquiry routes/services](../servoryx-api/src/modules/inquiries), [Manager access routes/services](../servoryx-api/src/modules/access), [Mongoose transactions](../servoryx-api/src/shared/persistence/models.ts) aur [leased worker](../servoryx-api/src/modules/notifications) in responsibilities ko implement karte hain.

| Object or method | Purpose and parameter types |
|---|---|
| **CustomerApp** | Boundary object. Selected branch-service ID, composer state aur request key maintain karta hai. |
| **CompanyApp** | Boundary object. Owner invitation form, selected target IDs aur action selections maintain karta hai. |
| **InquiryController.start(customerId, input)** | Authenticated customerId ObjectId, input InquiryInput. First message request validate karke InquiryService call karta hai. |
| **InquiryService.create(customerId, input)** | customerId ObjectId, input InquiryInput. Current eligibility aur request identity verify karke inquiry commit initiate karta hai. |
| **CompanyOperationsController.invite(ownerId, companyId, input)** | ownerId aur companyId ObjectId, input InviteInput. Owner check aur ManagerService call coordinate karta hai. |
| **AccessService.assertOwner(ownerId, companyId)** | Dono parameters ObjectId. Company ownership aur valid account verify karta hai. |
| **AccessService.assertScope(userId, action, target)** | userId ObjectId, action Action enum, target ScopeTarget. Company, target type aur granted action validate karta hai. |
| **ManagerService.issueInvite(ownerId, companyId, input)** | IDs ObjectId, input InviteInput. Invitee aur proposed scoped operations validate karke invitation store karwata hai. |
| **DataStore.commitInquiry(customerId, input)** | customerId ObjectId, input InquiryInput. Inquiry, first message aur pending event ka commit. Existing retry result return kar sakta hai. |
| **DataStore.saveInvite(companyId, input)** | companyId ObjectId, input validated InviteInput aur server-generated invitation metadata. Invitation aur proposed grants persist karta hai. |
| **DataStore.readPendingEvent(eventId)** | eventId ObjectId. Processing ke liye committed event read karta hai. |
| **NotificationService.dispatchPending(eventId)** | eventId ObjectId. Saved event read karta hai, authorized recipients resolve karta hai aur history aur push processing coordinate karta hai. |
| **InquiryInput, InviteInput and ScopeTarget** | InquiryInput mein branchServiceId ObjectId, firstText String, optional MediaRef aur requestKey String. InviteInput mein invitee email String aur proposed grants Object[]. ScopeTarget mein companyId ObjectId, scope Enum aur targetId ObjectId. |

## 3.5 User Interface Design

React Native mobile screens role-specific navigation provide karengi. Customer discovery se company, business, branch aur service tak jayega. Company Owner setup, operational records aur access controls manage karega. Manager dashboard assigned scope show karega. Admin queue pending verification aur reported content ko clear statuses ke saath show karegi.

| User view | Main actions | Screen feedback |
|---|---|---|
| **Customer** | Location search, company/branch exploration, service inquiry, communication, optional image aur review | Matching results, selected branch/service, pricing, send confirmation, retry, unavailable state aur review result. |
| **Company Owner** | Verify company status, create businesses and branches, manage catalogues, invite managers aur assign access | Pending/verified status, selected targets aur actions, invitation result, access updated ya revoked feedback. |
| **Company Manager** | Assigned branches aur authorized catalogues, inquiries, reviews aur analytics access karna | Assigned scope, operation result, empty state aur permission changed feedback. |
| **Administrator** | Review registration, account records, categories aur reports | Queue state, document status, decision confirmation aur resulting moderation status. |

[Editable Pen.dev handover](implementation/27-handover.md#design-source) mein implemented screens aur feedback states ki coverage listed hai. Neeche numbered wireframes requirements ke interaction models hain.

### 3.5.1 Screen Images

Figures 3-5 aur 3-6 proposed screen prototypes hain. Customer wireframe branch service selection aur inquiry composer show karta hai. Owner wireframe Manager email aur scoped access selection show karta hai. Names, prices aur account details illustrative sample data hain. Final report mein detailed application prototypes Appendix C mein include honge.

**Figure 3-5 — Customer screen prototypes for branch selection and inquiry creation**

![Two Android wireframes showing the selected service, inquiry text, optional photo and send action.](assets/3-05-customer-inquiry-wireframes.png)

[Open Figure 3-5 in Draw.io](diagrams/3-05-customer-inquiry-wireframes.drawio)

**Figure 3-6 — Company Owner screen prototypes for Manager invitation and scope selection**

![Two Android wireframes showing the invitee email, selected business or branch actions, and invitation creation.](assets/3-06-manager-access-wireframes.png)

[Open Figure 3-6 in Draw.io](diagrams/3-06-manager-access-wireframes.drawio)

### 3.5.2 Screen Objects and Actions

| Use case and screen object | Action and feedback |
|---|---|
| **UC-05 — Available service card** | Customer enabled service select karta hai. Screen selected service aur applicable price show karti hai. Disabled service inquiry selection mein available nahi hogi. |
| **UC-05 — Description and photo attachment** | Customer first text enter karta hai aur optional photo attach karta hai. Empty text, invalid attachment ya failed upload par relevant field feedback show hota hai. |
| **UC-05 — Send inquiry** | App submission initiate karti hai. Backend confirmation par saved conversation open hoti hai. Unconfirmed result par retry option aur submission state show hoti hai. |
| **UC-03 — Invitee email** | Owner intended Manager ka email enter karta hai. Missing ya invalid email par validation feedback show hota hai. |
| **UC-03 — Business, branch and action selectors** | Owner target scope aur allowed actions choose karta hai. Selected grants review ke liye display hoti hain. Invalid relationship ya action validation error deta hai. |
| **UC-03 — Create invitation** | System Owner authorization aur proposed grants verify karta hai. Valid request par shareable invitation available hoti hai. Owner result aur pending state dekh sakta hai. |

## 3.6 Behavioural Model

### 3.6.1 Interaction Diagrams

**UC-05 — Start a Branch Service Inquiry.** CustomerApp selected branch-service ID, first text, optional media reference aur stable request key send karti hai. InquiryController authenticated customerId ke saath InquiryService.create() call karta hai. Service company, branch aur service eligibility verify karti hai. DataStore.commitInquiry() inquiry, first message aur pending event save karta hai. Customer ko saved result milta hai. NotificationService.dispatchPending() DataStore.readPendingEvent() ke zariye committed event read karti hai aur currently authorized company recipients ke liye history aur push processing coordinate karti hai. Invalid selection reject hogi. Same submission retry par persisted result return hoga.

**Figure 3-7 — Sequence diagram for creating a branch service inquiry**

![Customer App, controller, inquiry service, data store and notification service interactions with validation, commit and post-commit processing.](assets/3-07-inquiry-sequence.png)

[Open Figure 3-7 in Draw.io](diagrams/3-07-inquiry-sequence.drawio)

**UC-03 — Invite a Company Manager and assign access.** CompanyApp Manager email aur proposed grants send karti hai. CompanyOperationsController AccessService.assertOwner() se company ownership verify karta hai. ManagerService.issueInvite() intended invitee, targets aur allowed operations validate karta hai. DataStore.saveInvite() pending invitation save karta hai. Owner generated invitation share kar sakta hai. Intended Manager valid invitation accept kare to membership aur initial grants together activate hongi. Expired ya revoked invitation company access activate nahi karegi.

**Figure 3-8 — Sequence diagram for issuing a Manager invitation with access grants**

![Company App, company operations controller, access service, manager service and data store exchange an authorized invitation request.](assets/3-08-manager-invitation-sequence.png)

[Open Figure 3-8 in Draw.io](diagrams/3-08-manager-invitation-sequence.drawio)

### 3.6.2 State Transition Diagram

Company verification Draft se start hoti hai. Valid submission Pending Review state mein jati hai. Administrator approval se Verified state apply hoti hai. Missing ya incorrect evidence par Correction Required state apply ho sakti hai. Owner revision submit karke Pending Review mein wapas aa sakta hai. Rejected state Admin ke rejection decision ko record karti hai. Discovery aur new inquiries ke liye company ka verification status Verified aur company/business/branch/service active honi chahiye. Offering enabled honi chahiye.

**Figure 3-9 — State transition diagram for company verification**

![Draft, pending review, correction required, rejected and verified states with the events that trigger each transition.](assets/3-09-company-verification-state.png)

[Open Figure 3-9 in Draw.io](diagrams/3-09-company-verification-state.drawio)

## 3.7 Design Decisions

| Decision | Reason for Servoryx |
|---|---|
| **Layered client–server with application modules** | Aik backend search, authorization, commercial information aur inquiry rules ko Android aur iOS interfaces mein consistent rakhta hai. Separate application modules development aur testing ko manageable rakhte hain. |
| **Object model for design and modular TypeScript implementation** | Domain relationships class diagrams mein clear rehte hain. Controllers, services aur data access ke defined interfaces sequence diagrams aur implementation ko align karte hain. |
| **References for independent records and embedded values for bounded details** | Businesses, branches, messages aur reviews independently query ho sakte hain. Money aur location values parent document ke saath read ki ja sakti hain. |
| **Business catalogue with branch-specific configuration** | Service details business mein aik baar maintain hoti hain. Branch availability aur price override separately change ki ja sakti hai. |
| **Owner and scoped manager grants** | Owner companywide control rakhta hai. Manager ko selected targets aur exact actions milti hain, including branches across both businesses. Current grants server-side verify hoti hain. |
| **Persist accepted records before real-time or push delivery** | Conversation recoverable rehti hai aur failed side effects se accepted inquiry lose nahi hoti. Unique request keys repeated submissions ko safely handle karti hain. |
| **Restricted media delivery and inquiry-based ratings** | Verification documents aur inquiry attachments private access use karte hain [D4]. Reviews apni eligible inquiry se linked rehti hain aur aggregate ratings same source reviews se calculate hoti hain. |

## 3.8 Summary

Chapter 3 ne Servoryx ka proposed layered architecture, domain aur application models, MongoDB data organization, mobile interfaces aur key workflows define kiye. Class, component, interaction aur state models Chapter 2 ki requirements ko implementation decisions se connect karte hain. Company isolation, scoped Manager access, retry-safe inquiries aur source-based ratings aglay implementation aur testing chapters ke liye design baseline hain.

[Technical references used in Chapter 3](references.md#chapter-3--technical-references)
