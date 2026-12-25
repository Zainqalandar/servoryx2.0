import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import mongoose, { Types } from 'mongoose';
import sharp from 'sharp';
import request from 'supertest';
import { createManagerAccessService } from '../src/modules/access/service';
import {
  databaseStatusFromHello,
  type Database,
} from '../src/configs/database';
import { createInquiryService } from '../src/modules/inquiries/service';
import { inquiryRoutes } from '../src/modules/inquiries/routes';
import { normalizeVoice } from '../src/modules/media/voice';
import { startServer } from '../src/runtime';
import { verificationFixture, fixtureProfile } from './database/companies';
import { hours } from './database/records';
import { fixture } from './helpers';

const root = '/api/v1/inquiries';
const messages = (id: string) => root + '/' + id + '/messages';
type Fixture = Awaited<ReturnType<typeof verificationFixture>>;
type Account = Awaited<ReturnType<Fixture['account']>>;
type Opening = {
  branchServiceId: string;
  requestKey: string;
  body: string;
  attachmentAssetIds?: string[];
};

describe('P14 atomic inquiry and message contracts', () => {
  let f: Fixture;
  let customer: Account;
  let otherCustomer: Account;
  let otherOwner: Account;
  let manager: Account;
  let inherited: Account;
  let membershipId: string;
  let businessMembershipId: string;
  let managerGrantId: string;
  let access: ReturnType<typeof createManagerAccessService>;
  let primary: Awaited<ReturnType<typeof makeBusiness>>;
  let otherCompany: Awaited<ReturnType<typeof makeBusiness>>;
  let siblingBusiness: Awaited<ReturnType<typeof makeBusiness>>;
  let siblingBranch: Awaited<ReturnType<typeof makeBranch>>;
  let png: Buffer;

  async function makeBranch(
    businessId: string,
    serviceId: string,
    name: string,
  ) {
    const branch = await f.db.models.branches.create({
      businessId,
      name,
      address: 'Fixture address',
      contactPhone: '+92211234567',
      countryCode: 'PK',
      city: 'Karachi',
      serviceAreas: ['Central'],
      location: { latitude: 24.86, longitude: 67.01 },
      timezone: 'Asia/Karachi',
      priceCurrencyCode: 'PKR',
      workingHours: hours(),
    });
    const link = await f.db.models.branchServices.create({
      branchId: branch._id,
      serviceId,
      overridePrice: { amount: '0.00', currencyCode: 'PKR' },
    });
    return { branch, link };
  }

  async function makeBusiness(
    companyId: string,
    owner: Account,
    type: 'PLUMBING' | 'ELECTRICAL',
    label: string,
  ) {
    const { businesses, services, mediaAssets } = f.db.models;
    const business = await businesses.create({
      companyId,
      type,
      name: label + ' Business',
      description: 'Test business',
    });
    const asset = await mediaAssets.create({
      assetId: randomUUID(),
      uploaderId: owner.actor._id,
      companyId,
      purpose: 'SERVICE_IMAGE',
      resourceType: 'image',
      visibility: 'PUBLIC',
      mimeType: 'image/jpeg',
      bytes: 128,
    });
    const service = await services.create({
      businessId: business._id,
      name: label + ' Service',
      description: 'Fixture service',
      image: {
        assetId: asset.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      },
      basePrice: { amount: '25.20', currencyCode: 'PKR' },
    });
    return {
      business,
      service,
      ...(await makeBranch(business.id, service.id, label + ' Branch')),
    };
  }

  before(async () => {
    f = await verificationFixture();
    f.routes.use(
      inquiryRoutes(
        createInquiryService(f.db.connection, f.db.models, f.media),
        f.auth.authenticate,
      ),
    );
    access = createManagerAccessService(f.db.connection, f.db.models);
    customer = await f.account('p14-customer', 'CUSTOMER');
    otherCustomer = await f.account('p14-other-customer', 'CUSTOMER');
    otherOwner = await f.account('p14-other-owner');
    const company = await f.companies.updateProfile(
      otherOwner.actor,
      fixtureProfile,
      true,
    );
    const document = await f.stage(otherOwner, 'p14-other-document');
    const submission = await f.companies.submit(
      otherOwner.actor,
      { requestKey: randomUUID(), documentAssetIds: [document.assetId] },
      randomUUID(),
    );
    await f.companies.decide(
      f.admin.actor,
      submission.data.id,
      {
        expectedStatus: 'PENDING_REVIEW',
        action: 'APPROVE',
        note: 'Fixture evidence approved.',
      },
      randomUUID(),
    );
    primary = await makeBusiness(
      f.verified.companyId,
      f.verified.owner,
      'PLUMBING',
      'Primary',
    );
    siblingBranch = await makeBranch(
      primary.business.id,
      primary.service.id,
      'Sibling branch',
    );
    siblingBusiness = await makeBusiness(
      f.verified.companyId,
      f.verified.owner,
      'ELECTRICAL',
      'Sibling',
    );
    otherCompany = await makeBusiness(
      company.id,
      otherOwner,
      'PLUMBING',
      'Other',
    );
    manager = await f.account('p14-branch-manager', 'MANAGER');
    inherited = await f.account('p14-business-manager', 'MANAGER');
    const membership = await f.db.models.companyMemberships.create({
      companyId: f.verified.companyId,
      accountId: manager.actor._id,
    });
    membershipId = membership.id;
    const readOnlyGrant = await f.db.models.accessGrants.create({
      membershipId,
      companyId: f.verified.companyId,
      scope: 'BRANCH',
      targetId: primary.branch._id,
      actions: ['INQUIRY_READ'],
    });
    managerGrantId = readOnlyGrant.id;
    const businessMembership = await f.db.models.companyMemberships.create({
      companyId: f.verified.companyId,
      accountId: inherited.actor._id,
    });
    businessMembershipId = businessMembership.id;
    await f.db.models.accessGrants.create({
      membershipId: businessMembership._id,
      companyId: f.verified.companyId,
      scope: 'BUSINESS',
      targetId: primary.business._id,
      actions: ['INQUIRY_READ', 'INQUIRY_REPLY'],
    });
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#245531' },
    })
      .png()
      .toBuffer();
  });
  after(async () => f?.db.close());

  function opening(branchServiceId = primary.link.id) {
    return {
      branchServiceId,
      requestKey: randomUUID(),
      body: 'Please quote this service.',
    };
  }
  function start(input: Opening = opening(), account = customer) {
    return request(f.app).post(root).set(account.headers).send(input);
  }
  function send(id: string, input: object, account = customer) {
    return request(f.app).post(messages(id)).set(account.headers).send(input);
  }
  function page(path: string, account = customer) {
    return request(f.app).get(path).set(account.headers);
  }
  async function stage(
    owner: Account,
    scope: { branchServiceId: string } | { inquiryId: string },
  ) {
    const upload = request(f.app)
      .post('/api/v1/media')
      .set(owner.headers)
      .field('purpose', 'CHAT_IMAGE')
      .field('requestKey', randomUUID());
    for (const [key, value] of Object.entries(scope)) upload.field(key, value);
    const answer = await upload
      .attach('file', png, {
        filename: 'fixture.png',
        contentType: 'image/png',
      })
      .expect(201);
    return answer.body.data.ref.assetId as string;
  }

  test('accepts only authenticated Customer and derives a stable historical offering snapshot', async () => {
    const input = opening();
    await request(f.app).post(root).send(input).expect(401);
    await start(input, f.verified.owner).expect(403);
    await start({ ...input, body: '  \n' }).expect(400);
    await start(
      Object.assign({}, input, { companyId: f.verified.companyId }),
    ).expect(400);
    await start(opening(String(new Types.ObjectId()))).expect(404);
    const response = await start(input).expect(201);
    const { inquiry, firstMessage } = response.body.data;
    assert.equal(inquiry.customerId, customer.actor.id);
    assert.equal(inquiry.companyId, f.verified.companyId);
    assert.equal(inquiry.businessId, primary.business.id);
    assert.equal(inquiry.branchId, primary.branch.id);
    assert.equal(inquiry.serviceId, primary.service.id);
    assert.equal(inquiry.branchServiceId, primary.link.id);
    assert.deepEqual(inquiry.offering.price, {
      amount: '0.00',
      currencyCode: 'PKR',
    });
    assert.equal(firstMessage.kind, 'TEXT');
    assert.equal(firstMessage.body, input.body);
    assert.equal(firstMessage.senderSide, 'CUSTOMER');
    assert.equal('requestFingerprint' in inquiry, false);
    assert.equal('requestKey' in firstMessage, false);
    const row = await f.db.models.inquiries.findById(inquiry.id).orFail();
    assert.equal(String(row.firstMessageId), firstMessage.id);
    assert.equal(row.offeringSnapshot.price.amount._bsontype, 'Decimal128');
    const events = await f.db.models.pendingEvents.find({ subjectId: row._id });
    assert.deepEqual(
      events.map(event => [event.type, event.status, event.attempts]),
      [['INQUIRY_CREATED', 'PENDING', 0]],
    );
    assert.equal(
      await f.db.models.pendingEvents.countDocuments({
        subjectId: firstMessage.id,
      }),
      0,
    );
  });

  test('first text and restricted staged images commit together; other uploaders or scopes cannot attach', async () => {
    const owned = await stage(customer, { branchServiceId: primary.link.id });
    const otherUploader = await stage(otherCustomer, {
      branchServiceId: primary.link.id,
    });
    const wrongScope = await stage(customer, {
      branchServiceId: siblingBranch.link.id,
    });
    const input = opening();
    const sendWith = (attachmentAssetIds: string[]) =>
      start({ ...input, attachmentAssetIds });
    await sendWith([otherUploader]).expect(403);
    await sendWith([wrongScope]).expect(403);
    await sendWith([owned, owned]).expect(400);
    assert.equal(
      await f.db.models.inquiries.countDocuments({
        requestKey: input.requestKey,
      }),
      0,
    );
    const accepted = await sendWith([owned]).expect(201);
    const result = accepted.body.data;
    assert.equal(result.firstMessage.kind, 'IMAGE');
    assert.equal(result.firstMessage.body, input.body);
    assert.deepEqual(result.firstMessage.attachments, [
      {
        assetId: owned,
        resourceType: 'image',
        visibility: 'RESTRICTED',
      },
    ]);
    const asset = await f.db.models.mediaAssets
      .findOne({ assetId: owned })
      .orFail();
    assert.equal(asset.status, 'ATTACHED');
    assert.equal(String(asset.targetId), result.firstMessage.id);
    assert.deepEqual((await sendWith([owned]).expect(200)).body.data, result);
    await sendWith([]).expect(409);
    await start({
      ...opening(),
      attachmentAssetIds: [owned],
    }).expect(403);
    const mediaPath = '/api/v1/media/' + owned + '/access';
    await request(f.app).post(mediaPath).expect(404);
    await request(f.app).post(mediaPath).set(otherCustomer.headers).expect(404);
    await request(f.app).post(mediaPath).set(otherOwner.headers).expect(404);
    await request(f.app)
      .post(mediaPath)
      .set(f.verified.owner.headers)
      .expect(200);
  });

  test('scopes WAV notes to a participant and inquiry, derives playback data and replays safely', async () => {
    const sender = await f.account('voice-notes', 'CUSTOMER');
    const reply = (target: string, input: object, as = sender) =>
      send(target, input, as);
    const id = (await start(opening(), sender).expect(201)).body.data.inquiry
      .id;
    const other = (await start(opening(), sender).expect(201)).body.data.inquiry
      .id;
    const wave = Buffer.alloc(32044);
    wave.write('RIFF');
    wave.writeUInt32LE(wave.length - 8, 4);
    wave.write('WAVEfmt ', 8);
    wave.writeUInt32LE(16, 16);
    wave.writeUInt16LE(1, 20);
    wave.writeUInt16LE(1, 22);
    wave.writeUInt32LE(16000, 24);
    wave.writeUInt32LE(32000, 28);
    wave.writeUInt16LE(2, 32);
    wave.writeUInt16LE(16, 34);
    wave.write('data', 36);
    wave.writeUInt32LE(32000, 40);
    wave.writeInt16LE(20000, 44);
    const withMetadata = Buffer.concat([
      wave.subarray(0, 36),
      Buffer.from([74, 85, 78, 75, 1, 0, 0, 0, 93, 0]),
      wave.subarray(36),
    ]);
    withMetadata.writeUInt32LE(withMetadata.length - 8, 4);
    assert.deepEqual(normalizeVoice(withMetadata).buffer, wave);
    const resized = (bytes: number) => {
      const file = Buffer.alloc(bytes + 44);
      wave.copy(file, 0, 0, 44);
      file.writeUInt32LE(file.length - 8, 4);
      file.writeUInt32LE(bytes, 40);
      return file;
    };
    assert.throws(() => normalizeVoice(resized(15998)));
    assert.throws(() => normalizeVoice(resized(3840002)));
    assert.equal(normalizeVoice(resized(16000)).voice.durationMs, 500);
    assert.equal(normalizeVoice(resized(3840000)).voice.durationMs, 120000);
    const uploadKey = randomUUID();
    const upload = (file: Buffer, account = sender, field = 'inquiryId') =>
      request(f.app)
        .post('/api/v1/media')
        .set(account.headers)
        .field('purpose', 'CHAT_VOICE')
        .field(field, id)
        .field('requestKey', uploadKey)
        .attach('file', file, {
          filename: 'note.wav',
          contentType: 'audio/wav',
        });
    await upload(wave, otherCustomer).expect(403);
    await upload(wave, sender, 'branchServiceId').expect(400);
    await upload(png).expect(415);
    assert.throws(() => normalizeVoice(wave.subarray(0, 60)));
    assert.throws(() => normalizeVoice(Buffer.alloc(4 * 1024 * 1024 + 1)));
    const stereo = Buffer.from(wave);
    stereo.writeUInt16LE(2, 22);
    assert.throws(() => normalizeVoice(stereo));
    const { ref } = (await upload(wave).expect(201)).body.data;
    assert.equal(ref.resourceType, 'raw');
    assert.equal(ref.visibility, 'RESTRICTED');
    assert.deepEqual((await upload(wave).expect(200)).body.data.ref, ref);
    const note = {
      kind: 'VOICE',
      requestKey: randomUUID(),
      attachmentAssetIds: [ref.assetId],
    };
    await reply(id, { ...note, kind: 'IMAGE' }).expect(403);
    await reply(id, { ...note, attachmentAssetIds: [] }).expect(400);
    await reply(id, { ...note, body: 'Unexpected' }).expect(400);
    await reply(other, note).expect(403);
    await reply(id, note, f.verified.owner).expect(403);
    const saved = (await reply(id, note).expect(201)).body.data;
    assert.equal(saved.voice.durationMs, 1000);
    assert.equal(saved.voice.waveform.length, 32);
    assert.equal(saved.voice.waveform[0], 100);
    assert.equal(saved.voice.waveform[1], 0);
    assert.equal(saved.body, null);
    assert.deepEqual((await reply(id, note).expect(200)).body.data, saved);
    await reply(id, { ...note, attachmentAssetIds: ['different'] }).expect(409);
    await reply(id, { ...note, requestKey: randomUUID() }).expect(403);
    const path = '/api/v1/media/' + ref.assetId + '/access';
    for (const user of [otherCustomer, otherOwner, f.admin])
      await request(f.app).post(path).set(user.headers).expect(404);
    const ticket = await request(f.app)
      .post(path)
      .set(f.verified.owner.headers)
      .expect(200);
    assert.equal(ticket.body.data.mimeType, 'audio/wav');
    const timeline = await page(
      root + '/' + id + '/timeline',
      f.verified.owner,
    ).expect(200);
    assert.deepEqual(timeline.body.data.items[0].message, saved);
    const inbox = await page('/api/v1/conversations', sender).expect(200);
    assert.deepEqual(inbox.body.data.items[0].message.voice, saved.voice);
  });

  test('validates message kinds, image conversation scope and company-only decimal quotations', async () => {
    const first = await start().expect(201);
    const id = first.body.data.inquiry.id;
    const second = await start().expect(201);
    const assetId = await stage(customer, { inquiryId: id });
    const quote = {
      kind: 'QUOTATION',
      requestKey: randomUUID(),
      quotation: {
        price: { amount: '0.00', currencyCode: 'USD' },
        estimateText: 'Estimated inspection.',
      },
    };
    await send(id, quote).expect(403);
    await send(id, {
      kind: 'TEXT',
      requestKey: randomUUID(),
      body: '   ',
    }).expect(400);
    await send(id, {
      kind: 'IMAGE',
      requestKey: randomUUID(),
      attachmentAssetIds: [],
    }).expect(400);
    const image = {
      kind: 'IMAGE',
      requestKey: randomUUID(),
      attachmentAssetIds: [assetId],
    };
    await send(second.body.data.inquiry.id, image).expect(403);
    const savedImage = await send(id, image).expect(201);
    assert.equal(savedImage.body.data.kind, 'IMAGE');
    assert.equal(savedImage.body.data.body, null);
    assert.deepEqual(
      (await send(id, image).expect(200)).body.data,
      savedImage.body.data,
    );
    const company = f.verified.owner;
    await send(
      id,
      {
        ...quote,
        quotation: {
          ...quote.quotation,
          price: { amount: 1, currencyCode: 'USD' },
        },
      },
      company,
    ).expect(400);
    const saved = await send(id, quote, company).expect(201);
    assert.equal(saved.body.data.senderSide, 'COMPANY');
    assert.deepEqual(saved.body.data.quotation, {
      ...quote.quotation,
      validityNote: null,
    });
    const reordered = {
      quotation: {
        estimateText: '  Estimated inspection.  ',
        price: { currencyCode: 'USD', amount: '0.00' },
      },
      requestKey: quote.requestKey,
      kind: 'QUOTATION',
    };
    assert.deepEqual(
      (await send(id, reordered, company).expect(200)).body.data,
      saved.body.data,
    );
    const changed = await send(
      id,
      { ...quote, quotation: { ...quote.quotation, estimateText: 'Changed.' } },
      company,
    ).expect(409);
    assert.equal(changed.body.error.code, 'IDEMPOTENCY_CONFLICT');
    for (const result of [savedImage, saved]) {
      const event = await f.db.models.pendingEvents
        .findOne({ subjectId: result.body.data.id })
        .orFail();
      assert.equal(event.type, 'MESSAGE_CREATED');
      assert.equal(event.status, 'PENDING');
    }
  });

  test('20 concurrent openings and 20 concurrent replies converge on one result each', async () => {
    const input = opening();
    const requests = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        start(
          index % 2
            ? {
                ...input,
                body: '  ' + input.body + '  ',
                attachmentAssetIds: [],
              }
            : input,
        ),
      ),
    );
    assert.equal(requests.filter(r => r.status === 201).length, 1);
    assert.equal(
      requests.filter(r => r.status === 200).length,
      19,
      JSON.stringify(requests.map(r => [r.status, r.body.error?.code])),
    );
    const original = requests[0]!.body.data;
    for (const result of requests) assert.deepEqual(result.body.data, original);
    const id: string = original.inquiry.id;
    const later = {
      requestKey: randomUUID(),
      body: 'Reply to an accepted inquiry.',
      kind: 'TEXT',
    };
    const replies = await Promise.all(
      Array.from({ length: 20 }, () => send(id, later)),
    );
    assert.equal(replies.filter(r => r.status === 201).length, 1);
    assert.equal(replies.filter(r => r.status === 200).length, 19);
    for (const result of replies)
      assert.deepEqual(result.body.data, replies[0]!.body.data);
    const replyId = replies[0]!.body.data.id;
    assert.equal(
      await f.db.models.inquiries.countDocuments({
        customerId: customer.actor._id,
        requestKey: input.requestKey,
      }),
      1,
    );
    assert.equal(
      await f.db.models.messages.countDocuments({ inquiryId: id }),
      2,
    );
    assert.equal(
      await f.db.models.pendingEvents.countDocuments({
        subjectId: { $in: [id, replyId] },
      }),
      2,
    );
    assert.equal(
      (
        await start({
          ...input,
          branchServiceId: siblingBranch.link.id,
        }).expect(409)
      ).body.error.code,
      'IDEMPOTENCY_CONFLICT',
    );
    assert.equal(
      (await send(id, { ...later, body: 'Changed.' }).expect(409)).body.error
        .code,
      'IDEMPOTENCY_CONFLICT',
    );
    const competing = { ...later, requestKey: randomUUID() };
    const mixed = await Promise.all([
      send(id, competing),
      send(id, { ...competing, body: 'Other competing content.' }),
    ]);
    assert.deepEqual(mixed.map(res => res.status).sort(), [201, 409]);
    assert.equal(
      mixed.find(res => res.status === 409)?.body.error.code,
      'IDEMPOTENCY_CONFLICT',
    );
    assert.deepEqual((await start(input).expect(200)).body.data, original);
    assert.deepEqual(
      (await send(id, later).expect(200)).body.data,
      replies[0]!.body.data,
    );
  });

  test('a real pending-event insert failure rolls back inquiry, message and media association', async () => {
    const initial = opening();
    const existing = await start().expect(201);
    const id = existing.body.data.inquiry.id;
    const assetId = await stage(customer, { branchServiceId: primary.link.id });
    const replyAsset = await stage(customer, { inquiryId: id });
    const firstPayload = { ...initial, attachmentAssetIds: [assetId] };
    const later = {
      kind: 'IMAGE',
      requestKey: randomUUID(),
      attachmentAssetIds: [replyAsset],
    };
    const db = f.db.connection.db!;
    const events = await f.db.models.pendingEvents.countDocuments();
    const originalMessages = await f.db.models.messages.countDocuments();
    await db.command({
      collMod: 'pendingEvents',
      validator: { status: 'PROCESSED' },
    });
    try {
      await start(firstPayload).expect(500);
      await send(id, later).expect(500);
      assert.equal(await f.db.models.pendingEvents.countDocuments(), events);
      assert.equal(
        await f.db.models.messages.countDocuments(),
        originalMessages,
      );
      assert.equal(
        await f.db.models.inquiries.countDocuments({
          requestKey: initial.requestKey,
        }),
        0,
      );
      for (const uploaded of [assetId, replyAsset]) {
        const asset = await f.db.models.mediaAssets
          .findOne({ assetId: uploaded })
          .orFail();
        assert.equal(asset.status, 'UPLOADED');
        assert.equal(asset.targetId, undefined);
      }
    } finally {
      await db.command({ collMod: 'pendingEvents', validator: {} });
    }
    await start(firstPayload).expect(201);
    await send(id, later).expect(201);
  });

  test('groups by customer and branch, paginates the timeline, keeps reads personal and team replies shared', async () => {
    const api = '/api/v1/conversations';
    const otherCustomer = await f.account('branch-chat-customer', 'CUSTOMER');
    otherCustomer.actor.name = 'Branch Chat Tester';
    await otherCustomer.actor.save();
    const owner = f.verified.owner;
    const scope = { businessId: primary.business.id };
    const anotherService = await f.db.models.services.create({
      ...scope,
      name: 'Kitchen plumbing inspection',
      description: 'Another service at the same branch',
      image: primary.service.image,
      basePrice: { amount: '1200.00', currencyCode: 'PKR' },
    });
    const anotherOffering = await f.db.models.branchServices.create({
      branchId: primary.branch.id,
      serviceId: anotherService._id,
    });
    const first = (await start(opening(), otherCustomer).expect(201)).body.data;
    const second = (
      await start(opening(anotherOffering.id), otherCustomer).expect(201)
    ).body.data;
    const sibling = (
      await start(opening(siblingBranch.link.id), otherCustomer).expect(201)
    ).body.data;
    const older = first.inquiry.id;
    const newer = second.inquiry.id;
    const timeline = root + '/' + older + '/timeline';
    const read = (
      id: string,
      messageId: string,
      actor: Account,
      status?: 'DELIVERED',
    ) =>
      request(f.app)
        .post(root + '/' + id + '/read')
        .set(actor.headers)
        .send({ messageId, status });
    const firstReceipt = async () =>
      (await page(timeline, otherCustomer).expect(200)).body.data.items.find(
        (item: { message: { id: string } }) =>
          item.message.id === first.firstMessage.id,
      ).receipt;
    await page(api, f.admin).expect(403);
    await page(api, manager).expect(400);
    await page(timeline, customer).expect(404);
    await page(timeline, otherOwner).expect(404);
    await page(root + '/' + sibling.inquiry.id + '/timeline', manager).expect(
      404,
    );
    const list = (
      await page(api, otherCustomer).query({ limit: 1 }).expect(200)
    ).body.data;
    assert.equal(list.items[0].inquiry.id, sibling.inquiry.id);
    const rest = (
      await page(api, otherCustomer)
        .query({ cursor: list.page.nextCursor })
        .expect(200)
    ).body.data;
    assert.equal(rest.items.length, 1);
    assert.equal(rest.items[0].inquiry.id, newer);
    assert.equal(rest.items[0].identity.customerName, null);
    const options = (
      await page(api + '/branches', manager)
        .query(scope)
        .expect(200)
    ).body.data;
    assert.deepEqual(
      options.items.map((i: { id: string }) => i.id),
      [primary.branch.id],
    );
    const filters = { ...scope, q: otherCustomer.actor.name };
    const inbox = async (actor: Account, filter = 'all') =>
      (
        await page(api, actor)
          .query({ ...filters, filter })
          .expect(200)
      ).body.data;
    assert.equal((await inbox(manager)).unreadMessages, 2);
    assert.equal(await firstReceipt(), 'SENT');
    await read(older, first.firstMessage.id, otherCustomer, 'DELIVERED').expect(
      404,
    );
    await read(older, first.firstMessage.id, customer, 'DELIVERED').expect(404);
    await read(older, second.firstMessage.id, manager, 'DELIVERED').expect(404);
    await Promise.all(
      [1, 2].map(() =>
        read(older, first.firstMessage.id, manager, 'DELIVERED').expect(200),
      ),
    );
    assert.equal(await firstReceipt(), 'DELIVERED');
    assert.equal((await inbox(manager)).unreadMessages, 2);
    await read(older, second.firstMessage.id, manager).expect(404);
    await read(older, first.firstMessage.id, customer).expect(404);
    await Promise.all(
      [1, 2].map(() => read(older, first.firstMessage.id, manager).expect(200)),
    );
    await read(older, first.firstMessage.id, manager, 'DELIVERED').expect(200);
    assert.equal(await firstReceipt(), 'SEEN');
    assert.equal((await inbox(manager, 'unread')).unreadMessages, 1);
    assert.equal((await inbox(owner, 'unread')).unreadMessages, 3);
    const reply = (
      await send(
        older,
        { kind: 'TEXT', body: 'Team reply', requestKey: randomUUID() },
        inherited,
      ).expect(201)
    ).body.data;
    assert.equal((await inbox(manager, 'unanswered')).items.length, 0);
    assert.equal((await inbox(manager)).items[0].staff.role, 'MANAGER');
    const updated = (
      await page(api, otherCustomer).query({ filter: 'unread' }).expect(200)
    ).body.data;
    assert.equal(updated.items[0].message.id, reply.id);
    assert.equal(updated.items[0].staff, null);
    assert.equal(updated.unreadMessages, 1);
    const head = (
      await page(timeline, otherCustomer).query({ limit: 2 }).expect(200)
    ).body.data;
    assert.deepEqual(
      head.items.map((r: { message: { id: string } }) => r.message.id),
      [reply.id, second.firstMessage.id],
    );
    const tail = (
      await page(timeline, otherCustomer)
        .query({ cursor: head.page.nextCursor })
        .expect(200)
    ).body.data;
    assert.equal(tail.items.length, 1);
    assert.equal(tail.items[0].first, true);
    const topics = (
      await page(root + '/' + older + '/discussions', otherCustomer).expect(200)
    ).body.data;
    assert.equal(topics.items.length, 2);
    assert.equal(topics.items[1].inquiry.branchServiceId, anotherOffering.id);
    const byService = (
      await page(api, otherCustomer)
        .query({ q: 'Kitchen plumbing' })
        .expect(200)
    ).body.data;
    assert.equal(byService.items.length, 1);
    assert.equal(byService.items[0].message.id, reply.id);
    await page(root + '/' + older + '/discussions', otherCustomer)
      .query({ kind: 'IMAGE' })
      .expect(400);
    await read(older, reply.id, otherCustomer).expect(200);
    await read(older, first.firstMessage.id, otherCustomer).expect(200);
    assert.equal(
      (await page(api, otherCustomer).expect(200)).body.data.unreadMessages,
      0,
    );
    assert.equal(
      (await page(api, otherCustomer).query({ q: '.*' }).expect(200)).body.data
        .items.length,
      0,
    );
  });

  test('applies live tenant, Manager branch/action, inherited business and Admin restrictions', async () => {
    const id = (await start().expect(201)).body.data.inquiry.id;
    const sister = (await start(opening(siblingBranch.link.id)).expect(201))
      .body.data.inquiry.id;
    const other = (await start(opening(otherCompany.link.id)).expect(201)).body
      .data.inquiry.id;
    const electrical = (
      await start(opening(siblingBusiness.link.id)).expect(201)
    ).body.data.inquiry.id;
    const otherOwn = (await start(opening(), otherCustomer).expect(201)).body
      .data.inquiry.id;
    const body = {
      kind: 'TEXT',
      requestKey: randomUUID(),
      body: 'Scoped reply',
    };
    for (const denied of [otherCustomer, otherOwner, f.admin]) {
      await page(root + '/' + id, denied).expect(404);
      await page(messages(id), denied).expect(404);
      await send(id, body, denied).expect(404);
    }
    await page(root, f.admin).expect(403);
    await page(root, manager).expect(400);
    await page(root, manager)
      .query({ businessId: siblingBusiness.business.id })
      .expect(403);
    await page(root, manager)
      .query({ businessId: otherCompany.business.id })
      .expect(403);
    const inbox = await page(root, manager)
      .query({ businessId: primary.business.id, limit: 50 })
      .expect(200);
    assert.ok(
      inbox.body.data.items.some((item: { id: string }) => item.id === id),
    );
    assert.ok(
      inbox.body.data.items.every(
        (item: { branchId: string }) => item.branchId === primary.branch.id,
      ),
    );
    const foreignBranch = await page(root, manager)
      .query({
        businessId: primary.business.id,
        branchId: siblingBranch.branch.id,
      })
      .expect(200);
    assert.deepEqual(foreignBranch.body.data.items, []);
    for (const target of [sister, electrical, other])
      await page(messages(target), manager).expect(404);
    await page(messages(id), manager).expect(200);
    await send(id, body, manager).expect(404);
    await page(messages(sister), inherited).expect(200);
    await page(messages(electrical), inherited).expect(404);
    const quote = {
      kind: 'QUOTATION',
      requestKey: randomUUID(),
      quotation: {
        price: { amount: '10.30', currencyCode: 'PKR' },
        estimateText: 'Fixture estimate.',
      },
    };
    await send(sister, quote, inherited).expect(201);
    const ownInbox = await page(root, customer)
      .query({ limit: 50 })
      .expect(200);
    assert.ok(
      ownInbox.body.data.items.every(
        (item: { customerId: string }) => item.customerId === customer.actor.id,
      ),
    );
    const ownerInbox = await page(root, f.verified.owner)
      .query({ limit: 50 })
      .expect(200);
    assert.ok(
      ownerInbox.body.data.items.some(
        (item: { id: string }) => item.id === otherOwn,
      ),
    );
    assert.ok(
      ownerInbox.body.data.items.every(
        (item: { companyId: string }) =>
          item.companyId === f.verified.companyId,
      ),
    );

    await access.revokeGrant(
      f.verified.owner.actor,
      membershipId,
      managerGrantId,
      randomUUID(),
    );
    await page(messages(id), manager).expect(404);
    await page(root + '/' + id + '/timeline', manager).expect(404);
    await page('/api/v1/conversations', manager)
      .query({ businessId: primary.business.id })
      .expect(403);
    await page(root, manager)
      .query({ businessId: primary.business.id })
      .expect(403);
    await access.revokeMembership(
      f.verified.owner.actor,
      businessMembershipId,
      randomUUID(),
    );
    await send(sister, quote, inherited).expect(404);
  });

  test('keeps accepted history and matching retries after an offering is deactivated', async () => {
    const input = opening(siblingBusiness.link.id);
    const accepted = (await start(input).expect(201)).body.data;
    const link = await f.db.models.branchServices
      .findById(siblingBusiness.link._id)
      .orFail();
    const branch = await f.db.models.branches
      .findById(siblingBusiness.branch._id)
      .orFail();
    const service = await f.db.models.services
      .findById(siblingBusiness.service._id)
      .orFail();
    const company = await f.db.models.companies
      .findById(f.verified.companyId)
      .orFail();
    company.active = false;
    await company.save();
    try {
      await start(opening(siblingBusiness.link.id)).expect(404);
      await page(root + '/' + accepted.inquiry.id).expect(200);
      await page(messages(accepted.inquiry.id), f.verified.owner).expect(404);
    } finally {
      company.active = true;
      await company.save();
    }
    link.enabled = false;
    await link.save();
    await start(opening(siblingBusiness.link.id)).expect(404);
    service.name = 'Renamed unavailable service';
    service.active = false;
    await service.save();
    branch.active = false;
    await branch.save();
    const detail = await page(root + '/' + accepted.inquiry.id).expect(200);
    assert.deepEqual(detail.body.data, accepted.inquiry);
    assert.deepEqual((await start(input).expect(200)).body.data, accepted);
    await page(messages(accepted.inquiry.id), f.verified.owner).expect(200);
    await send(
      accepted.inquiry.id,
      { kind: 'TEXT', requestKey: randomUUID(), body: 'Historical reply.' },
      f.verified.owner,
    ).expect(201);
  });

  test('uses createdAt and id tie-breakers for bounded inbox and history pages', async () => {
    const pagingBranch = await makeBranch(
      otherCompany.business.id,
      otherCompany.service.id,
      'Paging fixture',
    );
    const ids: string[] = [];
    for (let i = 0; i < 3; i++)
      ids.push(
        (await start(opening(pagingBranch.link.id)).expect(201)).body.data
          .inquiry.id,
      );
    const time = new Date('2026-12-12T12:00:00.000Z');
    // Force same millisecond in the disposable DB to exercise both cursor keys.
    await f.db.connection
      .db!.collection('inquiries')
      .updateMany(
        { _id: { $in: ids.map(id => new Types.ObjectId(id)) } },
        { $set: { createdAt: time } },
      );
    const inbox = (cursor?: string) =>
      page(root).query({
        branchId: pagingBranch.branch.id,
        limit: 1,
        ...(cursor ? { cursor } : {}),
      });
    const first = (await inbox().expect(200)).body.data;
    const second = (await inbox(first.page.nextCursor).expect(200)).body.data;
    const third = (await inbox(second.page.nextCursor).expect(200)).body.data;
    assert.equal(third.page.nextCursor, null);
    assert.deepEqual(
      [first, second, third].map(data => data.items[0].id),
      ids.sort().reverse(),
    );
    const id = first.items[0].id;
    for (let i = 0; i < 2; i++)
      await send(id, {
        kind: 'TEXT',
        requestKey: randomUUID(),
        body: 'Message ' + i,
      }).expect(201);
    await f.db.connection
      .db!.collection('messages')
      .updateMany(
        { inquiryId: new Types.ObjectId(id) },
        { $set: { createdAt: time } },
      );
    const firstMessages = (
      await page(messages(id)).query({ limit: 2 }).expect(200)
    ).body.data;
    const nextMessages = (
      await page(messages(id))
        .query({ limit: 2, cursor: firstMessages.page.nextCursor })
        .expect(200)
    ).body.data;
    const order = [...firstMessages.items, ...nextMessages.items].map(
      item => item.id,
    );
    assert.equal(new Set(order).size, 3);
    assert.deepEqual(order, [...order].sort().reverse());
    assert.equal(nextMessages.page.nextCursor, null);
    await page(messages(id), otherCustomer)
      .query({ cursor: firstMessages.page.nextCursor })
      .expect(404);
    await page(messages(id)).query({ limit: 51 }).expect(400);
    await page(root).query({ cursor: 'invalid' }).expect(400);
  });

  test('production entry point mounts inquiry routes with auth and replica-set writes', async () => {
    const { config, logger } = fixture();
    const connection = mongoose.createConnection();
    const uri = f.db.replica.getUri(f.db.connection.name);
    // The smoke listener owns this connection. The fixture closes its own connection.
    const database: Database = {
      connection,
      async connect() {
        await connection.openUri(uri, { autoCreate: false, autoIndex: false });
      },
      async status() {
        return databaseStatusFromHello(
          await connection.db!.admin().command({ hello: 1 }),
        );
      },
      async disconnect() {
        await connection.close();
      },
    };
    const runtime = await startServer(
      { ...config, HOST: '127.0.0.1', PORT: 0 },
      logger,
      database,
    );
    try {
      const client = request(runtime.server);
      const customerSession = await client
        .post('/api/v1/auth/register')
        .send({
          name: 'Runtime fixture Customer',
          email: 'p14-runtime@example.test',
          password: randomUUID(),
          role: 'CUSTOMER',
          audience: 'CUSTOMER',
        })
        .expect(201);
      const bearer = 'Bearer ' + customerSession.body.data.accessToken;
      const input = opening();
      const created = await client
        .post(root)
        .set('Authorization', bearer)
        .send(input)
        .expect(201);
      const id = created.body.data.inquiry.id;
      const result = await client
        .get(messages(id))
        .set('Authorization', bearer)
        .expect(200);
      assert.equal(
        result.body.data.items[0].id,
        created.body.data.firstMessage.id,
      );
      assert.equal(
        await f.db.models.pendingEvents.countDocuments({ subjectId: id }),
        1,
      );
    } finally {
      assert.equal(await runtime.shutdown(), true);
    }
  });
});
