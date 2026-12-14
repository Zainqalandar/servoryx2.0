import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Router } from 'express';
import request from 'supertest';
import sharp from 'sharp';
import { createAuthService } from '../src/modules/auth/service';
import { hashPassword } from '../src/modules/auth/password';
import type { MediaProvider } from '../src/integrations/cloudinary';
import { mediaRoutes } from '../src/modules/media/routes';
import { createMediaService } from '../src/modules/media/service';
import { showcaseRoutes } from '../src/modules/showcase/routes';
import { createShowcaseService } from '../src/modules/showcase/service';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

type Graph = Awaited<ReturnType<typeof graph>>;
const prefix = '/api/v1';
const endpoint = (
  kind: 'products' | 'portfolio',
  scope: string,
  id: string,
  publicView = false,
) =>
  prefix +
  (publicView ? '/public' : '/company') +
  '/showcase/' +
  kind +
  '/' +
  scope +
  '/' +
  id;
const products = (g: Graph, publicView = false) =>
  endpoint('products', 'BUSINESS', g.business.id, publicView);
const portfolio = (scope: string, id: string, publicView = false) =>
  endpoint('portfolio', scope, id, publicView);
const sample = {
  name: 'Fixture valve',
  description: 'Informational fitting.',
  price: { amount: '0.00', currencyCode: 'PKR' },
};

