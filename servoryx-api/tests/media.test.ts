import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Router } from 'express';
import request from 'supertest';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';
import {
  createCloudinaryProvider,
  type MediaProvider,
  type StoredObject,
} from '../src/integrations/cloudinary';
import { mediaRoutes } from '../src/modules/media/routes';
import { createMediaService } from '../src/modules/media/service';
import { createDemoMediaReader } from '../src/modules/media/demo-media';
import { createAuthService } from '../src/modules/auth/service';
import { authRoutes } from '../src/modules/auth/routes';
import { inTransaction } from '../src/shared/persistence/models';
import { AppError } from '../src/shared/errors';
import { fixture } from './helpers';
import { databaseFixture } from './database/fixture';
import { fingerprint, graph } from './database/records';

describe('media access and lifecycle on isolated MongoDB', () => {
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let png: Buffer;
  let pdf: Buffer;
  before(async () => {
    db = await databaseFixture();
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: 'blue' },
    })
      .png()
      .toBuffer();
    const document = await PDFDocument.create();
    document.addPage();
    pdf = Buffer.from(await document.save());
  });
  after(async () => db?.close());

  test('local demo images are served only while their public attachment is eligible', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'servoryx-demo-media-'));
    try {
      const { owner, company } = await graph(db.models);
      const bytes = await sharp(png).webp().toBuffer();
      await writeFile(join(directory, 'company-logo.webp'), bytes);
      const assetId = 'demo_meridian_company_logo';
      const ref = { assetId, resourceType: 'image' as const, visibility: 'PUBLIC' as const };
      const asset = await db.models.mediaAssets.create({
        ...ref, purpose: 'COMPANY_LOGO', uploaderId: owner._id,
        companyId: company._id, mimeType: 'image/webp', bytes: bytes.length,
      });
      company.logo = ref;
      await company.save();
      asset.set({ status: 'ATTACHED', targetType: 'COMPANY', targetId: company._id });
      await asset.save();

      const routes = Router();
      const { app, config, logger } = fixture(routes, {
        NODE_ENV: 'development', DEMO_MEDIA_DIRECTORY: directory,
        MONGODB_URI: 'mongodb://127.0.0.1:27018/servoryx_demo?replicaSet=servoryx-rs',
      });
      assert.equal(createDemoMediaReader({ ...config, NODE_ENV: 'production' }, 'servoryx_demo'), undefined);
      assert.equal(createDemoMediaReader(config, 'servoryx_dev'), undefined);
      const reader = createDemoMediaReader(config, 'servoryx_demo');
      assert.ok(reader);
      const media = createMediaService(db.models, null, logger, reader);
      routes.use(mediaRoutes(media, async () => { throw new Error('Unexpected authentication'); }, logger));
      const url = `/api/v1/media/${assetId}`;
      const ticket = await request(app).post(`${url}/access`).expect(200);
      assert.equal(ticket.body.data.url, `${url}/demo-image`);
      const image = await request(app).get(ticket.body.data.url).expect('Content-Type', /image\/webp/).expect('Cache-Control', 'no-store').expect(200);
      assert.deepEqual(image.body, bytes);

      const postRef = { ...ref, assetId: 'demo_meridian_portfolio_example' };
      await writeFile(join(directory, 'portfolio-example.webp'), bytes);
      const postAsset = await db.models.mediaAssets.create({
        ...postRef, purpose: 'PORTFOLIO_MEDIA', uploaderId: owner._id,
        companyId: company._id, portfolioScope: 'COMPANY', portfolioTargetId: company._id,
        mimeType: 'image/webp', bytes: bytes.length,
      });
      const post = await db.models.portfolioPosts.create({
        companyId: company._id, scope: 'COMPANY', targetId: company._id,
        caption: 'Local demo portfolio', media: [postRef],
      });
      postAsset.set({ status: 'ATTACHED', targetType: 'PORTFOLIO', targetId: post._id });
      await postAsset.save();
      const postUrl = `/api/v1/media/${postRef.assetId}`;
      await request(app).post(`${postUrl}/access`).expect(200);
      await request(app).get(`${postUrl}/demo-image`).expect(200);
      post.active = false;
      await post.save();
      await request(app).post(`${postUrl}/access`).expect(404);
      await request(app).get(`${postUrl}/demo-image`).expect(404);

      company.active = false;
      await company.save();
      await request(app).get(ticket.body.data.url).expect(404);
      await request(app).post(`${url}/access`).expect(404);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  });

  function setup() {
    const storage = new Map<string, Buffer>();
    const trace = {
      uploads: 0,
      downloads: 0,
      destroys: 0,
      failUpload: false,
      failDestroy: false,
    };
    const provider = {
      async upload(object, bytes) {
        trace.uploads++;
        storage.set(object.publicId, bytes);
        if (trace.failUpload) throw new Error('sensitive provider failure');
        return { assetId: randomUUID() };
      },
      async destroy(object) {
        trace.destroys++;
        if (trace.failDestroy) throw new Error('sensitive deletion failure');
        storage.delete(object.publicId);
      },
      signedDownload(object, expiresAt) {
        trace.downloads++;
        return `https://api.cloudinary.com/v1_1/fixture/${
          object.resourceType
        }/download?expires_at=${expiresAt.getTime() / 1000}`;
      },
    } satisfies MediaProvider;
    const routes = Router();
    const { app, logger, config, logs } = fixture(routes, {}, true);
    const service = createMediaService(db.models, provider, logger);
    const auth = createAuthService(db.connection, db.models, config);
    routes.use(authRoutes(auth, logger));
    routes.use(
      mediaRoutes(
        service,
        async header => {
          // Test-only identities for existing role fixtures. Regular Bearer uses real auth.
          if (!header?.startsWith('Fixture ')) return auth.authenticate(header);
          const account = await db.models.accounts.findById(header.slice(8));
          if (!account || account.status !== 'ACTIVE')
            throw new AppError(403, 'FORBIDDEN', 'Unavailable account');
          return account;
        },
        logger,
      ),
    );
    const authorization = (id: unknown) => 'Fixture ' + String(id);
    const upload = (
      id: unknown,
      fields: Record<string, string>,
      data = png,
      mime = 'image/png',
      key = randomUUID(),
    ) => {
      const call = request(app)
        .post('/api/v1/media')
        .set('Authorization', authorization(id))
        .field('requestKey', key);
      for (const [name, value] of Object.entries(fields))
        call.field(name, value);
      return call.attach('file', data, {
        filename: 'local-selected-name',
        contentType: mime,
      });
    };
    const link = (id: unknown, assetId: string) => {
      const call = request(app).post(`/api/v1/media/${assetId}/access`);
      return id === null ? call : call.set('Authorization', authorization(id));
    };
    return { app, service, storage, trace, logs, upload, link, authorization };
  }

  test('Customer photo attachment is repeatable, account-bound and private after replacement', async () => {
    const { app, trace } = setup();
    const client = request(app);
    async function customer() {
      return (await client.post('/api/v1/auth/register').send({
        email: `photo-${randomUUID()}@example.test`,
        name: 'Photo Customer',
        role: 'CUSTOMER',
        audience: 'CUSTOMER',
        password: 'isolated-photo-test-password',
      }).expect(201)).body.data;
    }
    const own = await customer();
    const other = await customer();
    const ownHeader = 'Bearer ' + own.accessToken;
    const otherHeader = 'Bearer ' + other.accessToken;
    const stage = (key = randomUUID()) => client.post('/api/v1/media')
      .set('Authorization', ownHeader).field('purpose', 'ACCOUNT_PHOTO')
      .field('requestKey', key).attach('file', png, { filename: 'photo.png', contentType: 'image/png' });
    const attach = (authorization: string, assetId: string) =>
      client.put('/api/v1/me/photo').set('Authorization', authorization).send({ assetId });
    const link = (assetId: string) => client.post('/api/v1/media/' + assetId + '/access');

    const requestKey = randomUUID();
    const first = (await stage(requestKey).expect(201)).body.data.ref;
    assert.equal(first.visibility, 'RESTRICTED');
    await attach(otherHeader, first.assetId).expect(409);
    const attached = await Promise.all([
      attach(ownHeader, first.assetId).expect(200),
      attach(ownHeader, first.assetId).expect(200),
    ]);
    assert.deepEqual(attached[0].body.data.photo, first);
    assert.deepEqual(attached[1].body.data.photo, first);
    assert.equal((await stage(requestKey).expect(200)).body.data.status, 'ATTACHED');
    await link(first.assetId).expect(404);
    await link(first.assetId).set('Authorization', otherHeader).expect(404);
    await link(first.assetId).set('Authorization', ownHeader).expect(200);

    const second = (await stage().expect(201)).body.data.ref;
    await attach(ownHeader, second.assetId).expect(200);
    await link(first.assetId).set('Authorization', ownHeader).expect(404);
    await attach(ownHeader, first.assetId).expect(409);
    await link(second.assetId).set('Authorization', ownHeader).expect(200);
    const profile = await client.get('/api/v1/me').set('Authorization', ownHeader).expect(200);
    assert.deepEqual(profile.body.data.photo, second);
    assert.equal(await db.models.mediaAssets.countDocuments({
      uploaderId: own.account.id, purpose: 'ACCOUNT_PHOTO', status: 'ATTACHED',
    }), 1);
    assert.equal(trace.uploads, 2);
  });

  test('validates content, bytes, number of files, purpose and authentication before storage', async () => {
    const { app, upload, authorization, trace } = setup();
    const { owner, customer } = await graph(db.models);
    const purpose = { purpose: 'VERIFICATION_DOCUMENT' };
    await request(app)
      .post('/api/v1/media')
      .attach('file', png, 'photo.png')
      .expect(401);
    await upload(customer._id, purpose).expect(403);
    await upload(owner._id, {
      ...purpose,
      companyId: String(owner._id),
    }).expect(400);
    await upload(owner._id, purpose, png, 'image/jpeg').expect(415);
    await upload(owner._id, purpose, png.subarray(0, 30)).expect(415);
    await upload(
      owner._id,
      purpose,
      Buffer.from('%PDF-1.7\n%%EOF'),
      'application/pdf',
    ).expect(415);
    const activePdf = await PDFDocument.create();
    activePdf.addPage();
    activePdf.addJavaScript('script', 'app.alert("fixture")');
    await upload(
      owner._id,
      purpose,
      Buffer.from(await activePdf.save()),
      'application/pdf',
    ).expect(415);
    await upload(
      owner._id,
      { purpose: 'COMPANY_LOGO' },
      pdf,
      'application/pdf',
    ).expect(415);
    await upload(owner._id, purpose, Buffer.alloc(5 * 1024 * 1024 + 1)).expect(
      413,
    );
    await request(app)
      .post('/api/v1/media')
      .set('Authorization', authorization(owner._id))
      .field('purpose', purpose.purpose)
      .field('requestKey', randomUUID())
      .attach('file', png, 'one.png')
      .attach('file', png, 'two.png')
      .expect(413);
    await request(app)
      .post('/api/v1/media')
      .set('Authorization', authorization(owner._id))
      .send(purpose)
      .expect(415);
    assert.equal(trace.uploads, 0);
  });

  test('stages a PDF for a real Owner session before company creation, then binds it atomically', async () => {
    const { app, service, link, trace } = setup();
    const person = await request(app)
      .post('/api/v1/auth/register')
      .send({
        email: `media-${randomUUID()}@example.test`,
        name: 'New Owner',
        role: 'OWNER',
        audience: 'COMPANY',
        password: 'isolated-test-password',
      })
      .expect(201);
    const owner = (await db.models.accounts.findById(
      person.body.data.account.id,
    ))!;
    const first = await request(app)
      .post('/api/v1/media')
      .set('Authorization', 'Bearer ' + person.body.data.accessToken)
      .field('requestKey', randomUUID())
      .field('purpose', 'VERIFICATION_DOCUMENT')
      .attach('file', pdf, { filename: 'fixture.pdf', contentType: 'application/pdf' })
      .expect(201);
    const { ref } = first.body.data;
    assert.deepEqual(Object.keys(ref).sort(), [
      'assetId',
      'resourceType',
      'visibility',
    ]);
    assert.equal(ref.visibility, 'RESTRICTED');
    assert.equal(ref.resourceType, 'raw');
    assert.equal(
      (await db.models.mediaAssets.findOne({ assetId: ref.assetId }))
        ?.companyId,
      undefined,
    );
    const { admin, manager, owner: stranger } = await graph(db.models);
    await link(null, ref.assetId).expect(404);
    await link(stranger._id, ref.assetId).expect(404);
    await link(admin._id, ref.assetId).expect(404);
    assert.equal(trace.downloads, 0);
    await link(owner._id, ref.assetId).expect(200);
    const staged = await request(app)
      .get('/api/v1/media?purpose=VERIFICATION_DOCUMENT&limit=1')
      .set('Authorization', 'Bearer ' + person.body.data.accessToken)
      .expect(200);
    assert.equal(staged.body.data.items[0].ref.assetId, ref.assetId);
    const otherStaged = await request(app)
      .get('/api/v1/media?purpose=VERIFICATION_DOCUMENT')
      .set('Authorization', 'Fixture ' + String(stranger._id))
      .expect(200);
    assert.deepEqual(otherStaged.body.data.items, []);
    const another = await request(app)
      .post('/api/v1/media')
      .set('Authorization', 'Bearer ' + person.body.data.accessToken)
      .field('requestKey', randomUUID())
      .field('purpose', 'VERIFICATION_DOCUMENT')
      .attach('file', png, { filename: 'fixture.png', contentType: 'image/png' })
      .expect(201);
    const list = () =>
      request(app)
        .get('/api/v1/media')
        .query({ purpose: 'VERIFICATION_DOCUMENT', limit: 1 })
        .set('Authorization', 'Bearer ' + person.body.data.accessToken);
    const latest = await list().expect(200);
    assert.equal(
      latest.body.data.items[0].ref.assetId,
      another.body.data.ref.assetId,
    );
    const earlier = await list()
      .query({ cursor: latest.body.data.page.nextCursor })
      .expect(200);
    assert.equal(earlier.body.data.items[0].ref.assetId, ref.assetId);
    assert.equal(earlier.body.data.page.nextCursor, null);
    const company = await db.models.companies.create({
      ownerId: owner._id,
      name: 'Provisional fixture',
      description: 'Test description',
      contactEmail: 'company@example.test',
      contactPhone: '000',
      address: 'Test address',
    });
    const data = {
      companyId: company._id,
      submittedBy: owner._id,
      documents: [ref],
    };
    await assert.rejects(
      db.models.verificationSubmissions.create(data),
      (error: unknown) =>
        error instanceof AppError &&
        error.details?.some(
          detail => detail.code === 'media_actor_transaction_required',
        ) === true,
    );
    function bind() {
      return inTransaction(db.connection, async session => {
        const submission = new db.models.verificationSubmissions(data);
        submission.$locals.mediaActorId = owner._id;
        await submission.save({ session });
        await assert.rejects(
          service.attach(
            stranger._id,
            ref.assetId,
            'VERIFICATION_DOCUMENT',
            submission._id,
            session,
          ),
          (error: unknown) => error instanceof AppError && error.status === 403,
        );
        await service.attach(
          owner._id,
          ref.assetId,
          'VERIFICATION_DOCUMENT',
          submission._id,
          session,
        );
        if (rollBack) throw new Error('abort attachment');
      });
    }
    let rollBack = true;
    await assert.rejects(bind(), /abort attachment/);
    assert.equal(
      (await db.models.mediaAssets.findOne({ assetId: ref.assetId }))?.status,
      'UPLOADED',
    );
    assert.equal(
      await db.models.verificationSubmissions.countDocuments({
        companyId: company._id,
      }),
      0,
    );
    rollBack = false;
    await bind();
    assert.equal(
      String(
        (await db.models.mediaAssets.findOne({ assetId: ref.assetId }))
          ?.companyId,
      ),
      String(company._id),
    );
    await link(owner._id, ref.assetId).expect(200);
    await link(admin._id, ref.assetId).expect(200);
    await link(manager._id, ref.assetId).expect(404);
    await link(null, ref.assetId).expect(404);
  });

  test('publishes an uploaded catalogue image only once attached in the exact business scope', async () => {
    const { upload, link, service, storage } = setup();
    const {
      owner,
      company,
      branch,
      business,
      service: listing,
      manager,
    } = await graph(db.models);
    const secondBusiness = await db.models.businesses.create({
      companyId: company._id,
      type: 'ELECTRICAL',
      name: 'Second business',
      description: 'Test description',
    });
    const scope = {
      purpose: 'SERVICE_IMAGE',
      businessId: String(business._id),
    };
    const membership = await db.models.companyMemberships.create({
      companyId: company._id,
      accountId: manager._id,
    });
    await db.models.accessGrants.create({
      membershipId: membership._id,
      targetId: branch._id,
      scope: 'BRANCH',
      actions: ['INQUIRY_READ'],
    });
    await upload(manager._id, scope).expect(403);
    const response = await upload(owner._id, scope).expect(201);
    const { ref } = response.body.data;
    assert.equal(response.body.data.mimeType, 'image/webp');
    assert.equal(
      (await sharp([...storage.values()][0]).metadata()).format,
      'webp',
    );
    await link(null, ref.assetId).expect(404);
    await link(owner._id, ref.assetId).expect(200);
    await assert.rejects(
      inTransaction(db.connection, async session => {
        const wrong = new db.models.services({
          businessId: secondBusiness._id,
          name: 'Wrong catalogue',
          description: 'Test description',
          image: ref,
          basePrice: {
            amount: listing.basePrice.amount,
            currencyCode: listing.basePrice.currencyCode,
          },
        });
        wrong.$locals.mediaActorId = owner._id;
        await wrong.save({ session });
        await service.attach(
          owner._id,
          ref.assetId,
          'SERVICE_IMAGE',
          wrong._id,
          session,
        );
      }),
      (error: unknown) =>
        error instanceof AppError &&
        error.details?.some(
          detail => detail.code === 'media_business_mismatch',
        ) === true,
    );
    await inTransaction(db.connection, async session => {
      const item = (await db.models.services
        .findById(listing._id)
        .session(session))!;
      item.image = ref;
      item.$locals.mediaActorId = owner._id;
      await item.save({ session });
      await service.attach(
        owner._id,
        ref.assetId,
        'SERVICE_IMAGE',
        item._id,
        session,
      );
    });
    await link(null, ref.assetId).expect(200);
    company.active = false;
    await company.save();
    await link(null, ref.assetId).expect(404);
  });

  test('requires actual chat participation and an active Manager grant, with no Admin chat access', async () => {
    const { upload, service, link } = setup();
    const {
      owner,
      company,
      customer,
      manager,
      admin,
      branch,
      offering,
      inquiryInput,
    } = await graph(db.models);
    const outsider = (await graph(db.models)).customer;
    const inquiry = await db.models.inquiries.create(inquiryInput());
    const scope = { purpose: 'CHAT_IMAGE', inquiryId: String(inquiry._id) };
    await upload(outsider._id, scope).expect(403);
    await upload(admin._id, scope).expect(403);
    const membership = await db.models.companyMemberships.create({
      companyId: company._id,
      accountId: manager._id,
    });
    const grant = await db.models.accessGrants.create({
      membershipId: membership._id,
      scope: 'BRANCH',
      targetId: branch._id,
      actions: ['INQUIRY_READ'],
    });
    await upload(manager._id, scope).expect(403);
    const result = await upload(customer._id, {
      purpose: 'CHAT_IMAGE',
      branchServiceId: String(offering._id),
    }).expect(201);
    const { ref } = result.body.data;
    await link(owner._id, ref.assetId).expect(404);
    await inTransaction(db.connection, async session => {
      const message = new db.models.messages({
        inquiryId: inquiry._id,
        senderId: customer._id,
        kind: 'IMAGE',
        attachments: [ref],
        requestKey: randomUUID(),
        requestFingerprint: fingerprint,
      });
      message.$locals.mediaActorId = customer._id;
      await message.save({ session });
      await service.attach(
        customer._id,
        ref.assetId,
        'CHAT_IMAGE',
        message._id,
        session,
      );
    });
    for (const viewer of [owner, customer, manager])
      await link(viewer._id, ref.assetId).expect(200);
    for (const viewer of [admin, outsider])
      await link(viewer._id, ref.assetId).expect(404);
    await link(null, ref.assetId).expect(404);
    grant.active = false;
    await grant.save();
    await link(manager._id, ref.assetId).expect(404);
  });

  test('compensates provider failures, converges on concurrent retries and revokes before deletion', async () => {
    const { app, upload, link, authorization, trace, storage, logs } = setup();
    const { owner, customer } = await graph(db.models);
    const scope = { purpose: 'COMPANY_COVER' };
    const key = randomUUID();
    trace.failUpload = true;
    const failure = await upload(
      owner._id,
      scope,
      png,
      'image/png',
      key,
    ).expect(503);
    assert.equal(failure.body.error.code, 'MEDIA_UNAVAILABLE');
    assert.equal(storage.size, 0);
    assert.equal(
      await db.models.mediaAssets.countDocuments({ uploadKey: key }),
      0,
    );
    trace.failUpload = false;
    const attempts = await Promise.all(
      Array.from({ length: 3 }, () =>
        upload(owner._id, scope, png, 'image/png', key),
      ),
    );
    assert.deepEqual(attempts.map(item => item.status).sort(), [200, 200, 201]);
    const { assetId } = attempts[0]!.body.data.ref;
    assert.ok(attempts.every(item => item.body.data.ref.assetId === assetId));
    assert.equal(storage.size, 1);
    await upload(
      owner._id,
      { purpose: 'COMPANY_LOGO' },
      png,
      'image/png',
      key,
    ).expect(409);
    const remove = (id: unknown) =>
      request(app)
        .delete('/api/v1/media/' + assetId)
        .set('Authorization', authorization(id));
    await remove(customer._id).expect(404);
    trace.failDestroy = true;
    await remove(owner._id).expect(503);
    await link(owner._id, assetId).expect(404);
    trace.failDestroy = false;
    await remove(owner._id).expect(204);
    await remove(owner._id).expect(204);
    assert.equal(storage.size, 0);
    assert.ok(
      (await db.models.mediaAssets.findOne({ assetId }))?.providerDeletedAt,
    );
    assert.ok(!logs.join(' ').includes('sensitive provider failure'));
    assert.ok(!logs.join(' ').includes('local-selected-name'));
  });
});

