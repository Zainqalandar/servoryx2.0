# Chapter 2 — Requirements Analysis

## 2. Analysis

Yeh chapter [Chapter 1](01-introduction.md) ke scope ko user classes, use cases, functional requirements, quality requirements aur interfaces mein define karta hai. Requirements customer discovery se inquiry aur feedback tak ka flow cover karti hain. Company-side requirements verification, branch operations, catalogue management aur scoped access cover karti hain.

## 2.1 User Classes and Characteristics

| User class | Characteristics and responsibilities |
|---|---|
| **Customer** | Customer app ke zariye account register aur profile manage karta hai. Company, business aur branch explore karta hai, service inquiry aur chat use karta hai, aur apni eligible inquiry par feedback de sakta hai. |
| **Company Owner** | Apni company ka primary authorized user hai. Company register karta hai, documents submit karta hai, profiles aur branches manage karta hai, managers invite karta hai aur approvals ke mutabiq company information, inquiries aur analytics access karta hai. |
| **Company Manager** | Owner ki invitation se company join karta hai. Assigned business aur branch scope ke andar granted operations perform karta hai. Shared business-level records edit karne ke liye separate business-level permission required hai. |
| **Platform Administrator** | Authorized Admin Mobile Module use karta hai. Verification, administrative records, reports aur account moderation handle karta hai. |

**Access rules**

- Owner apni company ki branches create aur manage karta hai. Manager authorized branch ko granted permission ke mutabiq update karta hai.
- Manager invitations aur manager permissions ka control Company Owner ke paas hai.
- Aik Manager ko Plumbing ki Lahore aur Dubai branches aur Electrical ki London branch assign ki ja sakti hai. Doosri branches ki access ke liye alag grant required hoga.
- Branch assignment se shared business catalogue edit karne ki permission automatically apply nahi hogi. Full business analytics ke liye business-level analytics permission required hogi.
- Company ka private data company ke authorized users tak restricted rahega. Customer sirf apne private records aur apni conversations access karega.
- Company employees application ke individual user class ka hissa nahi hain. Company ka total employee count public profile par display ho sakta hai.

## 2.2 Requirement Identifying Technique

**Document Analysis** mein Chapter 1 ke Problem Statement, Problem Solution, Objectives, Scope, System Components aur Limitations ka review kiya gaya. Is se actors, business rules, release boundaries aur expected system capabilities identify hui.

**Use-Case Analysis** mein har actor ke goals, normal interactions, alternative flows aur business rules define kiye gaye. Neeche use cases ko associated functional requirements ke saath map kiya gaya hai.

| Use case | Associated requirements |
|---|---|
| UC-01 — Register, Sign In and Manage Profile | FR-01, FR-02 |
| UC-02 — Register and Verify a Company | FR-03, FR-04 |
| UC-03 — Manage Company Operations and Access | FR-02, FR-05, FR-06, FR-07, FR-08, FR-09, FR-10 |
| UC-04 — Discover and Explore Companies and Branches | FR-11, FR-12, FR-18 |
| UC-05 — Start a Branch Service Inquiry | FR-13, FR-15 |
| UC-06 — Manage Inquiries and Communication | FR-14, FR-15, FR-18 |
| UC-07 — Receive and View Notifications | FR-02, FR-15 |
| UC-08 — Submit and View Ratings and Reviews | FR-12, FR-16, FR-18 |
| UC-09 — View Company, Business and Branch Analytics | FR-02, FR-17 |
| UC-10 — Administer the Platform | FR-04, FR-18 |

**Figure 2-1 — Servoryx use-case diagram**

![Servoryx use-case diagram linking the four actors to ten use cases](assets/2-01-use-cases.png)

[Open Figure 2-1 in Draw.io](diagrams/2-01-use-cases.drawio)

### UC-01 — Register, Sign In and Manage Profile

| Field | Description |
|---|---|
| **Actors** | Customer, Company Owner, Company Manager, Platform Administrator. |
| **Description** | User apne authorized role ke mutabiq account register, activate ya sign in karta hai. Customer apni profile update kar sakta hai. |
| **Trigger** | User registration, invitation acceptance, sign-in ya profile update select karta hai. |
| **Preconditions** | Sign-in ke liye existing authorized account. Invitation acceptance ke liye valid invitation. Profile update ke liye authenticated Customer. |
| **Postconditions** | Account create ya activate ho jata hai, sign-in successful hota hai, ya authorized profile update save ho jati hai. |
| **Normal Flow** | **1.** User required action select karta hai. **2.** New Customer ya Owner registration data enter karta hai. Existing user credentials enter karta hai aur invited Manager invitation accept karta hai. **3.** System selected action validate karta hai. **4.** System relevant account state save karta hai aur authorized role ke mutabiq access deta hai. **5.** Authenticated Customer profile section se allowed details update karta hai. |
| **Alternative Flows** | **2–3.** Incomplete data, duplicate account, invalid credentials ya expired/used invitation par system relevant error show karta hai. **5.** Invalid profile data save nahi hota. |
| **Business Rules** | Customer aur Owner self-register kar sakte hain. Manager company Owner ki invitation se join karta hai. Admin authorized account se sign in karta hai. |
| **Assumptions** | User ke paas supported device aur internet access available hai. |

