import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Router } from 'express';
import request from 'supertest';
import { createAuthService } from '../src/modules/auth/service';
import { hashPassword } from '../src/modules/auth/password';
import { discoveryRoutes } from '../src/modules/discovery/routes';
import { createDiscoveryService } from '../src/modules/discovery/service';
import { reviewRoutes } from '../src/modules/reviews/routes';
import { createReviewService } from '../src/modules/reviews/service';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

const root = '/api/v1';
const item = (id: string) => root + '/inquiries/' + id + '/review';
const listing = (collection: string, id: string) =>
  root + '/public/' + collection + '/' + id;
const feedback = (scope: string, id: string) =>
  root + '/company/feedback/' + scope + '/' + id;
const payload = { stars: 4, text: '  The team clarified the options.  ' };
const password = randomUUID();
type Graph = Awaited<ReturnType<typeof graph>>;

describe('P18 inquiry reviews and feedback', () => {
  const routes = Router();
  const { app, config } = fixture(routes, { RATE_LIMIT_MAX: 1000 });
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let auth: ReturnType<typeof createAuthService>;
  let g: Graph;
  let other: Graph;
  let headers: Record<string, { Authorization: string }>;
  let second: Graph['branch'];

  before(async () => {
    db = await databaseFixture();
    g = await graph(db.models);
    other = await graph(db.models);
    auth = createAuthService(db.connection, db.models, config);
    routes.use(discoveryRoutes(createDiscoveryService(db.models)));
    routes.use(
      reviewRoutes(
        createReviewService(db.connection, db.models),
        auth.authenticate,
      ),
    );
    const hash = await hashPassword(password);
    headers = {};
    for (const [key, actor] of Object.entries({
      customer: g.customer,
      owner: g.owner,
      manager: g.manager,
      admin: g.admin,
      otherCustomer: other.customer,
      otherOwner: other.owner,
    })) {
      actor.credentialHash = hash;
      await actor.save();
      const session = await auth.login({
        email: actor.normalizedEmail,
        password,
        audience: actor.role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
      });
      headers[key] = { Authorization: 'Bearer ' + session.accessToken };
    }
  });
  after(async () => db?.close());

  function authorization(who: string) {
    const header = headers[who];
    assert.ok(header);
    return header;
  }
  const submit = (id: string, value: object, who = 'customer') =>
    request(app).post(item(id)).set(authorization(who)).send(value);
  const read = (path: string, who?: string) => {
    const call = request(app).get(path);
    return who ? call.set(authorization(who)) : call;
  };

  test('validates current Customer ownership and strict stars, text and scope input', async () => {
    const inquiry = await db.models.inquiries.create(g.inquiryInput());
    await request(app).post(item(inquiry.id)).send(payload).expect(401);
    await submit(inquiry.id, payload, 'owner').expect(403);
    await submit(inquiry.id, payload, 'admin').expect(403);
    await submit(inquiry.id, payload, 'otherCustomer').expect(404);
    await read(item(inquiry.id), 'otherCustomer').expect(404);
    for (const input of [
      { ...payload, stars: 0 },
      { ...payload, stars: 6 },
      { ...payload, stars: 2.5 },
      { ...payload, stars: '4' },
      { ...payload, text: '  ' },
      { ...payload, text: 'a'.repeat(3001) },
      { ...payload, companyId: other.company.id },
    ])
      await submit(inquiry.id, input).expect(400);
    const state = await read(item(inquiry.id), 'customer').expect(200);
    assert.deepEqual(state.body.data, { submitted: false, review: null });
    const blocked = await db.models.accounts.findById(g.customer._id).orFail();
    blocked.status = 'BLOCKED';
    await blocked.save();
    await submit(inquiry.id, payload).expect(403);
    blocked.status = 'ACTIVE';
    await blocked.save();
    const renewed = await auth.login({
      email: blocked.normalizedEmail,
      password,
      audience: 'CUSTOMER',
    });
    headers.customer = { Authorization: 'Bearer ' + renewed.accessToken };
  });

  test('concurrent retries create one review with matching result even after an offering is disabled', async () => {
    const inquiry = await db.models.inquiries.create(other.inquiryInput());
    other.offering.enabled = false;
    await other.offering.save();
    const responses = await Promise.all(
      Array.from({ length: 12 }, () =>
        submit(inquiry.id, payload, 'otherCustomer'),
      ),
    );
    const status = responses.map(result => result.status);
    assert.equal(status.filter(value => value === 201).length, 1);
    assert.equal(status.filter(value => value === 200).length, 11);
    const first = responses[0];
    assert.ok(first);
    const saved = first.body.data.review;
    assert.equal(saved.text, payload.text.trim());
    assert.deepEqual(Object.keys(saved).sort(), [
      'createdAt',
      'id',
      'stars',
      'text',
    ]);
    for (const result of responses)
      assert.deepEqual(result.body.data.review, saved);
    const row = await db.models.reviews
      .findOne({ inquiryId: inquiry._id })
      .orFail();
    for (const field of [
      'customerId',
      'companyId',
      'businessId',
      'branchId',
      'serviceId',
    ] as const)
      assert.equal(String(row[field]), String(inquiry[field]));
    await submit(inquiry.id, { ...payload, stars: 5 }, 'otherCustomer').expect(
      409,
    );
    await read(listing('branches', other.branch.id) + '/reviews').expect(404);
    row.moderationStatus = 'HIDDEN';
    await row.save();
    assert.deepEqual(
      (await read(item(inquiry.id), 'otherCustomer').expect(200)).body.data,
      { submitted: true, review: null },
    );
    assert.deepEqual(
      (await submit(inquiry.id, payload, 'otherCustomer').expect(200)).body
        .data,
      { submitted: true, review: null },
    );
  });

  test('groups individual visible reviews into 1.4 and binds public cursors to the listing', async () => {
    const publicCompany = listing('companies', g.company.id);
    const publicBusiness = listing('businesses', g.business.id);
    const publicFirst = listing('branches', g.branch.id);
    const empty = await read(publicCompany + '/reviews').expect(200);
    assert.deepEqual(empty.body.data.rating, { average: null, count: 0 });
    assert.deepEqual(empty.body.data.items, []);
    second = await db.models.branches.create({
      ...g.branchInput,
      name: 'Second branch',
    });
    const secondOffering = await db.models.branchServices.create({
      branchId: second._id,
      serviceId: g.service._id,
    });
    const single = await db.models.inquiries.create(g.inquiryInput());
    const result = await submit(single.id, {
      stars: 5,
      text: 'Clear response.',
    }).expect(201);
    const visibleTime = new Date('2026-12-14T04:00:00.000Z');
    for (let n = 0; n < 9; n++) {
      const inquiry = await db.models.inquiries.create({
        ...g.inquiryInput(),
        branchServiceId: secondOffering._id,
      });
      await db.models.reviews.create({
        inquiryId: inquiry._id,
        stars: 1,
        text: 'Slow response.',
        createdAt: visibleTime,
      });
    }
    const publicSecond = listing('branches', second.id);
    for (const path of [
      publicCompany,
      publicBusiness,
      publicFirst,
      publicSecond,
    ]) {
      const expected =
        path === publicFirst
          ? { average: 5, count: 1 }
          : path === publicSecond
          ? { average: 1, count: 9 }
          : { average: 1.4, count: 10 };
      assert.deepEqual(
        (await read(path).expect(200)).body.data.rating,
        expected,
      );
      assert.deepEqual(
        (await read(path + '/reviews').expect(200)).body.data.rating,
        expected,
      );
    }
    const seen = new Set<string>();
    let cursor: string | null = null;
    do {
      const page: {
        items: { id: string }[];
        page: { hasMore: boolean; nextCursor: string | null };
      } = (
        await read(publicCompany + '/reviews')
          .query({ limit: 3, ...(cursor ? { cursor } : {}) })
          .expect(200)
      ).body.data;
      if (page.page.hasMore && !cursor)
        await read(publicBusiness + '/reviews')
          .query({ cursor: page.page.nextCursor })
          .expect(400);
      for (const row of page.items) {
        assert.deepEqual(Object.keys(row).sort(), [
          'createdAt',
          'id',
          'stars',
          'text',
        ]);
        assert.equal(seen.has(row.id), false);
        seen.add(row.id);
      }
      cursor = page.page.nextCursor;
    } while (cursor);
    assert.equal(seen.size, 10);
    const hidden = await db.models.reviews
      .findById(result.body.data.review.id)
      .orFail();
    hidden.moderationStatus = 'HIDDEN';
    await hidden.save();
    const removed = await db.models.reviews
      .findOne({ branchId: second._id })
      .orFail();
    removed.moderationStatus = 'REMOVED';
    await removed.save();
    const left = (await read(publicCompany + '/reviews').expect(200)).body.data;
    assert.deepEqual(left.rating, { average: 1, count: 8 });
    assert.ok(
      left.items.every(
        (item: { id: string; stars: number }) =>
          item.stars === 1 && item.id !== removed.id,
      ),
    );
    assert.deepEqual(
      (await read(publicFirst + '/reviews').expect(200)).body.data.rating,
      { average: null, count: 0 },
    );
  });

  test('company feedback enforces exact action and inheritance, and rechecks revoked grants', async () => {
    const member = await db.models.companyMemberships.create({
      companyId: g.company._id,
      accountId: g.manager._id,
    });
    const branchGrant = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BRANCH',
      targetId: second._id,
      actions: ['REVIEW_READ'],
    });
    const otherGrant = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BRANCH',
      targetId: g.branch._id,
      actions: ['INQUIRY_READ'],
    });
    const companyPath = feedback('COMPANY', g.company.id);
    const businessPath = feedback('BUSINESS', g.business.id);
    const branchPath = feedback('BRANCH', second.id);
    const company = (await read(companyPath, 'owner').expect(200)).body.data;
    assert.deepEqual(company.rating, { average: 1, count: 8 });
    assert.deepEqual(company.items[0].offering, {
      branchName: second.name,
      serviceName: g.service.name,
    });
    assert.doesNotMatch(
      JSON.stringify(company),
      /customerId|inquiryId|normalizedEmail|moderationStatus/,
    );
    await read(companyPath, 'otherOwner').expect(403);
    await read(companyPath, 'customer').expect(403);
    await read(companyPath, 'admin').expect(403);
    await read(companyPath, 'manager').expect(403);
    await read(businessPath, 'manager').expect(403);
    await read(feedback('BRANCH', g.branch.id), 'manager').expect(403);
    const branch = (
      await read(branchPath, 'manager').query({ limit: 2 }).expect(200)
    ).body.data;
    assert.equal(branch.items.length, 2);
    assert.deepEqual(branch.rating, { average: 1, count: 8 });
    await read(branchPath, 'owner')
      .query({ cursor: branch.page.nextCursor })
      .expect(400);
    branchGrant.active = false;
    await branchGrant.save();
    await read(branchPath, 'manager')
      .query({ cursor: branch.page.nextCursor })
      .expect(403);
    const inherited = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BUSINESS',
      targetId: g.business._id,
      actions: ['REVIEW_READ'],
    });
    await read(businessPath, 'manager').expect(200);
    await read(branchPath, 'manager').expect(200);
    await read(feedback('BRANCH', g.branch.id), 'manager').expect(200);
    inherited.active = false;
    await inherited.save();
    assert.ok(otherGrant.active);
    await read(branchPath, 'manager').expect(403);
  });

  test('private history survives branch deactivation while public visibility is enforced', async () => {
    second.active = false;
    await second.save();
    await read(listing('branches', second.id) + '/reviews').expect(404);
    const privatePage = await read(
      feedback('BRANCH', second.id),
      'owner',
    ).expect(200);
    assert.equal(privatePage.body.data.rating.count, 8);
    const company = await read(
      listing('companies', g.company.id) + '/reviews',
    ).expect(200);
    assert.deepEqual(company.body.data.rating, { average: 1, count: 8 });
    g.company.active = false;
    await g.company.save();
    await read(listing('companies', g.company.id) + '/reviews').expect(404);
    await read(feedback('COMPANY', g.company.id), 'owner').expect(403);
  });
});
