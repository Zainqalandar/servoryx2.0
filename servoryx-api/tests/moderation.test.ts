import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import { createHash } from 'node:crypto';
import { createAdminRecords } from '../src/modules/moderation/records';
import { createReports } from '../src/modules/moderation/reports';
import { moderationRoutes } from '../src/modules/moderation/routes';
import { discoveryRoutes } from '../src/modules/discovery/routes';
import { createDiscoveryService } from '../src/modules/discovery/service';
import { createInquiryService } from '../src/modules/inquiries/service';
import { inquiryRoutes } from '../src/modules/inquiries/routes';
import { verificationFixture } from './database/companies';
import { graph } from './database/records';
import { hashPassword } from '../src/modules/auth/password';

const root = '/api/v1';
const reports = root + '/reports';
const adminPath = root + '/admin';
const recordPath = adminPath + '/records';
const documentPath = adminPath + '/verification-submissions';
const adminReports = adminPath + '/reports';

describe('P21 Admin decisions, reporting and bounded private evidence', () => {
  let f: Awaited<ReturnType<typeof verificationFixture>>;
  let customer: Awaited<ReturnType<typeof f.account>>;
  let other: typeof customer;
  let secondAdmin: typeof customer;
  const revoked: [string | null, string | null][] = [];
  const password = randomUUID();

  before(async () => {
    f = await verificationFixture();
    customer = await f.account('p21-customer', 'CUSTOMER');
    other = await f.account('p21-other', 'CUSTOMER');
    secondAdmin = await f.account('p21-auditor', 'ADMIN');
    const { connection, models } = f.db;
    const records = createAdminRecords(
      connection,
      models,
      (account, company) => {
        revoked.push([account, company]);
      },
    );
    const cases = createReports(connection, models, records, f.media);
    f.routes.use(
      moderationRoutes(
        records,
        cases,
        f.companies,
        f.media,
        f.auth.authenticate,
      ),
    );
    f.routes.use(discoveryRoutes(createDiscoveryService(models)));
    f.routes.use(
      inquiryRoutes(
        createInquiryService(connection, models, f.media),
        f.auth.authenticate,
      ),
    );
  });
  after(async () => f?.db.close());

  function submit(
    account: typeof customer,
    targetType: string,
    targetId: string,
    extra = {},
  ) {
    return request(f.app)
      .post(reports)
      .set(account.headers)
      .send({
        targetId,
        targetType,
        requestKey: randomUUID(),
        reason: 'Fixture report',
        ...extra,
      });
  }

  function decide(account: typeof customer, path: string, data: object) {
    return request(f.app)
      .post(path + '/decision')
      .set(account.headers)
      .send(data);
  }

  test('gates Admin records and verification tickets, then saves exactly one concurrent verification decision', async () => {
    const path = documentPath + '/' + f.pending.submissionId;
    const asset = '/evidence/' + f.pending.document.assetId + '/access';
    await request(f.app)
      .get(adminPath + '/overview')
      .expect(401);
    await request(f.app)
      .get(adminPath + '/overview')
      .set(customer.headers)
      .expect(403);
    const overview = await request(f.app)
      .get(adminPath + '/overview')
      .set(f.admin.headers)
      .expect(200);
    assert.deepEqual(overview.body.data, {
      pendingVerification: 1,
      openReports: 0,
      supportedTypes: ['PLUMBING', 'ELECTRICAL'],
    });
    await request(f.app)
      .post(path + asset)
      .set(f.pending.owner.headers)
      .expect(403);
    await request(f.app)
      .post(documentPath + '/' + f.verified.submissionId + asset)
      .set(f.admin.headers)
      .expect(404);
    const ticket = await request(f.app)
      .post(path + asset)
      .set(f.admin.headers)
      .expect(200);
    assert.equal(ticket.body.data.mimeType, 'application/pdf');
    assert.ok(Date.parse(ticket.body.data.expiresAt) > Date.now());
    const decisions = await Promise.all([
      decide(f.admin, path, {
        expectedStatus: 'PENDING_REVIEW',
        action: 'APPROVE',
        note: 'Synthetic evidence reviewed.',
      }),
      decide(secondAdmin, path, {
        expectedStatus: 'PENDING_REVIEW',
        action: 'REQUEST_CORRECTION',
        note: 'Provide current proof.',
      }),
    ]);
    assert.deepEqual(decisions.map(result => result.status).sort(), [200, 409]);
    assert.equal(
      await f.db.models.auditLogs.countDocuments({
        targetId: f.pending.submissionId,
        action: 'COMPANY_DECIDED',
      }),
      1,
    );
  });

  async function adoptCustomer(g: Awaited<ReturnType<typeof graph>>) {
    return f.db.models.inquiries.create({
      ...g.inquiryInput(),
      customerId: customer.actor._id,
    });
  }
  async function chatImage(
    inquiry: Awaited<ReturnType<typeof adoptCustomer>>,
    label: string,
  ) {
    const asset = await f.db.models.mediaAssets.create({
      assetId: randomUUID(),
      purpose: 'CHAT_IMAGE',
      resourceType: 'image',
      visibility: 'RESTRICTED',
      uploaderId: customer.actor._id,
      companyId: inquiry.companyId,
      inquiryId: inquiry._id,
      providerPublicId:
        'servoryx_' +
        createHash('sha256').update(label).digest('hex').slice(0, 32),
      uploadKey: randomUUID(),
      fingerprint: 'a'.repeat(64),
      bytes: 120,
      mimeType: 'image/webp',
    });
    const saved = await request(f.app)
      .post(root + '/inquiries/' + inquiry.id + '/messages')
      .set(customer.headers)
      .send({
        requestKey: randomUUID(),
        kind: 'IMAGE',
        body: label,
        attachmentAssetIds: [asset.assetId],
      })
      .expect(201);
    return { asset, id: saved.body.data.id as string };
  }

  test('only participants with current scope can report and only the case reveals its exact message and attachment', async () => {
    const g = await graph(f.db.models);
    const inquiry = await adoptCustomer(g);
    const reported = await chatImage(inquiry, 'Fixture subject evidence');
    const adjacent = await chatImage(
      inquiry,
      'Fixture unrelated adjacent message',
    );
    const manager = await f.account('p21-manager', 'MANAGER');
    const membership = await f.db.models.companyMemberships.create({
      companyId: g.company._id,
      accountId: manager.actor._id,
    });
    const grant = await f.db.models.accessGrants.create({
      membershipId: membership._id,
      scope: 'BRANCH',
      targetId: g.branch._id,
      actions: ['BRANCH_READ'],
    });
    await submit(other, 'MESSAGE', reported.id).expect(404);
    await submit(manager, 'MESSAGE', reported.id).expect(404);
    grant.actions = ['INQUIRY_READ'];
    await grant.save();
    await submit(manager, 'MESSAGE', reported.id).expect(201);
    grant.active = false;
    await grant.save();
    await submit(manager, 'MESSAGE', adjacent.id).expect(404);

    const requestKey = randomUUID();
    const attempts = await Promise.all(
      Array.from({ length: 6 }, () =>
        submit(customer, 'MESSAGE', reported.id, { requestKey }),
      ),
    );
    assert.equal(attempts.filter(result => result.status === 201).length, 1);
    assert.equal(attempts.filter(result => result.status === 200).length, 5);
    const id = attempts[0]!.body.data.id;
    assert.ok(attempts.every(result => result.body.data.id === id));
    await submit(customer, 'MESSAGE', reported.id, {
      requestKey,
      reason: 'Changed input',
    }).expect(409);
    await submit(customer, 'MESSAGE', reported.id, {
      evidenceMessageIds: [adjacent.id],
    }).expect(400);
    const otherReports = await request(f.app)
      .get(reports)
      .set(other.headers)
      .expect(200);
    assert.deepEqual(otherReports.body.data.items, []);

    const path = adminReports + '/' + id;
    const href = (assetId: string) => path + '/evidence/' + assetId + '/access';
    await request(f.app).get(path).set(customer.headers).expect(403);
    const beforeReview = await request(f.app)
      .get(path)
      .set(f.admin.headers)
      .expect(200);
    assert.equal(beforeReview.body.data.evidence, null);
    await request(f.app)
      .post(href(reported.asset.assetId))
      .set(f.admin.headers)
      .expect(404);
    const started = await decide(f.admin, path, {
      action: 'START',
      expectedStatus: 'OPEN',
      note: 'Review restricted evidence.',
    }).expect(200);
    assert.equal(started.body.data.evidence.id, reported.id);
    assert.equal(JSON.stringify(started.body).includes(adjacent.id), false);
    assert.equal(
      JSON.stringify(started.body).includes('adjacent message'),
      false,
    );
    await request(f.app)
      .post(href(reported.asset.assetId))
      .set(f.admin.headers)
      .expect(200);
    await request(f.app)
      .post(href(adjacent.asset.assetId))
      .set(f.admin.headers)
      .expect(404);
    await request(f.app)
      .post(href(reported.asset.assetId))
      .set(customer.headers)
      .expect(403);
    await request(f.app)
      .post(root + '/media/' + reported.asset.assetId + '/access')
      .set(f.admin.headers)
      .expect(404);
    await request(f.app)
      .get(root + '/inquiries/' + inquiry.id + '/messages')
      .set(f.admin.headers)
      .expect(404);
    const resolved = await decide(secondAdmin, path, {
      action: 'RESOLVE',
      expectedStatus: 'UNDER_REVIEW',
      note: 'Case evaluated.',
    }).expect(200);
    assert.equal(resolved.body.data.evidence, null);
    assert.equal(resolved.body.data.audit.length, 2);
    assert.equal(resolved.body.data.status, 'RESOLVED');
    await request(f.app)
      .post(href(reported.asset.assetId))
      .set(f.admin.headers)
      .expect(404);
    const own = await request(f.app)
      .get(reports)
      .set(customer.headers)
      .expect(200);
    assert.equal(own.body.data.items[0].status, 'RESOLVED');
    assert.equal('decision' in own.body.data.items[0], false);
  });

  test('atomically decides competing review cases and removes moderated stars from public aggregates', async () => {
    const g = await graph(f.db.models);
    const inquiry = await adoptCustomer(g);
    const review = await f.db.models.reviews.create({
      inquiryId: inquiry._id,
      stars: 5,
      text: 'Fixture review',
    });
    const branch = root + '/public/branches/' + g.branch.id;
    assert.deepEqual(
      (await request(f.app).get(branch).expect(200)).body.data.rating,
      { average: 5, count: 1 },
    );
    const creation = await submit(other, 'REVIEW', review.id).expect(201);
    const path = adminReports + '/' + creation.body.data.id;
    await decide(f.admin, path, {
      action: 'START',
      expectedStatus: 'OPEN',
      note: 'Inspect public review.',
    }).expect(200);
    await decide(f.admin, path, {
      action: 'RESOLVE',
      expectedStatus: 'UNDER_REVIEW',
      note: 'Stale state.',
      moderation: { expectedState: 'HIDDEN', state: 'REMOVED' },
    }).expect(409);
    const [a, b] = await Promise.all(
      [f.admin, secondAdmin].map(admin =>
        decide(admin, path, {
          action: 'RESOLVE',
          expectedStatus: 'UNDER_REVIEW',
          note: 'Review moderated.',
          moderation: {
            expectedState: 'VISIBLE',
            state: admin === f.admin ? 'HIDDEN' : 'REMOVED',
          },
        }),
      ),
    );
    assert.ok(a && b);
    assert.deepEqual([a.status, b.status].sort(), [200, 409]);
    assert.deepEqual(
      (await request(f.app).get(branch).expect(200)).body.data.rating,
      { average: null, count: 0 },
    );
    const detail = await request(f.app)
      .get(path)
      .set(f.admin.headers)
      .expect(200);
    assert.equal(detail.body.data.status, 'RESOLVED');
    assert.ok(
      ['HIDDEN', 'REMOVED'].includes(detail.body.data.resultingTargetState),
    );
    assert.equal(detail.body.data.audit.length, 2);
    assert.equal(
      await f.db.models.auditLogs.countDocuments({
        targetId: review._id,
        action: 'CONTENT_MODERATED',
      }),
      1,
    );
  });

  test('Admin profiles include disabled branches, scoped links and public images only', async () => {
    const g = await graph(f.db.models);
    const otherCompany = await graph(f.db.models);
    const get = (kind: string, id: string) =>
      request(f.app).get(recordPath + '/' + kind + '/' + id).set(f.admin.headers).expect(200);
    g.branch.active = false;
    await g.branch.save();
    const company = (await get('COMPANY', g.company.id)).body.data.details;
    assert.equal(company.ownerName, g.owner.name);
    assert.deepEqual(company.businesses, [
      { id: g.business.id, type: 'PLUMBING', name: g.business.name, active: true },
    ]);
    const business = (await get('BUSINESS', g.business.id)).body.data.details;
    assert.deepEqual(business.catalogue, { services: 1, products: 0 });
    const page = await request(f.app).get(recordPath + '/BRANCH')
      .query({ parentId: g.business.id }).set(f.admin.headers).expect(200);
    assert.equal(page.body.data.total, 1);
    assert.equal(page.body.data.items[0].state, 'DISABLED');
    assert.deepEqual(page.body.data.items[0].coordinates, { latitude: 24.86, longitude: 67.01 });
    const detail = (await get('SERVICE', g.service.id)).body.data.details;
    assert.equal(detail.companyName, g.company.name);
    assert.equal(detail.businessName, g.business.name);
    assert.deepEqual(detail.image, g.image);
    await request(f.app).get(recordPath + '/SERVICE/' + g.service.id)
      .set(customer.headers).expect(403);
    // Simulate a malformed legacy reference without bypassing the API under test.
    await f.db.models.services.collection.updateOne({ _id: g.service._id }, {
      $set: { 'image.visibility': 'RESTRICTED', businessId: otherCompany.business._id },
    });
    const malformed = (await get('SERVICE', g.service.id)).body.data.details;
    assert.equal(malformed.image, null);
    assert.equal(malformed.businessName, null);
  });

  test('blocks sessions and public Owner eligibility, preserves verification, and guards category types', async () => {
    const g = await graph(f.db.models);
    g.owner.credentialHash = await hashPassword(password);
    await g.owner.save();
    const login = await f.auth.login({
      email: g.owner.normalizedEmail,
      password,
      audience: 'COMPANY',
    });
    const token = { Authorization: 'Bearer ' + login.accessToken };
    const account = recordPath + '/ACCOUNT/' + g.owner.id;
    const branch = root + '/public/branches/' + g.branch.id;
    const record = await request(f.app)
      .get(account)
      .set(f.admin.headers)
      .expect(200);
    assert.equal(record.body.data.email, g.owner.normalizedEmail);
    assert.equal(JSON.stringify(record.body).includes('credentialHash'), false);
    await request(f.app).get(account).set(customer.headers).expect(403);
    await request(f.app).get(branch).expect(200);
    await decide(f.admin, account, {
      expectedState: 'ACTIVE',
      state: 'BLOCKED',
      note: 'Fixture policy decision.',
    }).expect(200);
    assert.deepEqual(revoked.at(-1), [g.owner.id, g.company.id]);
    await assert.rejects(f.auth.authenticate(token.Authorization), {
      status: 403,
      code: 'ACCOUNT_BLOCKED',
    });
    await request(f.app).get(branch).expect(404);
    await decide(f.admin, account, {
      expectedState: 'BLOCKED',
      state: 'ACTIVE',
      note: 'Account cleared.',
    }).expect(200);
    await assert.rejects(f.auth.authenticate(token.Authorization), {
      status: 401,
    });
    await request(f.app).get(branch).expect(404);
    await decide(f.admin, recordPath + '/COMPANY/' + g.company.id, {
      expectedState: 'DISABLED',
      state: 'ACTIVE',
      note: 'Company cleared.',
    }).expect(200);
    await request(f.app).get(branch).expect(200);
    await decide(f.admin, recordPath + '/ACCOUNT/' + secondAdmin.actor.id, {
      expectedState: 'ACTIVE',
      state: 'BLOCKED',
      note: 'Forbidden role change.',
    }).expect(403);
    const adminVersion = await f.db.models.accounts
      .findById(secondAdmin.actor.id)
      .orFail();
    adminVersion.status = 'BLOCKED';
    await adminVersion.save();
    await request(f.app)
      .get(adminPath + '/overview')
      .set(secondAdmin.headers)
      .expect(403);

    const categoryPath = adminPath + '/service-categories';
    await request(f.app)
      .post(categoryPath)
      .set(f.admin.headers)
      .send({ name: 'Other', businessType: 'ROOFING' })
      .expect(400);
    const category = await request(f.app)
      .post(categoryPath)
      .set(f.admin.headers)
      .send({
        name: 'Fixture category',
        businessType: 'PLUMBING',
      })
      .expect(201);
    const categoryId = category.body.data.id;
    await request(f.app)
      .post(categoryPath)
      .set(f.admin.headers)
      .send({
        name: ' FIXTURE CATEGORY ',
        businessType: 'PLUMBING',
      })
      .expect(409);
    await request(f.app)
      .patch(categoryPath + '/' + categoryId)
      .set(f.admin.headers)
      .send({
        name: 'New name',
        expectedName: 'Wrong name',
        note: 'Rename.',
      })
      .expect(409);
    const renamed = await request(f.app)
      .patch(categoryPath + '/' + categoryId)
      .set(f.admin.headers)
      .send({
        name: 'New name',
        expectedName: 'Fixture category',
        note: 'Clarify category name.',
      })
      .expect(200);
    assert.equal(renamed.body.data.businessType, 'PLUMBING');
    assert.equal(renamed.body.data.audit.length, 2);
    await decide(f.admin, recordPath + '/CATEGORY/' + categoryId, {
      expectedState: 'ACTIVE',
      state: 'DISABLED',
      note: 'Retire category.',
    }).expect(200);
  });

  test('returns an exact Admin record total across pages and within the requested parent', async () => {
    const { models } = f.db;
    await models.serviceCategories.create({
      name: 'Additional count fixture',
      businessType: 'ELECTRICAL',
    });
    await models.serviceCategories.create({
      name: 'Second count fixture',
      businessType: 'PLUMBING',
    });
    const expected = await models.serviceCategories.countDocuments();
    const categoryList = recordPath + '/CATEGORY';
    await request(f.app).get(categoryList).set(customer.headers).expect(403);
    const first = await request(f.app)
      .get(categoryList)
      .set(f.admin.headers)
      .query({ limit: 1 })
      .expect(200);
    assert.equal(first.body.data.items.length, 1);
    assert.equal(first.body.data.total, expected);
    assert.ok(first.body.data.page.nextCursor);
    const second = await request(f.app)
      .get(categoryList)
      .set(f.admin.headers)
      .query({ limit: 1, cursor: first.body.data.page.nextCursor })
      .expect(200);
    assert.equal(second.body.data.total, expected);
    assert.notEqual(first.body.data.items[0].id, second.body.data.items[0].id);

    const seeded = await graph(models);
    const serviceList = recordPath + '/SERVICE';
    const scoped = await request(f.app)
      .get(serviceList)
      .set(f.admin.headers)
      .query({ parentId: seeded.business.id, q: seeded.service.name })
      .expect(200);
    assert.equal(scoped.body.data.total, 1);
    assert.equal(scoped.body.data.items[0].id, seeded.service.id);
    const empty = await request(f.app)
      .get(serviceList)
      .set(f.admin.headers)
      .query({ parentId: seeded.company.id })
      .expect(200);
    assert.deepEqual(empty.body.data.items, []);
    assert.equal(empty.body.data.total, 0);
  });

  test('searches the selected record type and binds pagination to the search term', async () => {
    const account = await request(f.app)
      .get(recordPath + '/ACCOUNT')
      .set(f.admin.headers)
      .query({ q: '  P21-CUSTOMER@EXAMPLE.TEST  ' })
      .expect(200);
    assert.equal(account.body.data.total, 1);
    assert.equal(account.body.data.items[0].id, customer.actor.id);

    await f.db.models.serviceCategories.create([
      { name: 'Search [special] plumbing', businessType: 'PLUMBING' },
      { name: 'Search [special] electrical', businessType: 'ELECTRICAL' },
      { name: 'Other search example', businessType: 'PLUMBING' },
    ]);
    const categories = () =>
      request(f.app).get(recordPath + '/CATEGORY').set(f.admin.headers);
    const first = await categories()
      .query({ q: '[special]', limit: 1 })
      .expect(200);
    assert.equal(first.body.data.total, 2);
    assert.equal(first.body.data.items.length, 1);
    const cursor = first.body.data.page.nextCursor;
    assert.ok(cursor);
    const second = await categories()
      .query({ q: '[SPECIAL]', cursor, limit: 1 })
      .expect(200);
    assert.equal(second.body.data.total, 2);
    assert.match(second.body.data.items[0].name, /\[special\]/);
    await categories().query({ q: 'other', cursor, limit: 1 }).expect(400);
    await categories().query({ q: 'x'.repeat(161) }).expect(400);
  });
});