### UC-02 — Register and Verify a Company

| Field | Description |
|---|---|
| **Actors** | Company Owner, Platform Administrator. |
| **Description** | Owner company information aur documents submit karta hai. Admin submission review karke verification status update karta hai. |
| **Trigger** | Owner company registration submit karta hai ya Admin pending application open karta hai. |
| **Preconditions** | Owner authenticated ho. Verification action ke liye pending submission aur authorized Administrator available ho. |
| **Postconditions** | Registration pending review mein save hoti hai, ya Admin ka verification decision record ho jata hai. |
| **Normal Flow** | **1.** Owner company details aur documents enter karta hai. **2.** System submission validate karke pending review mein save karta hai. **3.** Admin submitted details review karta hai. **4.** Admin approve, reject ya correction request record karta hai. **5.** System status Owner ko show karta hai. Verified company business setup proceed kar sakti hai. |
| **Alternative Flows** | **2.** Incomplete data ya missing document par submission reject hoti hai. **4.** Correction request par Owner details revise karke resubmit kar sakta hai. |
| **Business Rules** | Verification decision authorized Admin record karega. Public discovery aur inquiries ke liye verified aur active company required hogi. |
| **Assumptions** | Owner genuine company information aur relevant documents provide karega. |

### UC-03 — Manage Company Operations and Access

| Field | Description |
|---|---|
| **Actors** | Company Owner, Company Manager. |
| **Description** | Company-side user apne authorized scope mein company, business, branch, catalogue ya manager-related action perform karta hai. |
| **Trigger** | User management dashboard mein operation select karta hai. |
| **Preconditions** | Company verified ho. User authenticated ho aur selected operation ke liye required permissions hon. |
| **Postconditions** | Selected record ya access grant validate aur save ho jata hai. |
| **Normal Flow** | **1.** System authorized sections display karta hai. **2.** Owner company profile, business profile, branches ya managers ka section select karta hai. Manager assigned business/branch section select karta hai. **3.** User applicable action perform karta hai. Owner branch create, manager invite ya access update kar sakta hai. Authorized user granted scope mein branch details, services, listings ya portfolio update kar sakta hai. **4.** System data, permission aur company/business/branch relationship validate karta hai. **5.** System selected change save karta hai aur result display karta hai. |
| **Alternative Flows** | **3.** Expired invitation ya invitation conflict par Owner ko relevant result show hota hai. **4.** Duplicate business type, unassigned scope, unrelated service ya invalid details par change reject hota hai. **5.** Media upload fail ho to retry ka option show hota hai. |
| **Business Rules** | Har business type ki maximum aik profile per company. Branch create karna aur manager access control Owner ke paas hai. Branch service parent business catalogue se select hogi. |
| **Assumptions** | Company accurate operational aur catalogue information provide karegi. |

### UC-04 — Discover and Explore Companies and Branches

| Field | Description |
|---|---|
| **Actors** | Customer. |
| **Description** | Customer location-based discovery ke zariye company, business, branch aur offerings explore karta hai. |
| **Trigger** | Customer Plumbing ya Electrical service search karta hai. |
| **Preconditions** | Selected business type aur required location available hon. |
| **Postconditions** | Matching results aur selected profile ki public information display ho jati hai. |
| **Normal Flow** | **1.** Customer business type, country, city aur area select karta hai. **2.** System relevant companies, businesses aur branches display karta hai. **3.** Customer company ya business profile open karta hai aur branch list ya map explore karta hai. **4.** System selected branch ki details, enabled services, applicable prices aur feedback show karta hai. **5.** Customer business products aur associated portfolio bhi dekh sakta hai. |
| **Alternative Flows** | **2.** Matching record na mile to empty-results message show hota hai. **3.** Map available na ho to branch list accessible rehti hai. **4.** Branch ya listing inactive ho to current availability message show hota hai. |
| **Business Rules** | Search verified aur active company records par based hogi. Branch availability sirf enabled services ke liye display hogi. |
| **Assumptions** | Company ne correct location aur service area record kiya hai. |

### UC-05 — Start a Branch Service Inquiry

