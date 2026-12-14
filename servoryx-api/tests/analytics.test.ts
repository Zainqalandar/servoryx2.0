import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Router } from 'express';
import request from 'supertest';
import { createActivityRecorder } from '../src/modules/analytics/activity';
import { analyticsRoutes } from '../src/modules/analytics/routes';
import { createAnalyticsService } from '../src/modules/analytics/service';
import { hashPassword } from '../src/modules/auth/password';
import { createAuthService } from '../src/modules/auth/service';
import { discoveryRoutes } from '../src/modules/discovery/routes';
import { createDiscoveryService } from '../src/modules/discovery/service';
import { inquiryRoutes } from '../src/modules/inquiries/routes';
import { createInquiryService } from '../src/modules/inquiries/service';
import { createMediaService } from '../src/modules/media/service';
import { reviewRoutes } from '../src/modules/reviews/routes';
import { createReviewService } from '../src/modules/reviews/service';
import { showcaseRoutes } from '../src/modules/showcase/routes';
import { createShowcaseService } from '../src/modules/showcase/service';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

const base = '/api/v1/company/analytics';
const inquiryPath = '/api/v1/inquiries';
const previous = { from: '2025-01-10', to: '2025-01-13' };
const day = 86_400_000;
const date = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const today = () => ({ from: date(Date.now()), to: date(Date.now() + day) });
const publicPath = '/api/v1/public/';
type Graph = Awaited<ReturnType<typeof graph>>;

