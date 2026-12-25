import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { PDFDocument } from "pdf-lib";
import sharp from "sharp";
import request from "supertest";
import { catalogueRoutes } from "../src/modules/catalogues/routes";
import { createCatalogueService } from "../src/modules/catalogues/service";
import { discoveryRoutes } from "../src/modules/discovery/routes";
import { createDiscoveryService } from "../src/modules/discovery/service";
import { verificationFixture, fixtureProfile } from "./database/companies";
import { hours } from "./database/records";

test("Owner workspace progresses from draft and Admin correction to a publicly enabled branch service", async () => {
  const f = await verificationFixture();
  try {
    f.routes.use(
      catalogueRoutes(
        createCatalogueService(f.db.connection, f.db.models, f.media),
        f.auth.authenticate
      )
    );
    f.routes.use(discoveryRoutes(createDiscoveryService(f.db.models)));
    const owner = await f.account("workspace-owner");
    const api = request(f.app);
    const auth = owner.headers;
    const company = "/api/v1/owner/company";
    const revisions = company + "/verification-submissions";
    const businesses = "/api/v1/owner/businesses";
    const sample = await PDFDocument.create();
    sample.addPage();
    const pdf = Buffer.from(await sample.save());
    const png = await sharp({
      create: { width: 4, height: 4, channels: 3, background: "#123456" },
    })
      .png()
      .toBuffer();
    const upload = (purpose: string) =>
      api
        .post("/api/v1/media")
        .set(auth)
        .field("purpose", purpose)
        .field("requestKey", randomUUID());
    const document = (name: string) =>
      upload("VERIFICATION_DOCUMENT").attach("file", pdf, name).expect(201);
    const decide = (
      id: string,
      action: "APPROVE" | "REQUEST_CORRECTION",
      note: string
    ) =>
      api
        .post("/api/v1/admin/verification-submissions/" + id + "/decision")
        .set(f.admin.headers)
        .send({ expectedStatus: "PENDING_REVIEW", action, note })
        .expect(200);

    await api.get(company).set(auth).expect(404);
    const logo = await upload("COMPANY_LOGO")
      .attach("file", png, "logo.png")
      .expect(201);
    const first = await document("registration.pdf");
    const draft = await api
      .post(company)
      .set(auth)
      .send({
        ...fixtureProfile,
        employeeCount: 0,
        logoAssetId: logo.body.data.ref.assetId,
      })
      .expect(201);
    assert.equal(draft.body.data.verificationStatus, "DRAFT");
    assert.equal(draft.body.data.employeeCount, 0);
    assert.equal(draft.body.data.logo.assetId, logo.body.data.ref.assetId);

    const submitted = await api
      .post(revisions)
      .set(auth)
      .send({
        requestKey: randomUUID(),
        documentAssetIds: [first.body.data.ref.assetId],
      })
      .expect(201);
    const firstId = submitted.body.data.id as string;
    await api.get(businesses).set(auth).expect(403);
    await api.patch(company).set(auth).send({ employeeCount: 12 }).expect(409);
    await decide(
      firstId,
      "REQUEST_CORRECTION",
      "Add the current registration evidence."
    );
    const original = await api
      .get(revisions + "/" + firstId)
      .set(auth)
      .expect(200);
    assert.equal(original.body.data.status, "CORRECTION_REQUIRED");
    assert.equal(original.body.data.profile.employeeCount, 0);
    await api.patch(company).set(auth).send({ employeeCount: 12 }).expect(200);
    const extra = await document("current-registration.pdf");
    const correctedInput = {
      requestKey: randomUUID(),
      previousSubmissionId: firstId,
      documentAssetIds: [
        first.body.data.ref.assetId,
        extra.body.data.ref.assetId,
      ],
    };
    const corrected = await api
      .post(revisions)
      .set(auth)
      .send(correctedInput)
      .expect(201);
    assert.equal(corrected.body.data.revision, 2);
    assert.equal(corrected.body.data.profile.employeeCount, 12);
    const replay = await api
      .post(revisions)
      .set(auth)
      .send(correctedInput)
      .expect(200);
    assert.equal(replay.body.data.id, corrected.body.data.id);
    await decide(
      corrected.body.data.id,
      "APPROVE",
      "Approved by the fixture reviewer."
    );
    const verified = await api.get(company).set(auth).expect(200);
    assert.equal(verified.body.data.verificationStatus, "VERIFIED");
    assert.equal(verified.body.data.discoverable, true);

    const business = await api
      .post(businesses)
      .set(auth)
      .send({
        type: "PLUMBING",
        name: "Workspace Plumbing",
        description: "Fixture plumbing support.",
      })
      .expect(201);
    const businessId = business.body.data.id as string;
    const businessPath = businesses + "/" + businessId;
    const branch = await api
      .post(businessPath + "/branches")
      .set(auth)
      .send({
        name: "Workspace Branch",
        address: "16 Test Road",
        contactPhone: "+92211234567",
        city: "Karachi",
        serviceAreas: ["Clifton"],
        location: { latitude: 24.86, longitude: 67.01 },
        timezone: "Asia/Karachi",
        workingHours: hours(),
      })
      .expect(201);
    assert.equal(branch.body.data.countryCode, "PK");
    assert.equal(branch.body.data.priceCurrencyCode, "PKR");
    await api
      .patch(businessPath + "/branches/" + branch.body.data.id)
      .set(auth)
      .send({
        serviceAreas: ["Clifton", "Garden"],
      })
      .expect(200);
    const image = await upload("SERVICE_IMAGE")
      .field("businessId", businessId)
      .attach("file", png, "fixture.png")
      .expect(201);
    const service = await api
      .post(businessPath + "/services")
      .set(auth)
      .send({
        name: "Pipe inspection",
        description: "Fixture inspection service.",
        basePrice: { currencyCode: "PKR", amount: "45.00" },
        imageAssetId: image.body.data.ref.assetId,
      })
      .expect(201);
    const link =
      businessPath +
      "/branches/" +
      branch.body.data.id +
      "/services/" +
      service.body.data.id;
    await api.get(link).set(auth).expect(404);
    const enabled = await api
      .put(link)
      .set(auth)
      .send({
        enabled: true,
        overridePrice: { currencyCode: "PKR", amount: "0.00" },
      })
      .expect(201);
    assert.equal(enabled.body.data.available, true);
    assert.equal(enabled.body.data.effectivePrice.amount, "0.00");
    assert.equal(enabled.body.data.priceSource, "OVERRIDE");
    const reset = await api
      .put(link)
      .set(auth)
      .send({ enabled: true, overridePrice: null })
      .expect(200);
    assert.equal(reset.body.data.overridePrice, null);
    assert.deepEqual(reset.body.data.effectivePrice, {
      currencyCode: "PKR",
      amount: "45.00",
    });
    assert.equal(reset.body.data.priceSource, "BASE");
    const listing = await api
      .get(
        "/api/v1/public/branches/" +
          branch.body.data.id +
          "/services/" +
          service.body.data.id
      )
      .expect(200);
    assert.equal(listing.body.data.branchServiceId, enabled.body.data.id);
    assert.deepEqual(
      listing.body.data.effectivePrice,
      reset.body.data.effectivePrice
    );
  } finally {
    await f.db.close();
  }
});