| Field | Description |
|---|---|
| **Actors** | Customer. |
| **Description** | Customer selected branch aur uski enabled service ke context mein first inquiry message send karta hai. |
| **Trigger** | Customer branch service ke liye inquiry action select karta hai. |
| **Preconditions** | Customer signed in ho. Company verified aur active ho. Selected branch aur service available hon. |
| **Postconditions** | Aik inquiry conversation first message ke saath save hoti hai aur authorized company recipients ke liye notification create hoti hai. |
| **Normal Flow** | **1.** Customer branch aur enabled service select karta hai. **2.** System selected company, business, branch aur service show karta hai. **3.** Customer first text message enter karta hai aur chahe to image attach karta hai. **4.** System availability aur submitted data validate karta hai. **5.** System inquiry aur first message save karta hai, confirmation show karta hai aur relevant notification create karta hai. |
| **Alternative Flows** | **1.** Customer company profile se Contact Company select kare to branch aur service chooser open hota hai. **4.** Empty text ya no-longer-available service par submission reject hoti hai. **5.** Network ya upload failure par status aur retry option show hota hai. Same submission ke retry se duplicate record create nahi hota. |
| **Business Rules** | Inquiry specific branch-service pair se link hogi. Subsequent messages existing conversation mein save honge. |
| **Assumptions** | Customer ko selected branch ki service ke hawale se information chahiye. |

### UC-06 — Manage Inquiries and Communication

| Field | Description |
|---|---|
| **Actors** | Customer, Company Owner, Company Manager. |
| **Description** | Authorized participants existing conversation mein messages, images aur estimated quotations exchange karte hain. |
| **Trigger** | User existing inquiry open karta hai ya notification se conversation access karta hai. |
| **Preconditions** | Conversation available ho aur participant ke paas current access ho. |
| **Postconditions** | Accepted message ya quotation inquiry history mein save hota hai aur relevant recipient ko available ho jata hai. |
| **Normal Flow** | **1.** User conversation open karta hai. **2.** System participant aur current business/branch scope verify karke history display karta hai. **3.** User text ya image share karta hai. Company service details aur estimated quotation bhi share kar sakti hai. **4.** System accepted submission save karta hai aur recipient ke liye notification create karta hai. |
| **Alternative Flows** | **2.** Revoked permission ya inaccessible record par system access reject karta hai. **3–4.** Upload ya network failure par retry available hota hai. Koi participant inappropriate message report kare to authorized Admin ke liye report record hoti hai. |
| **Business Rules** | Customer sirf apni conversation access karega. Manager ka access granted branch/business scope tak limited hoga. Quotation conversation history ka hissa hogi. |
| **Assumptions** | Actual service arrangements customer aur company apni agreement ke mutabiq handle karenge. |

### UC-07 — Receive and View Notifications

| Field | Description |
|---|---|
| **Actors** | Customer, Company Owner, Company Manager. |
| **Description** | User relevant inquiry, message, invitation ya access-change events ke notifications receive aur view karta hai. |
| **Trigger** | Relevant event system mein record hota hai. |
| **Preconditions** | Event ka relevant recipient identify ho. In-app history access ke liye user authorized ho. |
| **Postconditions** | Applicable alert recipient ki notification history mein available hota hai. Push delivery supported device aur permissions par depend karti hai. |
| **Normal Flow** | **1.** System event aur authorized recipients identify karta hai. **2.** System notification record create karta hai aur supported device par push delivery attempt karta hai. **3.** User notification ya history entry open karta hai. **4.** System current access verify karke relevant screen show karta hai. |
| **Alternative Flows** | **2.** Push unavailable ya disabled ho to underlying event record aur applicable in-app history available rehte hain. **4.** Revoked access par protected record open nahi hota. |
| **Business Rules** | Invitation Owner valid invite ke zariye share kar sakta hai. In-app notification applicable authorized accounts ke liye record hogi. |
| **Assumptions** | Push alerts ke liye device par supported notification permissions available hain. |

### UC-08 — Submit and View Ratings and Reviews

| Field | Description |
|---|---|
| **Actors** | Customer, Company Owner, Company Manager. |
| **Description** | Customer apni inquiry par feedback submit karta hai. Company-side users authorized scope ke mutabiq reviews dekhte hain. |
| **Trigger** | Customer eligible inquiry par Review select karta hai ya company user Reviews section open karta hai. |
| **Preconditions** | Review submission ke liye authenticated Customer ki apni inquiry available ho aur inquiry par review pehle submit na hua ho. |
| **Postconditions** | Aik source review save hota hai aur relevant aggregate ratings update hoti hain. |
| **Normal Flow** | **1.** Customer apni inquiry open karta hai. **2.** System review eligibility verify karta hai. **3.** Customer 1–5 stars aur written feedback enter karta hai. **4.** System inquiry aur review validate karke aik record save karta hai. **5.** System branch, business aur company rating update karta hai. **6.** Owner aur authorized Manager apne granted scope mein feedback view kar sakte hain. |
| **Alternative Flows** | **2.** Unrelated inquiry ya existing review par submission reject hoti hai. **4.** Invalid rating ya failed save par appropriate error show hota hai. Reported review Admin moderation queue mein jata hai. |
| **Business Rules** | Maximum aik review per inquiry. Business aur company averages eligible individual reviews se calculate honge. Review inquiry-based feedback hai. |
| **Assumptions** | Customer apni interaction ke hawale se genuine feedback provide karta hai. |

