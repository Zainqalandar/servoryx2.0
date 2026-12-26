import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Types } from 'mongoose';
import request from 'supertest';
import sharp from 'sharp';
import { createCatalogueService } from '../src/modules/catalogues/service';
import { catalogueRoutes } from '../src/modules/catalogues/routes';
import { discoveryRoutes } from '../src/modules/discovery/routes';
import { createDiscoveryService } from '../src/modules/discovery/service';
import { inquiryRoutes } from '../src/modules/inquiries/routes';
import { createInquiryService } from '../src/modules/inquiries/service';
import { createAdminRecords } from '../src/modules/moderation/records';
import { createReports } from '../src/modules/moderation/reports';
import { moderationRoutes } from '../src/modules/moderation/routes';
import { verificationFixture, fixtureProfile } from './database/companies';
import { fingerprint, hours } from './database/records';

const root = '/api/v1/owner/businesses';
const price = (amount: string, currencyCode = 'PKR') => ({
  amount,
  currencyCode,
});
const draftBranch = () => ({
  name: 'Central branch',
  address: 'Synthetic address',
  contactPhone: '+92 (21) 1234-567',
  countryCode: ' pk ',
  city: ' Karachi ',
  serviceAreas: [' North  Nazimabad ', 'Clifton'],
  location: { latitude: 24.86, longitude: 67.01 },
  timezone: 'Asia/Karachi',
  priceCurrencyCode: 'PKR',
  workingHours: hours(),
});
const businessFields = {
  name: 'Fixture business',
  description: 'Synthetic profile',
};

