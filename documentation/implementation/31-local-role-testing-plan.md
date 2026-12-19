# Servoryx local testing plan

Customer aur Company apps ko `servoryx_demo` par test karo. Pehle Android par core flows chalao, phir available provider aur iOS checks repeat karo. Har case ka result alag record karo. [Requirements aur acceptance evidence](29-acceptance-evidence.md)

## 1. Demo stack start karo

Repo root se pehli terminal mein ye commands chalao. Agar `3000` par pehle se `dev:replica` chal raha hai, us API terminal mein `Ctrl+C` se stop karo. Us command ka database `servoryx_dev` hai aur neeche wali API `servoryx_demo` use karti hai. Pehli baar dependencies install karni hon to handover ke commands use karo. [Local setup](27-handover.md#start-the-local-demo)

```bash
cd servoryx-api
[ -f .env ] || cp .env.example .env
npm run db:dev
npm run db:status
read -rsp 'Local demo password: ' demo_password
printf '\n'
NODE_ENV=development SERVORYX_DEMO_PASSWORD="$demo_password" npm run seed:demo
unset demo_password
```

Seed ka successful result confirm karke usi terminal mein API start karo.

```bash
NODE_ENV=development HOST=127.0.0.1 PORT=3000 NOTIFICATION_WORKER_MODE=embedded \
  FCM_PROJECT_ID='' \
  MONGODB_URI='mongodb://127.0.0.1:27018/servoryx_demo?replicaSet=servoryx-rs' npm run dev
```

Doosri terminal se `curl -fsS http://127.0.0.1:3000/api/v1/ready` chalao. Database `up` aur transactions `supported` honi chahiye. Phir `servoryx-mobile` se `npm start` chalao. Teesri terminal mein repo root se Android apps open karo.

```bash
source scripts/android-env.sh
cd servoryx-mobile
npm run android:customer -- --no-packager
npm run android:company -- --no-packager
```

Android emulator ka default API origin `http://10.0.2.2:3000` hai. USB phone par dono audience debug files mein `API_ORIGIN=http://127.0.0.1:3000` set karo. Build se pehle `adb reverse tcp:3000 tcp:3000` aur `adb reverse tcp:8081 tcp:8081` chalao. Dono apps ek device par install ho sakti hain. Live chat aur open-session revocation ke liye do devices/emulators use karo, taake dono relevant accounts saath open rahen. [Dependencies, routing aur iOS setup](27-handover.md#run-both-apps)

## 2. Dummy accounts

Pehli seed run par apna 12–128 character local password choose karo. Ye password saare seeded accounts ka hai. Dubara seed chalane par stored password aur test data waise hi rehte hain. Repeat run ki nayi entries ko `QA-<run>` se label karo aur invitation ke liye har baar fresh demo email use karo. [Demo role guide](28-demo-and-user-guides.md)

| App | Demo email | Kis liye |
| --- | --- | --- |
| Customer | `customer@demo.servoryx.test` | Main discovery, inquiry, reply, notification aur review flow |
| Customer | `customer-two@demo.servoryx.test` | Doosre Customer ki visibility, own report receipt |
| Company | `owner-plumbing@demo.servoryx.test` | Harbor Plumbing, Clifton/Gulberg, catalogue aur Manager invitation |
| Company | `owner-electrical@demo.servoryx.test` | Meridian Electrical, Saddar/F-10, main inquiry ka reply |
| Company | `owner-pending@demo.servoryx.test` | Horizon Services ki pending verification aur correction |
| Company | `manager@demo.servoryx.test` | Harbor business-level aur Meridian Saddar branch-level grants |
| Company | `admin@demo.servoryx.test` | Verification, reports, records, categories aur moderation |

## 3. Core checks ka order

| Case | Actions | Pass jab |
| --- | --- | --- |
| QA-01 · Accounts | Real API par fresh demo Customer aur Owner register karo. Required fields, duplicate email, wrong password, phir sahi sign-in aur profile edit check karo. Seeded Customer ko Company app mein, aur seeded Owner ko Customer app mein sign-in karke dekho. | Field errors clear hon, profile save ho, correct role ki screens khulen aur wrong audience sign-in reject ho. Manager invite aur Admin provisioned sign-in se aayen. |
| QA-02 · Session | App close/reopen karo, profile aur session restore dekho. Sign out, phir us app mein doosra demo account sign in karo. | Restart par valid session restore ho. Account switch ke baad purani account screens, private cache aur notifications Back ya refresh se reopen na hon. |
| QA-03 · Discovery | Customer Explore mein `PK` par Plumbing → Karachi → Clifton, Plumbing → Lahore → Gulberg, Electrical → Karachi → Saddar aur Electrical → Islamabad → F-10 search karo. Company → business → branch → service kholo. Empty search, filter change, Back aur refresh bhi karo. Extra results hon to **Load more** check karo. Chhote seed par pagination existing discovery suite se verify karo. | Relevant verified/active results, company details, employee count, branch hours/coverage aur service dikhain. Fresh seed mein Clifton `PKR 1,250.00`, Gulberg `PKR 1,500.00`, Saddar `PKR 0.00`. Back par filters preserve hon aur pagination results repeat na kare. |
| QA-04 · Baseline ratings aur galleries | Harbor aur Meridian ke public reviews/ratings kholo. Harbor ka `Demo pipe fitting` product aur Clifton portfolio kholo. Pending Horizon ko search mein dekho. | Fresh seed mein Harbor `3.0` from `3` reviews aur Meridian unrated. Seeded galleries mein demo information aur media fallback show ho. Horizon public results mein hidden ho. |
| QA-05 · Company draft aur approval queue | Fresh Owner ka name, description, contact, address aur employee count save karo. Seeded pending Owner ki Verification and history kholo. Admin pending revision par correction note de, phir Owner refresh kare. | Draft reload ke baad save rahe. Pending revision edit/resubmit ko lock kare. Correction note, revision aur current status dikhain. Full submit, resubmit aur approval QA-21 mein hain. |
| QA-06 · Business aur branch | Verified Owner ke workspace mein ek missing business type create karo, jab available ho. Same type dobara create karke dekho. `QA-<run>` branch add/edit karo, including hours, city, service area, currency aur manual map coordinates. | Har company mein ek Plumbing aur ek Electrical business allow ho. Branch sahi business mein save ho, aur doosre Owner ke records unaffected hon. |
| QA-07 · Catalogue aur prices | Seeded catalogue service ke editable fields check karo. Nayi test branch par existing service enable karo. PKR override, `0.00`, **Reset to base price**, invalid price aur currency mismatch check karo. | Workspace aur public profiles effective price agree karein. Zero valid ho, reset ke baad catalogue price aaye, invalid inputs reject hon. Nayi image ke saath catalogue creation QA-23 mein hai. |
| QA-08 · Inquiry | Main Customer, Saddar ki **Safety inspection** par **Message company** kholo. Agar pehle se chat hai to **Switch discussion → New discussion** se naya topic kholo. Blank first text check karo, phir `QA-<run> Saddar inspection` bhejo. Electrical Owner ke **Messages** kholo. | First text required ho. Dono taraf pehle message ke saath sahi service, branch aur price ka card aaye. Dobara service kholne se duplicate chat na bane. |
| QA-09 · Live reply aur quotation | Customer aur Owner Electrical par wahi chat saath kholo. Owner **Unanswered** check kare, text reply aur quotation bheje, phir Customer reply kare. Receiving app ka connection thori der band karo, doosri app se message send karo, phir reconnect karo. | Live messages refresh ke baghair aayen. Reconnect par missed message recover ho, saved history correct order mein ho aur duplicates na hon. Owner ke reply se **Unanswered** clear ho. Quotation chat mein dikhe. |
| QA-10 · Send retry aur history | QA-07 ki nayi branch-service par alag QA inquiry kholo. Temporary connection failure ke saath submit karo, connection restore karke wahi pending item **Retry** karo. Phir Owner usi offering ko deactivate kare aur Customer purani chat aur public listing check kare. | Failed/retry state clear ho, accepted inquiry/message ek baar dikhe. Deactivated offering se nayi inquiry unavailable ho aur purani chat khul sake. |
| QA-11 · In-app notifications | QA-08/09 ke baad Account → Notifications par recipient account se **Show unread only** check karo aur alert kholo. Push configuration ke baghair history refresh karo. | Recipient ki saved entry sahi conversation khole, read status update ho aur sender ko apne send ka alert na aaye. Push unavailable ho to bhi history chalti rahe. |
| QA-12 · Review | Main Customer Saddar conversation par **Review this inquiry** se 4 stars aur dummy feedback submit kare. Dobara review attempt karo. Owner Electrical Feedback aur Customer public branch/business/company ratings kholo. | Ek inquiry par ek review save ho. Fresh seed ke baad sirf is review ke saath Meridian `4.0` from `1` ho. Harbor ki baseline rating QA-19 tak change na karo. |
| QA-13 · Analytics | Owner Electrical company/business/branch dashboards aur 7/30/90-day ranges kholo. Saddar public detail view aur QA inquiry ke baad relevant metrics aur daily values compare karo. Alag, unused QA branch ka no-activity view check karo. | Counts sahi scope/range ke hon. Saddar activity unrelated F-10 mein na aaye. Zero activity, rating count aur daily values readable hon. |
| QA-14 · Seeded Manager | **Messages** mein Harbor → Clifton/Gulberg ke filters aur reply check karo. Owner ke chat parhne se Manager ka unread count clear na ho. **Assigned** se catalogue access aur business analytics check karo. Meridian → Saddar switch karke branch edit, branch-service price aur inquiry read check karo. | Harbor ka business grant apne branches tak kaam kare. Saddar access se F-10, inquiry reply, shared catalogue ya full-business analytics na khulen. |
| QA-15 · Invite aur revoke | Plumbing Owner → **Manage team access** se fresh demo email ko ek branch aur limited actions do. Company app ka invite link cold/warm start par kholo, intended email se accept karo aur used link dobara kholo. Owner grant update kare, phir fresh membership revoke kare jab Manager ki screen open ho. | Intended Manager enroll ho, expired/used/wrong-recipient invite reject ho, current grants apply hon aur revoke ke baad protected refresh/write/live updates band hon. Back se old scope wapas na aaye. Expiry ke liye existing API suite use karo. |
| QA-16 · Customer aur tenant isolation | Customer Two apni history dekhe, phir main Customer ki QA conversation ki app navigation ya saved notification destination check karo. Electrical Owner aur Plumbing Owner se apni apni workspace, reports/feedback aur inbox compare karo. Role denials existing API suites aur authorized Postman examples se confirm karo. | Doosre Customer ki private conversation aur doosri company ka private workspace inaccessible ho. Public profiles normal browse hon. |
| QA-17 · Report aur Admin evidence | Customer se visible review, product, portfolio aur QA chat message ke report forms check karo. Fresh message report bhejo aur **Your reports** receipt dekho. Admin us case mein review start kare, exact reported message inspect kare aur note ke saath resolve kare. Alag QA listing report dismiss karke receipt recheck karo. | Report ka status submitter ko dikhai de. Private evidence active related case aur exact message tak bounded ho. Case finalize hone par fresh evidence access band ho aur original conversation history rahe. Attached-photo case QA-22 mein hai. |
| QA-18 · Admin records | Admin **Overview** se Platform records aur Service categories kholo. Temporary QA category create, rename, deactivate karo. Fresh QA Customer ko block/unblock karke uski active session aur sign-in check karo. Temporary QA branch/service par deactivation check karo. | Audit note/history update ho. Inactive category new selection se hat jaye. Blocked session protected access lose kare. Deactivated offering new discovery/inquiry se remove ho aur purani records history reh jaye. |
| QA-19 · Moderation aur ratings | Core rating check ke baad Admin seeded Clifton review case review kare aur 5-star review hide kare. Customer Harbor rating aur `customer-two` report receipt recheck kare. | Fresh seed mein Harbor `3.0` from `3` se `2.0` from `2` par aaye. Audit aur receipt decision dikhain. Review slot apni inquiry par occupied rahe. |
| QA-20 · UI states | Dono apps mein loading, empty, error/retry, offline, permission denied aur session change states dekho. Light/dark, large text, TalkBack/VoiceOver, reduced motion, keyboard, safe area aur native Back ko forms, sheets, chat aur review par check karo. | Controls labelled aur reachable hon. Keyboard se fields/actions cover na hon. Important status text/icon se samajh aaye. Retry, cancel aur Back intended screen par le jayen. |

Fresh seed ke numbers pehle note karo. Purani demo run mein ratings, verification ya report case badal chuka ho to current baseline record karo. Pending correction aur completed report dobara exercise karne ke liye fresh test submissions/reports use karo. [Domain rules aur sample data](28-demo-and-user-guides.md)

## 4. Provider aur native checks

Is round ke liye apne test provider accounts aur synthetic image/PDF files use karo. Har missing dependency ke case mein `BLOCKED` ke saath provider/platform ka naam likho.

| Case | Setup aur action | Pass jab |
| --- | --- | --- |
| QA-21 · Verification aur profile media | Cloudinary test environment. Fresh Owner logo/cover aur valid PDF/image upload kare, verification submit kare, Admin correction de, Owner new revision submit kare, Admin approve kare. Alag QA submission par reject bhi check karo. | Submitted snapshot aur old/new revisions preserved hon. Evidence sirf authorized Owner aur selected Admin revision context mein available ho. Approved company ka workspace khule. Public discovery tab aaye jab eligible offering bhi configured ho. |
| QA-22 · Chat attachments aur upload failures | Cloudinary. First inquiry aur later chat mein test image attach karo. Picker cancel, invalid/oversized file, upload interruption aur retry check karo. Participant, doosra Customer aur related Admin report ke evidence views compare karo. | Successful photos intended participants ko preview hon. Failed upload clearly failed ho aur useful retry mile. Unrelated accounts ko private access na mile. Finalized case ke liye naya access grant issue na ho. |
| QA-23 · Real catalogue, products aur portfolio | Cloudinary. Nayi service image ke saath save aur branch par enable karo. Business product create, edit, publish/unpublish karo. Company, business aur branch portfolio posts synthetic images ke saath publish karo. Customer se galleries aur visibility check karo. | Content sahi scope mein show ho. Unpublish par public view se hat jaye. Branch-only Manager shared product ya company portfolio create na kar sake. |
| QA-24 · Maps aur location | Android per-audience debug Maps config ya iOS Apple Maps. Search results list/pins aur Owner branch pin compare karo. Customer **Use my location** par permission deny, phir grant karo. | Pins saved location se match hon, pin se correct branch khule, permission grant par map recenter ho aur denied/unavailable par List usable rahe. |
| QA-25 · Real push | Customer/Company ki matching FCM config, API FCM enabled aur iOS ke liye signed APNs setup. Foreground, background aur cold-start alert, tap destination, denied permission aur logout/revocation check karo. | Relevant alert sahi audience/account tak aaye. Tap authorized destination khole. Logout/revocation par old destination access band ho. Push denial mein in-app history usable rahe. |
| QA-26 · Native audience aur links | Mac/Xcode par dono iOS builds ke core cases repeat karo. Android aur iOS par side-by-side audience install aur cold/warm branch/invite deep links verify karo. Verified HTTPS links ka check configured domain aur signed build par karo. | Correct audience intended link handle kare. iOS ka result usi simulator/device se record ho. Android, iOS aur verified HTTPS link outcomes alag entries hon. |

[Cloudinary setup](11-media.md#provider-setup) · [Map behavior](16-customer-discovery-mobile.md#maps-and-permissions) aur [audience-specific config](26-packaging-and-deployment.md#build-identities) · [Firebase, APNs aur audience links](26-packaging-and-deployment.md#links-and-push)

## 5. P22 acceptance evidence

Core mobile run ke saath existing [API and DB tests](../../servoryx-api/package.json) aur [mobile checks](../../servoryx-mobile/package.json) chalao. API mein `npm run typecheck`, `npm run test:types`, `npm test` aur `npm run openapi:validate`. Mobile mein `npm run typecheck`, `npm run lint` aur `npm test -- --runInBand`. Transaction rollback, 20 same-request retries, refresh/invite replay, scope/revocation aur review aggregation ke automated results save karo. Manual API checks ke liye local `baseUrl` ke saath [Postman collection](../../servoryx-api/postman/servoryx-foundation.postman_collection.json) use karo.

| Check | Record karo |
| --- | --- |
| PER-01 | Search/profile/catalogue ki 100 requests, 20 concurrent test users, kam az kam 95 successful responses 2 seconds ke andar. |
| PER-02 | Inquiry aur text message ki 100 requests, kam az kam 95 successful responses 3 seconds ke andar. Media upload ka time alag. |
| PER-03 | Demo analytics ki 20 screen requests, kam az kam 19 relevant display results 3 seconds ke andar. |
| PER-04 | 20 protected requests, role/scope decision correct aur har request 2 seconds ke andar. |
| USA-01/02/06 | Paanch first-time participants per relevant role se actual task times lo. Kam az kam 4/5 Customers inquiry 3 min mein start karein. Kam az kam 4/5 Owners branch 4 min aur service enable 2 min mein karein. Kam az kam 4/5 Owners help ke baghair invite/grant set karein aur Manager assigned branch identify kar sake. |

Performance ke saath device, DB dataset, build, network aur concurrency likho. [Chapter 2 acceptance criteria](../02-requirements-analysis.md#24-non-functional-requirements) · [Prompt 22](05-step-by-step-prompts.md#prompt-22--full-system-quality-and-measured-acceptance)

## 6. Result sheet

Har run ke liye date, commit, device/OS, app build aur provider config note karo. Har case ke liye `PASS`, `FAIL`, `BLOCKED` ya `NOT_RUN` enter karo. `FAIL` mein exact steps aur expected/actual behavior likho. `BLOCKED` mein missing dependency likho aur fix/setup ke baad wahi case repeat karo. Evidence mein passwords, tokens, private content ya signed URLs include na karo.

| Case | Device/OS · app · role | Result | Actual result / blocker | Screenshot, log excerpt ya bug ID |
| --- | --- | --- | --- | --- |
| QA-01 |  | NOT_RUN |  |  |

Core Android result, provider checks, iOS aur formal P22 results ki status report alag rakho. Saare required results record hone ke baad acceptance review karo. [Progress tracker](PROGRESS.md)