### UC-09 — View Company, Business and Branch Analytics

| Field | Description |
|---|---|
| **Actors** | Company Owner, Company Manager. |
| **Description** | Authorized company users available platform activity aur feedback statistics dekhte hain. |
| **Trigger** | User Analytics open karke authorized level select karta hai. |
| **Preconditions** | Company user authenticated ho aur requested analytics scope accessible ho. |
| **Postconditions** | Authorized activity aur review summary, ya no-data state, display hoti hai. |
| **Normal Flow** | **1.** User Analytics open karta hai. **2.** System available company, business ya branch scope show karta hai. **3.** User scope select karta hai. **4.** System current permissions verify karke relevant statistics display karta hai. |
| **Alternative Flows** | **4.** Unauthorized scope request reject hoti hai. Activity records available na hon to no-data state show hoti hai. |
| **Business Rules** | Owner companywide analytics dekh sakta hai. Manager sirf granted business ya branch analytics access karega. |
| **Assumptions** | Relevant activity events collection ke liye system configured hai. |

### UC-10 — Administer the Platform

| Field | Description |
|---|---|
| **Actors** | Platform Administrator. |
| **Description** | Administrator mobile module mein verification queue, accounts, categories, listings, complaints aur submitted reports manage karta hai. |
| **Trigger** | Admin verification, account review ya moderation task select karta hai. |
| **Preconditions** | Administrator authenticated ho aur relevant record accessible ho. |
| **Postconditions** | Verification ya moderation decision record ho jata hai aur applicable status update hota hai. |
| **Normal Flow** | **1.** Admin relevant queue ya record open karta hai. **2.** System Admin access verify karta hai. **3.** Admin details review karke applicable action select karta hai. **4.** System selected action validate aur save karta hai. **5.** Updated status Admin ko show hota hai. |
| **Alternative Flows** | **2.** Unauthorized access reject hoti hai. **3.** Missing record par no-record state show hoti hai. **4.** Invalid action par record update nahi hota. |
| **Business Rules** | Administrative actions authorized Admin tak restricted hain. Private chat moderation mein Admin submitted report se related content review karega. Initial business types Plumbing aur Electrical hain. |
| **Assumptions** | Verification documents aur user reports relevant records se linked honge. |

## 2.3 Functional Requirements

Har requirement ko unique identifier diya gaya hai. **Dependencies** mein woh requirements listed hain jin par implementation ya operation depend karta hai.

### 2.3.1 Account Registration and Access Control

| Field | Description |
|---|---|
| **Identifier** | FR-01 |
| **Title** | Account Access and Customer Profile Management |
| **Requirement** | System Customer aur Owner ko register aur sign in karne dega. Manager valid invitation join karke sign in karega. Admin authorized account use karega. Customer apni allowed profile details view aur update kar sakega. |
| **Source** | §1.3 O5, §1.5.1, §1.5.4, UC-01 |
| **Rationale** | Har role ko relevant application functionality tak individual access dena. |
| **Business Rule / Error Handling** | Duplicate account, invalid credentials, invalid profile data aur expired ya already-used invitation reject hogi. |
| **Dependencies** | — |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-02 |
| **Title** | Manager Permissions and Company Data Isolation |
| **Requirement** | Owner managers invite kar sakega aur business-level aur branch-level access assign, update aur revoke kar sakega. System protected operations par identity, company aur granted action check karega. |
| **Source** | §1.3 O3, §1.5.2, §1.5.4, UC-01, UC-03 |
| **Rationale** | Company operations delegate karna aur independent companies ka private data isolate karna. |
| **Business Rule / Error Handling** | Sirf Owner manager invitations aur access grants control karega. Cross-company, unassigned aur revoked requests reject hongi. Branch grant se shared business operation ka grant automatically nahi milega. |
| **Dependencies** | FR-01, FR-03 |
| **Priority** | High |

### 2.3.2 Company Registration, Verification and Business Profiles

