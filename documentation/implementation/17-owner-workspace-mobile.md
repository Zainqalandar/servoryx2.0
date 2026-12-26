# Owner workspace on mobile

Open the COMPANY audience and sign in as an Owner. Overview reads the company
status and setup checklist from the P07 and P08 APIs. The **Owner operations and
verification** page in [Pen.dev](../design/servoryx-mobile-ui.pen) shows the form,
verification, scope and save states.

## Company and verification

- Create the company draft or edit its name, description, contact details,
  address and employee count. Use **Logo and cover** to stage replacements or
  remove saved images. Staged images attach when the profile save succeeds.
- Open **Verification and history**. Upload JPG, PNG, WebP or PDF evidence
  using the P06 picker, select 1–10 documents and submit. Earlier staged
  documents remain selectable on subsequent visits. Open a revision to read
  its submitted profile, evidence, status and reviewer note.
- A pending review locks edits and new submissions. For a correction, read the
  latest reviewer note, edit the company profile if required, and select new
  evidence or evidence attached to that correction revision. Repeating the
  same submission in the current form uses its original request UUID.
- Admin decisions for this phase use the [P07 Admin API](12-company-verification.md).
  Refresh verification status afterwards. An active and verified company
  unlocks the workspace. The API checks role, company and target on each call.

## Branches and catalogue

- Create one Plumbing and one Electrical business per company. Open a business
  to manage branches and the shared service catalogue. Scope labels show the
  current company, business and branch.
- Open **Edit business profile → Delete business**. The warning identifies the
  business and explains the impact on discovery, new inquiries and its type
  slot. Confirm to deactivate it, or cancel to return to the form. A successful
  deletion returns to the workspace with **Inactive business** status. Existing
  conversations and the Plumbing or Electrical slot are retained.
- Tap any row above **Add branch** to open its [branch profile](../design/branch-profile/plan.md).
  **Working hours** shows the week in the branch time zone. **Location & contact**
  shows the saved pin, address, phone and coverage. **Feedback** opens the
  branch's ratings and reviews. Select **Report** on a review to submit a
  reason. The confirmation links to **Your reports**.
- **Add branch** and **Edit** share a draft across **Details**, **Location**
  and **Hours**. Enter the address and phone number, then choose a Pakistani
  city and coverage areas. Confirming a city change clears the draft's areas
  and pin. New branches default to PK, PKR and Asia/Karachi.
- Open **Set pin on map**, zoom to the address, tap it and choose **Use this
  pin**. The MapLibre/OpenFreeMap picker starts at the selected city's centre
  or the saved pin and requires no Google Maps key or location permission.
  **Enter coordinates** is available from the form if the map is unavailable.
- Open a weekday and turn on its **Open** switch. A new open day starts at
  09:00–17:00. Adjust the times in 24-hour format and add up to three
  intervals. Use **Closes the next day** for an overnight interval. **Apply
  hours** updates the draft. **Save branch** or **Save changes** submits
  the whole form. Back offers to discard unsaved changes.
- City search uses `GET /api/v1/public/explore/cities?q=...`. Branch setup
  uses `GET /api/v1/public/branch-coverage-areas?cityKey=karachi&q=clifton`.
  Its areas are available before the first branch is created. The bundled
  directory uses populated sections and selected postal names from GeoNames
  under CC BY 4.0. Areas are grouped by proximity to supported city centres
  and are approximate. The city's own name is also available as a coverage
  label where neighbourhood detail is limited.
  [GeoNames data and licence](https://www.geonames.org/export/)
- On an older API that returns `404 NOT_FOUND` for branch coverage, the
  Company app uses the selected city's published areas from the existing Explore
  endpoint. New branch requests also send PK and PKR automatically so they can
  save on that API version.
- Add a catalogue service with a P06 business-scoped image and a base price.
  Category is optional. The editor lists active categories for that business
  type and preserves an existing selection until changed.
- Open **Services & prices**. **Configured** lists existing branch services.
  **Catalogue** shows business services with their base prices. Choose a
  service to compare its current and proposed prices. **Reset to catalogue
  price** stages removal of an override. **Save changes** applies the change
  to this branch. An enabled service needs a compatible price in the branch
  currency. A zero price is valid.
- Owners can open **Edit → Details → Deactivate branch**. Confirming takes
  the branch out of discovery and stops new inquiries. Existing conversations
  remain available to authorized participants. Failed saves retain the draft.

The API paths and Postman examples are in the
[company verification](12-company-verification.md) and
[catalogue](13-owner-catalogue.md) runbooks. Upload provider setup and optional
map configuration are covered in [P06 media](11-media.md) and
[P11 maps](16-customer-discovery-mobile.md).

Run the cross-module integration against a disposable replica set from
`servoryx-api`.

```bash
./node_modules/.bin/tsx --test tests/owner-workspace.test.ts
```

It sends real HTTP requests with separate Owner and Admin sessions.
Image and PDF uploads use the real multipart and content validators with a
fixture storage adapter. The journey finishes by reading the enabled service
from the public discovery API. See [progress](PROGRESS.md) for device and
platform results.