describe('owner catalogue APIs on an isolated replica set', () => {
  let f: Awaited<ReturnType<typeof verificationFixture>>;
  let plumbing: string;
  let electrical: string;
  let png: Buffer;

  before(async () => {
    f = await verificationFixture();
    f.routes.use(
      catalogueRoutes(
        createCatalogueService(f.db.connection, f.db.models, f.media),
        f.auth.authenticate,
      ),
    );
    const { connection, models } = f.db;
    const records = createAdminRecords(connection, models);
    f.routes.use(
      moderationRoutes(
        records,
        createReports(connection, models, records, f.media),
        f.companies,
        f.media,
        f.auth.authenticate,
      ),
    );
    f.routes.use(discoveryRoutes(createDiscoveryService(f.db.models)));
    f.routes.use(
      inquiryRoutes(
        createInquiryService(f.db.connection, f.db.models, f.media),
        f.auth.authenticate,
      ),
    );
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#102333' },
    })
      .png()
      .toBuffer();
    const post = await request(f.app)
      .post(root)
      .set(f.verified.owner.headers)
      .send({ ...businessFields, type: 'PLUMBING' })
      .expect(201);
    plumbing = post.body.data.id;
  });
  after(async () => f?.db.close());

  const branchPath = (businessId: string, id: string) =>
    `${root}/${businessId}/branches/${id}`;
  const servicePath = (businessId: string, id: string) =>
    `${root}/${businessId}/services/${id}`;
  const linkPath = (businessId: string, branchId: string, serviceId: string) =>
    branchPath(businessId, branchId) + '/services/' + serviceId;

  async function branch(businessId: string, changes: object = {}) {
    const post = await request(f.app)
      .post(`${root}/${businessId}/branches`)
      .set(f.verified.owner.headers)
      .send({ ...draftBranch(), ...changes })
      .expect(201);
    return post.body.data.id as string;
  }

  test('only Admin can delete an unused category, with one audit entry and no dangling assignments', async () => {
    const { models } = f.db;
    const category = await models.serviceCategories.create({
      name: 'Fixture temporary category',
      businessType: 'PLUMBING',
    });
    const url = '/api/v1/admin/service-categories/' + category.id;
    const remove = () => request(f.app).delete(url).set(f.admin.headers);
    await request(f.app).delete(url).expect(401);
    await request(f.app).delete(url).set(f.verified.owner.headers).expect(403);
    await remove().send({ name: 'Unknown field' }).expect(400);

    const serviceId = await service(plumbing, '1200.00', {
      categoryId: category.id,
    });
    const rejected = await remove().expect(409);
    assert.deepEqual(rejected.body.error.details, [
      { path: 'categoryId', code: 'category_in_use' },
    ]);
    const patch = (categoryId: string | null) =>
      request(f.app)
        .patch(servicePath(plumbing, serviceId))
        .set(f.verified.owner.headers)
        .send({ categoryId });
    await patch(null).expect(200);

    const [assignment, deletion] = await Promise.all([
      patch(category.id),
      remove(),
    ]);
    if (assignment.status === 200) {
      assert.equal(deletion.status, 409);
      assert.ok(await models.serviceCategories.exists({ _id: category.id }));
      await patch(null).expect(200);
    } else {
      assert.equal(assignment.status, 400);
      assert.equal(deletion.status, 204);
    }
    await Promise.all([remove().expect(204), remove().expect(204)]);
    await request(f.app)
      .get('/api/v1/admin/records/CATEGORY/' + category.id)
      .set(f.admin.headers)
      .expect(404);
    assert.equal(
      await models.auditLogs.countDocuments({
        targetId: category.id,
        targetType: 'CATEGORY',
        action: 'CATEGORY_DELETED',
        actorId: f.admin.actor.id,
      }),
      1,
    );
    assert.equal(await models.services.exists({ categoryId: category.id }), null);
    const recreated = await models.serviceCategories.create({
      name: category.name,
      businessType: category.businessType,
    });
    await request(f.app)
      .delete('/api/v1/admin/service-categories/' + recreated.id)
      .set(f.admin.headers)
      .expect(204);
    await request(f.app)
      .delete(servicePath(plumbing, serviceId))
      .set(f.verified.owner.headers)
      .expect(204);
  });

  async function stageImage(businessId: string) {
    const response = await request(f.app)
      .post('/api/v1/media')
      .set(f.verified.owner.headers)
      .field('purpose', 'SERVICE_IMAGE')
      .field('businessId', businessId)
      .field('requestKey', randomUUID())
      .attach('file', png, 'test.png')
      .expect(201);
    return response.body.data.ref.assetId as string;
  }

  async function service(
    businessId: string,
    amount = '1200.00',
    changes: object = {},
  ) {
    const imageAssetId = await stageImage(businessId);
    const response = await request(f.app)
      .post(`${root}/${businessId}/services`)
      .set(f.verified.owner.headers)
      .send({
        name: 'Fixture repair',
        description: 'Synthetic service',
        imageAssetId,
        basePrice: price(amount),
        ...changes,
      })
      .expect(201);
    return response.body.data.id as string;
  }

  test('allows one of each type and scopes business creation and listing to a verified owner', async () => {
    const valid = { ...businessFields, type: 'ELECTRICAL' };
    const create = () =>
      request(f.app).post(root).set(f.verified.owner.headers);
    await request(f.app).post(root).send(valid).expect(401);
    await request(f.app)
      .post(root)
      .set(f.pending.owner.headers)
      .send(valid)
      .expect(403);
    await create()
      .send({ ...valid, companyId: f.pending.companyId })
      .expect(400);
    await create()
      .send({ ...valid, type: 'HVAC' })
      .expect(400);
    const attempts = await Promise.all([
      create().send(valid),
      create().send(valid),
    ]);
    assert.deepEqual(
      attempts.map(response => response.status).sort(),
      [201, 409],
    );
    electrical = attempts.find(response => response.status === 201)!.body.data
      .id;
    assert.notEqual(electrical, plumbing);
    const patch = () =>
      request(f.app).patch(`${root}/${plumbing}`).set(f.verified.owner.headers);
    await patch().send({ type: 'ELECTRICAL' }).expect(400);
    await patch().send({ name: 'Plumbing branch network' }).expect(200);
    const list = await request(f.app)
      .get(root)
      .set(f.verified.owner.headers)
      .query({ limit: 1 })
      .expect(200);
    assert.equal(list.body.data.items[0].id, electrical);
    const next = await request(f.app)
      .get(root)
      .set(f.verified.owner.headers)
      .query({ limit: 1, cursor: list.body.data.page.nextCursor })
      .expect(200);
    assert.equal(next.body.data.items[0].id, plumbing);
    assert.equal(next.body.data.page.nextCursor, null);
  });

  test('normalizes branch details and rejects invalid locations, currencies, timezones and overlapping hours', async () => {
    const create = () =>
      request(f.app)
        .post(`${root}/${plumbing}/branches`)
        .set(f.verified.owner.headers);
    const hoursOverlap = hours();
    hoursOverlap[6]!.intervals.push({
      open: '21:00',
      close: '02:00',
      overnight: true,
    });
    hoursOverlap[0]!.intervals.push({
      open: '01:00',
      close: '04:00',
      overnight: false,
    });
    for (const bad of [
      { countryCode: 'PAK' },
      { serviceAreas: ['North A', ' north  a '] },
      { location: { latitude: 91, longitude: 67 } },
      { timezone: '+05:00' },
      { timezone: 'Nowhere/Invalid' },
      { workingHours: hours().slice(1) },
      { workingHours: hoursOverlap },
      { contactPhone: '000' },
      { priceCurrencyCode: 'INR' },
      { cityKey: 'client override' },
      { businessId: electrical },
    ])
      await create()
        .send({ ...draftBranch(), ...bad })
        .expect(400);
    const workingHours = hours();
    workingHours[6]!.intervals.push({
      open: '21:00',
      close: '02:00',
      overnight: true,
    });
    workingHours[0]!.intervals.push({
      open: '02:00',
      close: '04:00',
      overnight: false,
    });
    const record = await create()
      .send({ ...draftBranch(), workingHours: workingHours.reverse() })
      .expect(201);
    assert.equal(record.body.data.contactPhone, '+92211234567');
    assert.equal(record.body.data.countryCode, 'PK');
    assert.equal(record.body.data.city, 'Karachi');
    assert.equal(record.body.data.cityKey, 'karachi');
    assert.deepEqual(record.body.data.serviceAreaKeys, [
      'north nazimabad',
      'clifton',
    ]);
    assert.equal(record.body.data.workingHours[0].weekday, 0);
    assert.equal(record.body.data.workingHours[6].intervals[0].overnight, true);
    await request(f.app)
      .patch(branchPath(plumbing, record.body.data.id))
      .set(f.verified.owner.headers)
      .send({ serviceAreas: [' D.H.A. '], city: ' Lahore ' })
      .expect(200);
    const changed = await request(f.app)
      .get(branchPath(plumbing, record.body.data.id))
      .set(f.verified.owner.headers)
      .expect(200);
    assert.equal(changed.body.data.cityKey, 'lahore');
    assert.deepEqual(changed.body.data.serviceAreaKeys, ['d.h.a.']);
  });

  test('requires a staged image and resolves category, branch and service scope on the server', async () => {
    const eligible = await f.db.models.serviceCategories.create({
      name: 'Fixture pipe repair',
      businessType: 'PLUMBING',
    });
    const wrong = await f.db.models.serviceCategories.create({
      name: 'Fixture rewiring',
      businessType: 'ELECTRICAL',
    });
    const retired = await f.db.models.serviceCategories.create({
      name: 'Fixture retired',
      businessType: 'PLUMBING',
      active: false,
    });
    const staged = await stageImage(plumbing);
    const fields = {
      name: 'Pipe repair',
      description: 'Synthetic service',
      basePrice: price('0.00'),
      imageAssetId: staged,
    };
    const create = (id: string) =>
      request(f.app)
        .post(`${root}/${id}/services`)
        .set(f.verified.owner.headers);
    for (const categoryId of [
      wrong.id,
      retired.id,
      new Types.ObjectId().toString(),
    ])
      await create(plumbing)
        .send({ ...fields, categoryId })
        .expect(400);
    await create(electrical).send(fields).expect(400);
    for (const bad of [0, '0', '1.001', '-1.00'])
      await create(plumbing)
        .send({ ...fields, basePrice: { amount: bad, currencyCode: 'PKR' } })
        .expect(400);
    const made = await create(plumbing)
      .send({ ...fields, categoryId: eligible.id })
      .expect(201);
    assert.equal(made.body.data.basePrice.amount, '0.00');
    const saved = await f.db.models.services.findById(made.body.data.id);
    assert.ok(saved?.basePrice.amount instanceof Types.Decimal128);
    const media = await f.db.models.mediaAssets.findOne({ assetId: staged });
    assert.equal(String(media?.targetId), made.body.data.id);
    await create(plumbing).send(fields).expect(400);
    const categories = await request(f.app)
      .get(`${root}/${plumbing}/service-categories`)
      .set(f.verified.owner.headers)
      .expect(200);
    assert.deepEqual(
      categories.body.data.items.map((value: { id: string }) => value.id),
      [eligible.id],
    );
    const replacement = await stageImage(plumbing);
    const changed = await request(f.app)
      .patch(servicePath(plumbing, made.body.data.id))
      .set(f.verified.owner.headers)
      .send({ categoryId: null, imageAssetId: replacement })
      .expect(200);
    assert.equal(changed.body.data.categoryId, null);
    assert.equal(changed.body.data.image.assetId, replacement);
    await request(f.app)
      .get(servicePath(electrical, made.body.data.id))
      .set(f.verified.owner.headers)
      .expect(404);
    const electricalBranch = await branch(electrical);
    await request(f.app)
      .put(linkPath(electrical, electricalBranch, made.body.data.id))
      .set(f.verified.owner.headers)
      .send({ enabled: true })
      .expect(404);
    await request(f.app)
      .put(linkPath(plumbing, electricalBranch, made.body.data.id))
      .set(f.verified.owner.headers)
      .send({ enabled: true })
      .expect(404);
  });

  test('returns explicit base and override prices, protects currency edits, and preserves zero on reset', async () => {
    const serviceId = await service(plumbing, '0.00');
    const local = await branch(plumbing);
    const otherCurrency = await branch(plumbing, { priceCurrencyCode: 'USD' });
    const put = (id: string) =>
      request(f.app)
        .put(linkPath(plumbing, id, serviceId))
        .set(f.verified.owner.headers);
    const base = await put(local).send({ enabled: true }).expect(201);
    assert.equal(base.body.data.priceSource, 'BASE');
    assert.deepEqual(base.body.data.effectivePrice, price('0.00'));
    await put(otherCurrency).send({ enabled: true }).expect(400);
    await put(otherCurrency)
      .send({ enabled: true, overridePrice: price('0.00') })
      .expect(400);
    const override = await put(otherCurrency)
      .send({ enabled: true, overridePrice: price('0.00', 'USD') })
      .expect(201);
    assert.equal(override.body.data.priceSource, 'OVERRIDE');
    assert.deepEqual(override.body.data.effectivePrice, price('0.00', 'USD'));
    await put(otherCurrency)
      .send({ enabled: true, overridePrice: null })
      .expect(400);
    const retained = await put(otherCurrency)
      .send({ enabled: true })
      .expect(200);
    const page = await request(f.app)
      .get(branchPath(plumbing, otherCurrency) + '/services')
      .set(f.verified.owner.headers)
      .expect(200);
    assert.deepEqual(
      page.body.data.items.map((item: { id: string }) => item.id),
      [override.body.data.id],
    );
    assert.equal(retained.body.data.id, override.body.data.id);
    assert.equal(retained.body.data.overridePrice.amount, '0.00');
    await request(f.app)
      .patch(branchPath(plumbing, local))
      .set(f.verified.owner.headers)
      .send({ priceCurrencyCode: 'EUR' })
      .expect(400);
    await request(f.app)
      .patch(servicePath(plumbing, serviceId))
      .set(f.verified.owner.headers)
      .send({ basePrice: price('15.00', 'USD') })
      .expect(400);
    await put(local)
      .send({ enabled: true, overridePrice: price('14.20') })
      .expect(200);
    const reset = await put(local)
      .send({ enabled: true, overridePrice: null })
      .expect(200);
    assert.equal(reset.body.data.overridePrice, null);
    assert.deepEqual(reset.body.data.effectivePrice, price('0.00'));
    const disabled = await put(otherCurrency)
      .send({ enabled: false, overridePrice: null })
      .expect(200);
    assert.equal(disabled.body.data.available, false);
    assert.equal(disabled.body.data.effectivePrice, null);
  });

  test('serializes currency and price edits against concurrent enablement', async () => {
    const businessId = plumbing;
    const branchId = await branch(businessId);
    const serviceId = await service(businessId);
    const headers = f.verified.owner.headers;
    const enable = () =>
      request(f.app)
        .put(linkPath(businessId, branchId, serviceId))
        .set(headers)
        .send({ enabled: true });
    const states = await Promise.all([
      enable(),
      request(f.app)
        .patch(branchPath(businessId, branchId))
        .set(headers)
        .send({ priceCurrencyCode: 'USD' }),
    ]);
    assert.equal(states.filter(result => result.status < 300).length, 1);
    assert.ok(states.every(result => [200, 201, 400].includes(result.status)));
    const saved = await f.db.models.branches.findById(branchId);
    const link = await f.db.models.branchServices.findOne({
      branchId,
      serviceId,
    });
    assert.equal(Boolean(link?.enabled), saved?.priceCurrencyCode === 'PKR');

    const anotherBranch = await branch(businessId);
    const anotherService = await service(businessId);
    const prices = await Promise.all([
      request(f.app)
        .put(linkPath(businessId, anotherBranch, anotherService))
        .set(headers)
        .send({ enabled: true }),
      request(f.app)
        .patch(servicePath(businessId, anotherService))
        .set(headers)
        .send({ basePrice: price('1.00', 'EUR') }),
    ]);
    assert.equal(prices.filter(result => result.status < 300).length, 1);
    assert.ok(prices.every(result => [200, 201, 400].includes(result.status)));
  });

  test('deactivates branch and service without discarding prior inquiry context', async () => {
    const branchId = await branch(plumbing);
    const serviceId = await service(plumbing, '0.00');
    const headers = f.verified.owner.headers;
    const path = linkPath(plumbing, branchId, serviceId);
    const activeServiceId = await service(plumbing);
    const linked = await request(f.app)
      .put(path)
      .set(headers)
      .send({ enabled: true, overridePrice: price('0.00') })
      .expect(201);
    const customer = await f.account('catalogue-customer', 'CUSTOMER');
    const inquiryInput = {
      customerId: customer.actor._id,
      branchServiceId: linked.body.data.id,
      requestFingerprint: fingerprint,
    };
    const original = await f.db.models.inquiries.create({
      ...inquiryInput,
      requestKey: randomUUID(),
    });
    await request(f.app)
      .delete(servicePath(plumbing, serviceId))
      .set(headers)
      .expect(204);
    const option = await request(f.app).get(path).set(headers).expect(200);
    assert.equal(option.body.data.enabled, true);
    assert.equal(option.body.data.available, false);
    assert.equal(option.body.data.effectivePrice, null);
    await request(f.app)
      .put(path)
      .set(headers)
      .send({ enabled: true })
      .expect(409);
    await request(f.app)
      .patch(branchPath(plumbing, branchId))
      .set(headers)
      .send({ priceCurrencyCode: 'USD' })
      .expect(200);
    await request(f.app)
      .put(path)
      .set(headers)
      .send({ enabled: false })
      .expect(200);
    await request(f.app)
      .delete(branchPath(plumbing, branchId))
      .set(headers)
      .expect(204);
    await request(f.app)
      .put(linkPath(plumbing, branchId, activeServiceId))
      .set(headers)
      .send({ enabled: true, overridePrice: price('0.00', 'USD') })
      .expect(409);
    await request(f.app)
      .delete(branchPath(plumbing, branchId))
      .set(headers)
      .expect(204);
    await request(f.app)
      .patch(branchPath(plumbing, branchId))
      .set(headers)
      .send({ name: 'Reactivate' })
      .expect(409);
    await assert.rejects(
      f.db.models.inquiries.create({
        ...inquiryInput,
        requestKey: randomUUID(),
      }),
    );
    const history = (await f.db.models.inquiries.findById(original._id))!;
    assert.equal(history.offeringSnapshot.price.amount.toString(), '0.00');
    assert.equal(String(history.branchServiceId), linked.body.data.id);
    assert.ok(
      await f.db.models.services.exists({ _id: serviceId, active: false }),
    );
    assert.ok(
      await f.db.models.branches.exists({ _id: branchId, active: false }),
    );
  });

  test('hides other verified tenants and denies managers even with pre-existing grants', async () => {
    const other = await f.account('catalogue-other');
    const own = await f.companies.updateProfile(
      other.actor,
      fixtureProfile,
      true,
    );
    const document = await f.stage(other, 'catalogue-other-evidence');
    const submitted = await f.companies.submit(
      other.actor,
      { requestKey: randomUUID(), documentAssetIds: [document.assetId] },
      randomUUID(),
    );
    await f.companies.decide(
      f.admin.actor,
      submitted.data.id,
      {
        action: 'APPROVE',
        expectedStatus: 'PENDING_REVIEW',
        note: 'Fixture accepted.',
      },
      randomUUID(),
    );
    const list = await request(f.app).get(root).set(other.headers).expect(200);
    assert.deepEqual(list.body.data.items, []);
    await request(f.app)
      .get(`${root}/${plumbing}/services`)
      .set(other.headers)
      .expect(404);
    await request(f.app)
      .delete(`${root}/${plumbing}`)
      .set(other.headers)
      .expect(404);
    await request(f.app)
      .post(`${root}/${plumbing}/branches`)
      .set(other.headers)
      .send(draftBranch())
      .expect(404);
    assert.ok(
      await f.db.models.companies.exists({
        _id: own.id,
        verificationStatus: 'VERIFIED',
      }),
    );
    const manager = await f.account('catalogue-manager', 'MANAGER');
    const member = await f.db.models.companyMemberships.create({
      companyId: f.verified.companyId,
      accountId: manager.actor._id,
      status: 'ACTIVE',
    });
    await f.db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BUSINESS',
      targetId: plumbing,
      actions: ['BRANCH_READ', 'CATALOGUE_MANAGE'],
    });
    await request(f.app)
      .get(`${root}/${plumbing}/services`)
      .set(manager.headers)
      .expect(403);
    await request(f.app)
      .delete(`${root}/${plumbing}`)
      .set(manager.headers)
      .expect(403);
  });

  test('deactivates a business once, removes its public offerings and keeps its inquiry history', async () => {
    const branchId = await branch(plumbing);
    const serviceId = await service(plumbing);
    const owner = f.verified.owner;
    const customer = await f.account('business-closure-customer', 'CUSTOMER');
    const path = `${root}/${plumbing}`;
    const offering = linkPath(plumbing, branchId, serviceId);
    const linked = await request(f.app)
      .put(offering)
      .set(owner.headers)
      .send({ enabled: true })
      .expect(201);
    const inquiries = '/api/v1/inquiries';
    const start = (requestKey: string) =>
      request(f.app)
        .post(inquiries)
        .set(customer.headers)
        .send({
          branchServiceId: linked.body.data.id,
          requestKey,
          body: 'Please quote this service.',
        });
    const key = randomUUID();
    const accepted = (await start(key).expect(201)).body.data;
    const publicBranch = '/api/v1/public/branches/' + branchId;
    await request(f.app).get(publicBranch).expect(200);
    await request(f.app).delete(path).expect(401);
    await request(f.app)
      .delete(path)
      .set(owner.headers)
      .send({ companyId: f.pending.companyId })
      .expect(400);
    const deactivate = () => request(f.app).delete(path).set(owner.headers);
    await Promise.all([deactivate().expect(204), deactivate().expect(204)]);

    const archived = await request(f.app)
      .get(path)
      .set(owner.headers)
      .expect(200);
    assert.equal(archived.body.data.active, false);
    await request(f.app)
      .patch(path)
      .set(owner.headers)
      .send({ name: 'Inactive business edit' })
      .expect(409);
    await request(f.app)
      .post(root)
      .set(owner.headers)
      .send({ ...businessFields, type: 'PLUMBING' })
      .expect(409);
    const savedLink = await request(f.app)
      .get(offering)
      .set(owner.headers)
      .expect(200);
    assert.equal(savedLink.body.data.enabled, true);
    assert.equal(savedLink.body.data.available, false);
    await request(f.app).get(publicBranch).expect(404);
    await request(f.app).get(publicBranch + '/services').expect(404);
    await start(randomUUID()).expect(404);
    assert.deepEqual((await start(key).expect(200)).body.data, accepted);
    for (const account of [owner, customer]) {
      await request(f.app)
        .get(`${inquiries}/${accepted.inquiry.id}/messages`)
        .set(account.headers)
        .expect(200);
    }
  });
});