| Field | Description |
|---|---|
| **Identifier** | FR-03 |
| **Title** | Company Registration and Document Submission |
| **Requirement** | Owner separate company registration create karke company name, contact information, business details aur verification documents submit ya correction ke baad resubmit kar sakega. |
| **Source** | §1.3 O1, §1.5.2, UC-02 |
| **Rationale** | Verification ke liye required company information aik record mein maintain karna. |
| **Business Rule / Error Handling** | Incomplete required details ya missing documents par submission accept nahi hogi. |
| **Dependencies** | FR-01 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-04 |
| **Title** | Company Verification |
| **Requirement** | Authorized Administrator submitted details aur documents review karke approve, reject ya correction request record kar sakega. System status Owner ko display karega. |
| **Source** | §1.3 O1, §1.5.3, UC-02 |
| **Rationale** | Marketplace participation ke liye company verification decision document karna. |
| **Business Rule / Error Handling** | Pending, returned aur rejected applications verified status hasil nahi kartin. Public discovery aur inquiry ke liye company verified aur active honi chahiye. |
| **Dependencies** | FR-01, FR-03 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-05 |
| **Title** | Business Type and Profile Management |
| **Requirement** | Verified Company Owner apne central account ke andar aik Plumbing profile, aik Electrical profile, ya dono create aur manage kar sakega. |
| **Source** | §1.3 O2, §1.4, §1.5.2, UC-03 |
| **Rationale** | Aik company ke different business operations ko separately represent karna. |
| **Business Rule / Error Handling** | Unsupported business type aur same company mein duplicate type reject hoga. |
| **Dependencies** | FR-03, FR-04 |
| **Priority** | High |

### 2.3.3 Company Profile, Branches and Catalogues

| Field | Description |
|---|---|
| **Identifier** | FR-06 |
| **Title** | Company Profile Management |
| **Requirement** | Owner company name, logo, cover, description, address, contact details aur total employee count manage kar sakega. System approved public details company profile par show karega. |
| **Source** | §1.4, §1.5.2, §1.5.5, UC-03 |
| **Rationale** | Company ki central public identity maintain karna. |
| **Business Rule / Error Handling** | Employee count zero ya positive whole number hoga. Company-level edit Owner tak restricted hoga. |
| **Dependencies** | FR-03, FR-04 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-07 |
| **Title** | Business-Wise Branch Management |
| **Requirement** | Owner authorized business ke under branches create, update aur deactivate kar sakega. Manager assigned branch ko granted permission ke mutabiq update kar sakega. Branch record mein location, contact details, working hours aur service areas maintain honge. |
| **Source** | §1.3 O2–O3, §1.5.2, §1.5.5, §1.5.6, UC-03 |
| **Rationale** | Har business ki physical locations aur operational information organize karna. |
| **Business Rule / Error Handling** | Branch same company ke aik specific business se linked hogi. Invalid details ya unauthorized change reject hoga. |
| **Dependencies** | FR-02, FR-05 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-08 |
| **Title** | Business Service Catalogue and Branch Availability |
| **Requirement** | Owner ya explicitly authorized Manager business catalogue mein name, description, image aur base price manage karega. Branch ke authorized user ko parent catalogue se services enable/disable aur branch-specific price set karne ki sahulat hogi. |
| **Source** | §1.3 O4, §1.5.5, UC-03 |
| **Rationale** | Aik service record ko multiple branches mein reuse karte hue branch availability aur pricing maintain karna. |
| **Business Rule / Error Handling** | Doosre business ki service enable nahi hogi. Missing branch price par valid base price apply hoga. Invalid service ya price reject hoga. |
| **Dependencies** | FR-02, FR-05, FR-07 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-09 |
| **Title** | Product and Material Listings |
| **Requirement** | Owner aur business-level listing permission wala Manager business catalogue ke product/material records create, edit aur remove kar sakega. Listing mein item name, image, description aur price ya relevant details hongi. |
| **Source** | §1.4, §1.5.5, UC-03 |
| **Rationale** | Customers ko relevant products aur materials ki informational catalogue provide karna. |
| **Business Rule / Error Handling** | Listing parent business ke scope mein save hogi. Invalid information ya failed required upload par incomplete listing publish nahi hogi. |
| **Dependencies** | FR-02, FR-05 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-10 |
| **Title** | Portfolio and Business Posts |
| **Requirement** | Owner company, business ya branch scope mein work samples aur updates publish, edit aur remove kar sakega. Manager granted business ya branch post permission ke sath usi scope mein posts manage karega. |
| **Source** | §1.4, §1.5.2, §1.5.5, UC-03 |
| **Rationale** | Customers ko previous work aur business updates dekhne dena. |
| **Business Rule / Error Handling** | Post ki scope association valid honi chahiye. Companywide post edit Owner tak restricted hoga. Invalid ya failed upload wali post publish nahi hogi. |
| **Dependencies** | FR-02, FR-06, FR-07 |
| **Priority** | Medium |

### 2.3.4 Location-Based Discovery