test('Cloudinary offline signer uses authenticated original download for images and raw PDFs', () => {
  const { config } = fixture();
  assert.equal(createCloudinaryProvider(config), null);
  const provider = createCloudinaryProvider({
    ...config,
    CLOUDINARY_CLOUD_NAME: 'offline-fixture',
    CLOUDINARY_API_KEY: '123456789',
    CLOUDINARY_API_SECRET: 'offline-fixture-only',
  })!;
  const expiration = new Date('2026-12-12T10:00:00.000Z');
  const objects: StoredObject[] = [
    { publicId: 'fixture-image', resourceType: 'image', format: 'webp' },
    { publicId: 'fixture-file.pdf', resourceType: 'raw', format: 'pdf' },
  ];
  for (const object of objects) {
    const url = new URL(provider.signedDownload(object, expiration));
    assert.equal(url.origin, 'https://api.cloudinary.com');
    assert.equal(
      url.pathname,
      '/v1_1/offline-fixture/' + object.resourceType + '/download',
    );
    assert.equal(url.searchParams.get('type'), 'authenticated');
    assert.equal(url.searchParams.get('public_id'), object.publicId);
    assert.equal(
      url.searchParams.get('expires_at'),
      String(expiration.getTime() / 1000),
    );
    assert.match(url.searchParams.get('signature') ?? '', /^[0-9a-f]{64}$/);
  }
});