describe('P20 scoped analytics and activity', () => {
  const router = Router();
  const { app, config, logger } = fixture(router, { RATE_LIMIT_MAX: 1000 });
  const headers = new Map<string, string>();
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let g: Graph;
  let other: Graph;
  let branch: Graph['branch'];
  let link: Graph['offering'];

  before(async () => {
    db = await databaseFixture();
    g = await graph(db.models);
    other = await graph(db.models);
    branch = await db.models.branches.create({
      ...g.branchInput,
      name: 'Second branch',
    });
    link = await db.models.branchServices.create({
      branchId: branch._id,
      serviceId: g.service._id,
    });
    const auth = createAuthService(db.connection, db.models, config);
    const media = createMediaService(db.models, null, logger);
    const record = createActivityRecorder(db.models, logger);
    router.use(
      analyticsRoutes(
        createAnalyticsService(db.connection, db.models),
        auth.authenticate,
      ),
    );
    router.use(discoveryRoutes(createDiscoveryService(db.models), record));
    router.use(
      showcaseRoutes(
        createShowcaseService(db.connection, db.models, media),
        auth.authenticate,
        record,
      ),
    );
    router.use(
      inquiryRoutes(
        createInquiryService(db.connection, db.models, media),
        auth.authenticate,
      ),
    );
    router.use(
      reviewRoutes(
        createReviewService(db.connection, db.models),
        auth.authenticate,
      ),
    );
    const password = randomUUID();
    const credentialHash = await hashPassword(password);
    for (const [key, actor] of Object.entries({
      owner: g.owner,
      customer: g.customer,
      manager: g.manager,
      admin: g.admin,
    })) {
      actor.credentialHash = credentialHash;
      await actor.save();
      const session = await auth.login({
        email: actor.normalizedEmail,
        password,
        audience: actor.role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
      });
      headers.set(key, 'Bearer ' + session.accessToken);
    }
  });
  after(async () => db?.close());

  function token(who: string) {
    const header = headers.get(who);
    assert.ok(header);
    return header;
  }
  const dashboard = (
    scope: string,
    id: string,
    who = 'owner',
    range = previous,
  ) =>
    request(app)
      .get(base + '/' + scope + '/' + id)
      .query(range)
      .set('Authorization', token(who));
  const scopes = (who: string, query: object) =>
    request(app)
      .get(base + '/scopes')
      .query(query)
      .set('Authorization', token(who));
  async function saved(
    given: Graph,
    at: string,
    stars: number,
    offering = given.offering,
  ) {
    const createdAt = new Date(at);
    const inquiry = await db.models.inquiries.create({
      ...given.inquiryInput(),
      branchServiceId: offering._id,
      createdAt,
    });
    return db.models.reviews.create({
      inquiryId: inquiry._id,
      stars,
      text: 'Fixture review',
      createdAt,
    });
  }

  test('scopes before aggregation and uses a UTC half-open period with eligible individual reviews', async () => {
    await saved(g, '2025-01-09T23:59:59.999Z', 1);
    await saved(g, '2025-01-10T00:00:00.000Z', 5);
    await saved(g, '2025-01-11T00:00:00.000Z', 1, link);
    await saved(g, '2025-01-12T23:59:59.999Z', 1, link);
    await saved(g, '2025-01-13T00:00:00.000Z', 5);
    await saved(other, '2025-01-10T12:00:00.000Z', 5);
    const hidden = await saved(g, '2025-01-10T23:59:59.999Z', 5, link);
    hidden.moderationStatus = 'HIDDEN';
    await hidden.save();
    const company = (await dashboard('COMPANY', g.company.id).expect(200)).body
      .data;
    assert.deepEqual(company.period, { ...previous, timezone: 'UTC' });
    assert.deepEqual(company.rating, { average: 2.3, count: 3 });
    assert.equal(company.inquiries, 4);
    assert.equal(company.enabledServices, 2);
    assert.equal(company.views.total, 0);
    assert.deepEqual(company.trend, [
      { date: '2025-01-10', inquiries: 2, reviews: 1, views: 0 },
      { date: '2025-01-11', inquiries: 1, reviews: 1, views: 0 },
      { date: '2025-01-12', inquiries: 1, reviews: 1, views: 0 },
    ]);
    const first = (await dashboard('BRANCH', g.branch.id).expect(200)).body
      .data;
    assert.deepEqual(first.rating, { average: 5, count: 1 });
    assert.equal(first.inquiries, 1);
    link.enabled = false;
    await link.save();
    const second = (await dashboard('BRANCH', branch.id).expect(200)).body.data;
    assert.deepEqual(second.rating, { average: 1, count: 2 });
    assert.equal(second.inquiries, 3);
    assert.equal(second.enabledServices, 0);
    link.enabled = true;
    await link.save();
    const empty = (
      await dashboard('BRANCH', branch.id, 'owner', today()).expect(200)
    ).body.data;
    assert.deepEqual(empty.rating, { average: null, count: 0 });
    assert.deepEqual(empty.trend, [
      { date: today().from, inquiries: 0, reviews: 0, views: 0 },
    ]);
    for (const range of [
      { from: '2025-02-30', to: '2025-03-01' },
      { from: '2025-01-10', to: '2025-01-10' },
      { from: '2024-01-01', to: '2025-01-01' },
      { ...previous, country: 'PK' },
    ])
      await dashboard('COMPANY', g.company.id, 'owner', range).expect(400);
  });

  test('only active grants and exact scope produce data or appear in scope pages', async () => {
    await request(app)
      .get(base + '/scopes')
      .query({ level: 'COMPANY' })
      .expect(401);
    await dashboard('COMPANY', other.company.id).expect(403);
    await dashboard('BRANCH', g.branch.id, 'customer').expect(403);
    await dashboard('COMPANY', g.company.id, 'admin').expect(403);
    const member = await db.models.companyMemberships.create({
      companyId: g.company._id,
      accountId: g.manager._id,
    });
    const one = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BRANCH',
      targetId: g.branch._id,
      actions: ['ANALYTICS_READ'],
    });
    const two = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BRANCH',
      targetId: branch._id,
      actions: ['ANALYTICS_READ'],
    });
    const unrelated = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BUSINESS',
      targetId: g.business._id,
      actions: ['REVIEW_READ'],
    });
    await dashboard('BRANCH', g.branch.id, 'manager').expect(200);
    await dashboard('BRANCH', branch.id, 'manager').expect(200);
    await dashboard('BUSINESS', g.business.id, 'manager').expect(403);
    await dashboard('COMPANY', g.company.id, 'manager').expect(403);
    await dashboard('BRANCH', other.branch.id, 'manager').expect(403);
    const deniedBusiness = await scopes('manager', {
      level: 'BUSINESS',
    }).expect(200);
    assert.deepEqual(deniedBusiness.body.data.items, []);
    const first = (
      await scopes('manager', { level: 'BRANCH', limit: 1 }).expect(200)
    ).body.data;
    const second = (
      await scopes('manager', {
        level: 'BRANCH',
        limit: 1,
        cursor: first.page.nextCursor,
      }).expect(200)
    ).body.data;
    assert.deepEqual(
      new Set([first.items[0].id, second.items[0].id]),
      new Set([branch.id, g.branch.id]),
    );
    await scopes('owner', {
      level: 'BRANCH',
      cursor: first.page.nextCursor,
    }).expect(400);
    one.active = false;
    await one.save();
    two.active = false;
    await two.save();
    await dashboard('BRANCH', g.branch.id, 'manager').expect(403);
    unrelated.actions = ['ANALYTICS_READ'];
    await unrelated.save();
    await dashboard('BUSINESS', g.business.id, 'manager').expect(200);
    await dashboard('BRANCH', branch.id, 'manager').expect(200);
    const inherited = (await scopes('manager', { level: 'BRANCH' }).expect(200))
      .body.data;
    assert.equal(inherited.items.length, 2);
    assert.ok(
      inherited.items.every(
        (item: { businessName: string }) =>
          item.businessName === g.business.name,
      ),
    );
    member.status = 'REVOKED';
    await member.save();
    await dashboard('BUSINESS', g.business.id, 'manager').expect(403);
    const revoked = (await scopes('manager', { level: 'BRANCH' }).expect(200))
      .body.data;
    assert.deepEqual(revoked.items, []);
  });

  test('counts only public detail GETs and attributes shared services and portfolio correctly', async () => {
    async function photo(purpose: 'PRODUCT_IMAGE' | 'PORTFOLIO_MEDIA') {
      const asset = await db.models.mediaAssets.create({
        assetId: randomUUID(),
        resourceType: 'image',
        visibility: 'PUBLIC',
        uploaderId: g.owner._id,
        companyId: g.company._id,
        purpose,
        mimeType: 'image/jpeg',
        bytes: 120,
      });
      return {
        assetId: asset.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      } as const;
    }
    const product = await db.models.productListings.create({
      companyId: g.company._id,
      businessId: g.business._id,
      name: 'Fixture product',
      description: 'Published product',
      image: await photo('PRODUCT_IMAGE'),
    });
    const post = await db.models.portfolioPosts.create({
      scope: 'BRANCH',
      targetId: branch._id,
      caption: 'Published work',
      media: [await photo('PORTFOLIO_MEDIA')],
    });
    const paths = [
      'companies/' + g.company.id,
      'businesses/' + g.business.id,
      'branches/' + g.branch.id,
      'branches/' + g.branch.id + '/services/' + g.service.id,
      'branches/' + branch.id + '/services/' + g.service.id,
      'branches/' + branch.id + '/services/' + g.service.id,
      'showcase/products/BUSINESS/' + g.business.id + '/' + product.id,
      'showcase/portfolio/BRANCH/' + branch.id + '/' + post.id,
    ];
    for (const path of paths)
      await request(app)
        .get(publicPath + path)
        .expect(200);
    await request(app)
      .head(publicPath + paths[0])
      .expect(200);
    await request(app)
      .get(publicPath + 'branches')
      .query({ businessType: 'PLUMBING', countryCode: 'PK' })
      .expect(200);
    await request(app)
      .get(publicPath + 'branches/' + g.branch.id + '/services')
      .expect(200);
    await request(app)
      .get(publicPath + paths[2] + '/services/' + other.service.id)
      .expect(404);
    await request(app)
      .get(
        '/api/v1/company/showcase/products/BUSINESS/' +
          g.business.id +
          '/' +
          product.id,
      )
      .set('Authorization', token('owner'))
      .expect(200);
    const all = (
      await dashboard('COMPANY', g.company.id, 'owner', today()).expect(200)
    ).body.data;
    assert.deepEqual(all.views, {
      total: 8,
      company: 1,
      business: 1,
      branch: 1,
      service: 3,
      product: 1,
      portfolio: 1,
    });
    assert.equal(all.trend[0].views, 8);
    const byBusiness = (
      await dashboard('BUSINESS', g.business.id, 'owner', today()).expect(200)
    ).body.data;
    assert.equal(byBusiness.views.total, 7);
    const onlyBranch = (
      await dashboard('BRANCH', branch.id, 'owner', today()).expect(200)
    ).body.data;
    assert.deepEqual(onlyBranch.views, {
      total: 3,
      company: 0,
      business: 0,
      branch: 0,
      service: 2,
      product: 0,
      portfolio: 1,
    });
    const events = await db.models.activityEvents
      .find({ companyId: g.company._id })
      .lean();
    assert.equal(events.length, 8);
    for (const event of events)
      assert.ok(
        Object.keys(event).every(key =>
          [
            '_id',
            '__v',
            'subjectId',
            'type',
            'occurredAt',
            'createdAt',
            'updatedAt',
            'companyId',
            'businessId',
            'branchId',
          ].includes(key),
        ),
      );
  });

  test('concurrent inquiry and review retries record one authoritative event and count the source once', async () => {
    const initial = (
      await dashboard('BRANCH', g.branch.id, 'owner', today()).expect(200)
    ).body.data;
    const input = {
      branchServiceId: g.offering.id,
      requestKey: randomUUID(),
      body: 'Fixture question',
    };
    const submit = (payload: object) =>
      request(app)
        .post(inquiryPath)
        .set('Authorization', token('customer'))
        .send(payload);
    const inquiries = await Promise.all(
      Array.from({ length: 8 }, () => submit(input)),
    );
    assert.deepEqual(
      inquiries.map(res => res.status).sort(),
      [200, 200, 200, 200, 200, 200, 200, 201],
    );
    const inquiryId: string = inquiries[0]!.body.data.inquiry.id;
    await submit({ ...input, body: 'Changed question' }).expect(409);
    const review = () =>
      request(app)
        .post(inquiryPath + '/' + inquiryId + '/review')
        .set('Authorization', token('customer'))
        .send({ stars: 4, text: 'Fixture feedback' });
    const reviews = await Promise.all(Array.from({ length: 8 }, review));
    assert.deepEqual(
      reviews.map(res => res.status).sort(),
      [200, 200, 200, 200, 200, 200, 200, 201],
    );
    const reviewId: string = reviews[0]!.body.data.review.id;
    for (const [type, subjectId] of [
      ['INQUIRY_CREATED', inquiryId],
      ['REVIEW_CREATED', reviewId],
    ] as const) {
      const row = await db.models.activityEvents
        .findOne({ type, subjectId })
        .orFail();
      assert.equal(
        await db.models.activityEvents.countDocuments({ type, subjectId }),
        1,
      );
      const pending = await db.models.pendingEvents
        .findById(row.sourceEventId)
        .orFail();
      assert.equal(String(pending.subjectId), subjectId);
      assert.equal(pending.type, type);
      assert.equal(String(row.branchId), g.branch.id);
      const duplicateSource = await db.models.pendingEvents.create({
        subjectId,
        type,
      });
      await assert.rejects(
        db.models.activityEvents.create({
          type,
          subjectId,
          sourceEventId: duplicateSource._id,
        }),
        { code: 11000 },
      );
    }
    const data = (
      await dashboard('BRANCH', g.branch.id, 'owner', today()).expect(200)
    ).body.data;
    assert.equal(data.inquiries, 1);
    assert.deepEqual(data.rating, { average: 4, count: 1 });
    assert.equal(data.trend[0].views, initial.trend[0].views);
  });
});