| Field | Description |
|---|---|
| **Identifier** | FR-11 |
| **Title** | Location Search and Branch Map |
| **Requirement** | Customer business type, country, city aur area select karke branches search kar sakega. System relevant branch locations aur service areas ki bunyaad par results aur available map markers display karega. |
| **Source** | §1.3 O5, §1.5.1, §1.5.6, UC-04 |
| **Rationale** | Customer ko apne area serve karne wali relevant branch identify karne mein madad dena. |
| **Business Rule / Error Handling** | Results verified aur active companies tak limited honge. No match par empty-results state show hogi. Map unavailable ho to list view available rahegi. |
| **Dependencies** | FR-04, FR-05, FR-07 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-12 |
| **Title** | Company, Business and Branch Exploration |
| **Requirement** | Customer public profile information, branch details, enabled services aur prices, relevant product catalogue, portfolio, employee count, ratings aur public reviews dekh sakega. |
| **Source** | §1.3 O5, §1.4, §1.5.1, UC-04, UC-08 |
| **Rationale** | Inquiry se pehle customer ko relevant branch aur service select karne ke liye information provide karna. |
| **Business Rule / Error Handling** | Inactive public records hide honge ya unavailable state show karenge. Disabled service branch par available service ke tor par display nahi hogi. |
| **Dependencies** | FR-06, FR-07, FR-08, FR-09, FR-10, FR-16 |
| **Priority** | High |

### 2.3.5 Inquiry and Communication

| Field | Description |
|---|---|
| **Identifier** | FR-13 |
| **Title** | Start a Branch Service Inquiry |
| **Requirement** | Authenticated Customer specific branch aur enabled service select karke first text message aur optional image ke saath inquiry create kar sakega. System company, business, branch aur service context preserve karega. |
| **Source** | §1.3 O6, §1.4, §1.5.7, UC-05 |
| **Rationale** | Inquiry ko relevant company recipients tak complete service context ke saath route karna. |
| **Business Rule / Error Handling** | Contact Company branch/service chooser open karega. Invalid branch-service pair, empty first text aur inactive company/service par submission reject hogi. Retry se duplicate inquiry ya first message create nahi hoga. |
| **Dependencies** | FR-01, FR-04, FR-07, FR-08 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-14 |
| **Title** | Manage Inquiries, Messages and Quotations |
| **Requirement** | Customer aur authorized company users inquiry history view kar sakenge, text aur images share kar sakenge aur estimated quotations discuss kar sakenge. |
| **Source** | §1.3 O6, §1.5.7, UC-06 |
| **Rationale** | Service discussion aur quotation ka relevant conversation record maintain karna. |
| **Business Rule / Error Handling** | Private messages aur inquiry images authorized participants tak restricted hongi. Failed message ya upload par appropriate status aur retry show hoga. Quotation chat history ka hissa hogi. |
| **Dependencies** | FR-02, FR-13 |
| **Priority** | High |

### 2.3.6 Notifications

| Field | Description |
|---|---|
| **Identifier** | FR-15 |
| **Title** | Notifications and History |
| **Requirement** | System new inquiries, messages, replies aur applicable invitations aur access updates ke alerts authorized recipients ke liye create karega. User in-app notification history se relevant record open kar sakega. |
| **Source** | §1.3 O6, §1.5.8, UC-05, UC-06, UC-07 |
| **Rationale** | Users ko relevant changes se inform karna aur alerts discoverable rakhna. |
| **Business Rule / Error Handling** | Push fail hone par saved event aur applicable history accessible rahenge. Notification link open karte waqt current permission verify hogi. |
| **Dependencies** | FR-02, FR-13, FR-14 |
| **Priority** | High |

### 2.3.7 Ratings, Reviews and Analytics

| Field | Description |
|---|---|
| **Identifier** | FR-16 |
| **Title** | Inquiry-Based Reviews and Aggregate Ratings |
| **Requirement** | Customer apni eligible inquiry par 1–5 stars aur written review submit kar sakega. System aik review record maintain karega aur isi source data se branch, business aur company average rating calculate karega. |
| **Source** | §1.3 O7, §1.5.9, UC-08 |
| **Rationale** | Feedback ko relevant branch aur service se link karna aur higher-level ratings accurately calculate karna. |
| **Business Rule / Error Handling** | Aik inquiry par aik review allowed hai. Invalid rating aur unauthorized review reject honge. Rating individual eligible reviews ka average hogi. No eligible review par unrated state show hogi. |
| **Dependencies** | FR-01, FR-07, FR-08, FR-13 |
| **Priority** | High |