describe('P19 products and scoped portfolio', () => {
  const router = Router();
  const { config, app, logger } = fixture(router, {
    RATE_LIMIT_MAX: 1000,
    AUTH_ACCESS_TTL_SECONDS: 900,
  });
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let g: Graph;
  let other: Graph;
  let png: Buffer;
  let branch: Graph['branch'];
  let grants: { branchId: string; membershipId: string };
  const bearer = new Map<string, string>();
  const auth = (actor: keyof Graph | 'otherOwner') => {
    const token = bearer.get(actor);
    assert.ok(token);
    return 'Bearer ' + token;
  };
  let providerFailure = false;
  let providerUploads = 0;
  const provider: MediaProvider = {
    async upload() {
      providerUploads++;
      if (providerFailure) throw new Error('Simulated provider failure');
      return { assetId: randomUUID() };
    },
    async destroy() {},
    signedDownload(object, expiresAt) {
      return (
        'https://api.cloudinary.com/v1_1/fixture/' +
        object.resourceType +
        '/download?expires_at=' +
        expiresAt.getTime()
      );
    },
  };
  before(async () => {
    db = await databaseFixture();
    g = await graph(db.models);
    other = await graph(db.models);
    branch = await db.models.branches.create({
      ...g.branchInput,
      name: 'Other fixture branch',
    });
    await db.models.branchServices.create({
      branchId: branch._id,
      serviceId: g.service._id,
    });
    const member = await db.models.companyMemberships.create({
      companyId: g.company._id,
      accountId: g.manager._id,
    });
    const branchGrant = await db.models.accessGrants.create({
      membershipId: member._id,
      scope: 'BRANCH',
      targetId: g.branch._id,
      actions: ['BRANCH_READ', 'POST_MANAGE'],
    });
    grants = { branchId: branchGrant.id, membershipId: member.id };
    const authService = createAuthService(db.connection, db.models, config);
    const media = createMediaService(db.models, provider, logger);
    router.use(mediaRoutes(media, authService.authenticate, logger));
    router.use(
      showcaseRoutes(
        createShowcaseService(db.connection, db.models, media),
        authService.authenticate,
      ),
    );
    const password = randomUUID();
    const hash = await hashPassword(password);
    for (const [tag, account] of Object.entries({
      owner: g.owner,
      manager: g.manager,
      otherOwner: other.owner,
      customer: g.customer,
    })) {
      account.credentialHash = hash;
      await account.save();
      const session = await authService.login({
        email: account.normalizedEmail,
        password,
        audience: account.role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
      });
      bearer.set(tag, session.accessToken);
    }
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: 'blue' },
    })
      .png()
      .toBuffer();
  });
  after(async () => db?.close());
  function upload(
    actor: 'owner' | 'otherOwner' | 'manager',
    fields: Record<string, string>,
  ) {
    const call = request(app)
      .post(prefix + '/media')
      .set('Authorization', auth(actor))
      .field('requestKey', randomUUID());
    for (const [key, value] of Object.entries(fields)) call.field(key, value);
    return call.attach('file', png, {
      filename: 'fixture.png',
      contentType: 'image/png',
    });
  }
  const productUpload = (
    actor: 'owner' | 'otherOwner' | 'manager',
    id: string,
  ) => upload(actor, { purpose: 'PRODUCT_IMAGE', businessId: id });
  const postUpload = (
    actor: 'owner' | 'otherOwner' | 'manager',
    scope: string,
    id: string,
  ) =>
    upload(actor, {
      purpose: 'PORTFOLIO_MEDIA',
      portfolioScope: scope,
      portfolioTargetId: id,
    });
  const create = (
    url: string,
    body: object,
    actor: 'owner' | 'otherOwner' | 'manager' = 'owner',
  ) => request(app).post(url).set('Authorization', auth(actor)).send(body);
  const get = (
    path: string,
    actor?: 'owner' | 'manager' | 'otherOwner' | 'customer',
  ) => {
    const call = request(app).get(path);
    return actor ? call.set('Authorization', auth(actor)) : call;
  };
  const ticket = (id: string, actor?: 'owner' | 'manager' | 'otherOwner') => {
    const call = request(app).post(prefix + '/media/' + id + '/access');
    return actor ? call.set('Authorization', auth(actor)) : call;
  };

  test('requires a real same-business staged image, deduplicates concurrent saves and returns an explicit public projection', async () => {
    const url = products(g);
    const key = randomUUID();
    await create(url, { ...sample, requestKey: key }).expect(400);
    await create(url, {
      ...sample,
      price: { amount: 0, currencyCode: 'PKR' },
      imageAssetId: 'missing',
      requestKey: key,
    }).expect(400);
    const assetId = (await productUpload('owner', g.business.id).expect(201))
      .body.data.ref.assetId;
    const foreign = (
      await productUpload('otherOwner', other.business.id).expect(201)
    ).body.data.ref.assetId;
    await create(url, {
      ...sample,
      imageAssetId: foreign,
      requestKey: key,
    }).expect(400);
    await create(
      url,
      { ...sample, imageAssetId: assetId, requestKey: key },
      'otherOwner',
    ).expect(403);
    await ticket(assetId).expect(404);

    const body = { ...sample, imageAssetId: assetId, requestKey: key };
    const results = await Promise.all(
      Array.from({ length: 6 }, () => create(url, body)),
    );
    assert.deepEqual(
      results.map(result => result.status).sort(),
      [200, 200, 200, 200, 200, 201],
    );
    const first = results[0]?.body.data;
    assert.ok(first);
    assert.ok(results.every(result => result.body.data.id === first.id));
    await create(url, { ...body, name: 'Different input' }).expect(409);
    const item = (await get(products(g, true) + '/' + first.id).expect(200))
      .body.data.item;
    assert.deepEqual(Object.keys(item).sort(), [
      'createdAt',
      'description',
      'id',
      'image',
      'name',
      'price',
    ]);
    assert.deepEqual(Object.keys(item.image).sort(), [
      'assetId',
      'resourceType',
      'visibility',
    ]);
    assert.deepEqual(item.price, sample.price);
    assert.equal(
      (
        await db.models.productListings.findById(first.id).orFail()
      ).price?.amount.toString(),
      '0.00',
    );
    await ticket(assetId).expect(200);
    await get(url, 'customer').expect(403);
    await get(products(other, true) + '/' + first.id).expect(404);

    const replacement = (
      await productUpload('owner', g.business.id).expect(201)
    ).body.data.ref.assetId;
    const edited = await request(app)
      .put(url + '/' + first.id)
      .set('Authorization', auth('owner'))
      .send({ name: sample.name, description: sample.description, imageAssetId: replacement })
      .expect(200);
    assert.equal(edited.body.data.price, null);
    await ticket(assetId).expect(404);
    await ticket(replacement).expect(200);
  });

  test('checks portfolio upload and attachment against exact scope, plus current Manager grants', async () => {
    const company = portfolio('COMPANY', g.company.id);
    const business = portfolio('BUSINESS', g.business.id);
    const primary = portfolio('BRANCH', g.branch.id);
    const sibling = portfolio('BRANCH', branch.id);
    await postUpload('manager', 'COMPANY', g.company.id).expect(403);
    await postUpload('manager', 'BUSINESS', g.business.id).expect(403);
    await postUpload('manager', 'BRANCH', branch.id).expect(403);
    await productUpload('manager', g.business.id).expect(403);
    await get(products(g), 'manager').expect(403);

    const ownerMedia = (
      await postUpload('owner', 'COMPANY', g.company.id).expect(201)
    ).body.data.ref.assetId;
    const managerMedia = (
      await postUpload('manager', 'BRANCH', g.branch.id).expect(201)
    ).body.data.ref.assetId;
    const payload = (mediaAssetIds: string[]) => ({
      caption: 'Fixture work sample',
      mediaAssetIds,
      requestKey: randomUUID(),
    });
    await create(primary, payload([ownerMedia])).expect(400);
    await create(primary, payload([managerMedia])).expect(400);
    await create(
      primary,
      payload([managerMedia, managerMedia]),
      'manager',
    ).expect(400);
    await create(primary, payload([]), 'manager').expect(400);

    const companyItem = await create(company, payload([ownerMedia])).expect(
      201,
    );
    const branchItem = await create(
      primary,
      payload([managerMedia]),
      'manager',
    ).expect(201);
    await ticket(ownerMedia).expect(200);
    await ticket(managerMedia).expect(200);
    await get(
      portfolio('COMPANY', g.company.id, true) + '/' + companyItem.body.data.id,
    ).expect(200);
    await get(
      portfolio('BRANCH', branch.id, true) + '/' + branchItem.body.data.id,
    ).expect(404);
    await get(sibling, 'manager').expect(403);
    await get(business, 'manager').expect(403);

    const grant = await db.models.accessGrants
      .findById(grants.branchId)
      .orFail();
    grant.active = false;
    await grant.save();
    await get(primary, 'manager').expect(403);
    const inherited = await db.models.accessGrants.create({
      membershipId: grants.membershipId,
      scope: 'BUSINESS',
      targetId: g.business._id,
      actions: ['BRANCH_READ', 'POST_MANAGE', 'PRODUCT_MANAGE'],
    });
    const childMedia = (
      await postUpload('manager', 'BRANCH', branch.id).expect(201)
    ).body.data.ref.assetId;
    await create(business, payload([childMedia]), 'manager').expect(400);
    await create(sibling, payload([childMedia]), 'manager').expect(201);
    await get(products(g), 'manager').expect(200);
    await get(company, 'manager').expect(403);
    inherited.active = false;
    await inherited.save();
    await get(sibling, 'manager').expect(403);
  });

  test('bounds pages and hides unavailable, unpublished and moderated records and media while retaining report targets', async () => {
    const target = products(g);
    const assetId = (await productUpload('owner', g.business.id).expect(201))
      .body.data.ref.assetId;
    const created = await create(target, {
      ...sample,
      imageAssetId: assetId,
      requestKey: randomUUID(),
    }).expect(201);
    const id = created.body.data.id;
    const publicPath = products(g, true);
    const page = (await get(publicPath).query({ limit: 1 }).expect(200)).body
      .data;
    assert.equal(page.items.length, 1);
    assert.ok(page.page.nextCursor);
    await get(portfolio('COMPANY', g.company.id, true))
      .query({ cursor: page.page.nextCursor })
      .expect(400);
    await get(publicPath)
      .query({ limit: 1, cursor: page.page.nextCursor })
      .expect(200);
    const visibility = (active: boolean) =>
      request(app)
        .patch(target + '/' + id + '/visibility')
        .set('Authorization', auth('owner'))
        .send({ active });
    await visibility(false).expect(204);
    await get(publicPath + '/' + id).expect(404);
    await ticket(assetId).expect(404);
    await ticket(assetId, 'owner').expect(200);
    await ticket(assetId, 'otherOwner').expect(404);
    await visibility(true).expect(204);
    await get(publicPath + '/' + id).expect(200);
    const row = await db.models.productListings.findById(id).orFail();
    row.status = 'HIDDEN';
    await row.save();
    await visibility(true).expect(204);
    await get(publicPath + '/' + id).expect(404);
    await ticket(assetId).expect(404);
    await request(app)
      .delete(target + '/' + id)
      .set('Authorization', auth('owner'))
      .expect(204);
    assert.equal(
      (await db.models.productListings.findById(id).orFail()).status,
      'REMOVED',
    );
    assert.ok(
      await db.models.mediaAssets.exists({
        assetId,
        status: 'ATTACHED',
        targetId: id,
      }),
    );
    await ticket(assetId, 'owner').expect(404);

    g.business.active = false;
    await g.business.save();
    await get(publicPath).expect(404);
    await get(portfolio('BRANCH', g.branch.id, true)).expect(404);
    g.business.active = true;
    await g.business.save();
  });

  test('provider failure cannot stage media or publish an incomplete product', async () => {
    const before = providerUploads;
    providerFailure = true;
    try {
      await productUpload('owner', g.business.id).expect(503);
    } finally {
      providerFailure = false;
    }
    assert.equal(providerUploads, before + 1);
    await create(products(g), {
      ...sample,
      imageAssetId: 'failed-upload',
      requestKey: randomUUID(),
    }).expect(400);
    assert.equal(
      await db.models.productListings.countDocuments({
        'image.assetId': 'failed-upload',
      }),
      0,
    );
  });
});