| Field | Description |
|---|---|
| **Identifier** | FR-17 |
| **Title** | Scoped Company, Business and Branch Analytics |
| **Requirement** | Owner company, business aur branch-level analytics dekh sakega. Manager granted scope mein profile aur listing activity, inquiries, enabled services, review counts aur applicable ratings dekh sakega. |
| **Source** | §1.3 O7, §1.5.2, UC-09 |
| **Rationale** | Company users ko authorized scope mein marketplace activity monitor karne dena. |
| **Business Rule / Error Handling** | Branch-only grants se private full-business statistics accessible nahi hongi. Data na hone par no-data state show hogi. |
| **Dependencies** | FR-02, FR-07, FR-09, FR-10, FR-13, FR-16 |
| **Priority** | Medium |

### 2.3.8 Administration and Reporting

| Field | Description |
|---|---|
| **Identifier** | FR-18 |
| **Title** | Platform Administration and Content Reporting |
| **Requirement** | Authorized users accessible reviews, posts, listings ya conversation messages report kar sakenge aur relevant complaint submit kar sakenge. Administrator Admin Mobile Module se company verification, accounts, supported business types, service categories, branches, listings aur submitted reports manage kar sakega. |
| **Source** | §1.3 O8, §1.4, §1.5.3, UC-04, UC-06, UC-08, UC-10 |
| **Rationale** | Verification, account moderation aur reported content ke liye controlled workflow provide karna. |
| **Business Rule / Error Handling** | Report target valid aur reporter ke authorized scope mein hoga. Admin reported private content ko us report ke context mein review karega. Unauthorized action reject hoga. Valid decision aur resulting status save honge. |
| **Dependencies** | FR-02, FR-04, FR-05, FR-07, FR-10, FR-14, FR-16 |
| **Priority** | High |

## 2.4 Non-Functional Requirements

Neeche proposed acceptance criteria hain. Inhein agreed demo setup, test accounts aur representative seeded dataset par verify kiya jayega. Report mein device, platform/OS version, backend environment, dataset size aur test network conditions document hongi.

### 2.4.1 Reliability

| ID | Requirement and acceptance criteria |
|---|---|
| **REL-01** | Network interruption ke baad same inquiry ya message ki 20 repeated submissions mein system aik hi accepted record maintain karega. |
| **REL-02** | Push delivery unavailable hone par accepted inquiry aur messages conversation history mein accessible rahenge. |
| **REL-03** | Company, business, branch aur related records ki operations consistent rahengi. Aik company ke record update ya deactivation se doosri company ke records affect nahi honge. |
| **REL-04** | Failed image upload success ke tor par show nahi hogi. User ko failure state aur retry option milega. |
| **REL-05** | Manager permission revoke hone ke baad next protected request par updated scope apply hoga. |
| **REL-06** | Aik inquiry ka review aik source record ke tor par save hoga. Branch, business aur company ke aggregate calculation tests mein har eligible review aik baar count hoga. |

### 2.4.2 Usability

| ID | Requirement and acceptance criteria |
|---|---|
| **USA-01** | 5 first-time test Customers mein se kam az kam 4, help ke baghair 3 minutes mein business type aur location select karke inquiry start kar saken. |
| **USA-02** | 5 test Owners mein se kam az kam 4, preconfigured business mein 4 minutes ke andar branch create aur 2 minutes ke andar catalogue service enable kar saken. |
| **USA-03** | Required fields clearly identify hon. Missing values submit karne par relevant fields ke liye correction feedback display ho. |
| **USA-04** | Customer company profile se business, branch details, services, products aur portfolio tak labelled navigation se pahunch sake. |
| **USA-05** | Important success, error aur availability states text ya icon ke saath identifiable hon. Color ke saath readable status indication bhi di jaye. |
| **USA-06** | 5 test Owners mein se kam az kam 4, help ke baghair Manager invite karke specified branch access assign kar saken. Test Manager assigned branch ko apne dashboard se identify kar sake. |

### 2.4.3 Performance

| ID | Requirement and acceptance criteria |
|---|---|
| **PER-01** | 20 concurrent test users ke load par search, profile aur catalogue APIs ki 100 requests mein kam az kam 95 successful responses 2 seconds ke andar milen. |
| **PER-02** | Inquiry creation aur text message submission ki 100 requests mein kam az kam 95 successful responses 3 seconds ke andar milen. Is test mein media upload time separately measure hoga. |
| **PER-03** | Demo dataset par analytics screen ki 20 requests mein kam az kam 19 requests 3 seconds ke andar relevant results display karein. |
| **PER-04** | 20 protected test requests mein backend correct role aur scope decision de aur har request 2 seconds ke andar process kare. |

### 2.4.4 Security

| ID | Requirement and acceptance criteria |
|---|---|
| **SEC-01** | Customer doosre customer ki private profile, inquiries aur messages access nahi kar sakega. Unauthorized record requests reject hongi. |
| **SEC-02** | Owner doosri company ke private records view ya modify nahi kar sakega. |
| **SEC-03** | Manager assigned company, business, branch aur granted operation tak restricted hoga. Unassigned, cross-company aur revoked access requests reject hongi. |
| **SEC-04** | Manager invitations aur permission assignment, update aur revocation sirf authorized Company Owner perform karega. |
| **SEC-05** | Administrative operations sirf authenticated aur authorized Administrator perform karega. |
| **SEC-06** | Verification documents aur private business records relevant authorized users tak restricted honge. Public profiles par sirf designated public information show hogi. |
| **SEC-07** | Inquiry messages aur attached media authorized participants ko available honge. Admin moderation access related submitted report ke context tak limited hoga. |
| **SEC-08** | System protected requests par current role, company association aur relevant scope verify karega. Authorization checks mobile interface aur backend responses dono par test honge. |

## 2.5 External Interface Requirements

### 2.5.1 User Interface Requirements

| Interface | Requirements |
|---|---|
| **Customer Mobile Application** | Sign-in, profile, business type aur location selection, company aur branch details, catalogue, map, inquiries, chat, reviews aur notification history. |
| **Company Owner Interface** | Registration status, company setup, business profiles, branch management, catalogue, manager invitations aur permissions, inquiries aur company analytics. |
| **Company Manager Interface** | Assigned businesses aur branches, authorized catalogue aur branch operations, related inquiries, feedback aur scoped analytics. |
| **Admin Mobile Module** | Verification queue, company aur account records, listings, reports, complaints aur moderation decisions. |

Interfaces mein consistent navigation, clearly labelled controls aur meaningful validation messages honge. Branch screens par working hours, service area aur branch service availability clearly display hogi. Notification entry protected screen kholne se pehle current access check karegi. Loading, no-data, unavailable aur retry states user ko relevant action samajhne mein madad denge.

### 2.5.2 Software Interfaces

| Software component | Interface with Servoryx |
|---|---|
| **React Native** | Shared Android/iOS mobile interfaces backend APIs aur real-time connection ke zariye data exchange karengi. |
| **Node.js and Express.js** | Backend mobile requests validate karega aur application rules aur authorization apply karega. |
| **MongoDB replica set with Mongoose** | Backend companies, roles, branches, catalogues, inquiries, reviews aur activity records store aur retrieve karega. |
| **Socket.IO** | Authorized inquiry participants ke darmiyan new message updates support karega. |
| **Cloudinary** | Public profile/listing media aur authorized private inquiry media ke liye storage integration provide karega. |
| **Firebase Cloud Messaging** | Supported Android devices aur iOS via APNs ko push alerts deliver karne ke liye integration provide karega. |
| **Map integration** | Branch location aur map markers display karegi. Search ke liye saved branch locations aur defined service areas use honge. |

Components aur compatible versions §1.9 ke development setup se match kiye jayenge. Final interface documentation mein selected SDKs, package versions aur configuration record hogi.

### 2.5.3 Hardware Interfaces

- Customer, Owner, Manager aur Admin interfaces supported Android aur iOS devices ke liye package hain.
- Image sharing ke liye device ka supported image picker use hoga. Device permission ki requirement relevant action par handle ki jayegi.
- Backend Node.js use karta hai. Development mein local replica set aur hosted rollout ke liye MongoDB Atlas configuration hai.
- Native config Android API 24 aur iOS 15.1 minimum declare karti hai. Device aur acceptance evidence [verification matrix](implementation/29-acceptance-evidence.md) mein hai.

### 2.5.4 Communications Interfaces

| Interface | Requirements |
|---|---|
| **Mobile to backend** | REST requests aur JSON responses HTTPS par exchange honge. |
| **Real-time messaging** | Authorized conversation updates Socket.IO ke through secure connection par exchange honge. |
| **Media** | Public listing media publish aur retrieve ki ja sakegi. Private inquiry media access conversation authorization ke mutabiq control hogi. |
| **Push notifications** | Relevant events Firebase Cloud Messaging integration ko send honge. Alerts authorized recipient se associated honge. |
| **Maps** | Selected map integration saved branch location coordinates use karke markers show karegi. |

Network failure par application unconfirmed operation ko successful show nahi karegi. Failed media upload par retry available hoga. Push delay ki surat mein saved records in-app accessible rahenge. Protected links aur real-time conversation access par latest permissions apply hongi.

## 2.6 Summary

Chapter 2 ne Servoryx ke four user classes, 10 use cases aur 18 functional requirements define ki hain. System requirements company verification, authorized manager access, branch discovery, service inquiries, reviews aur administration ko cover karti hain. Non-functional acceptance criteria aur interface requirements [Chapter 3](03-design-and-architecture.md) mein system design aur baad ke implementation aur testing ke liye reference provide karti hain.
