import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { Types } from 'mongoose';
import request from 'supertest';
import { verificationFixture, fixtureProfile } from './database/companies';
import { graph } from './database/records';
import { AppError } from '../src/shared/errors';
import { discoverableCompany } from '../src/modules/companies/eligibility';
import { createCompanyService } from '../src/modules/companies/service';

const ownerPath = '/api/v1/owner/company';
const history = ownerPath + '/verification-submissions';
const adminPath = '/api/v1/admin/verification-submissions';

describe('company verification on an isolated replica set', () => {
  let f: Awaited<ReturnType<typeof verificationFixture>>;
  before(async () => {
    f = await verificationFixture();
  });
  after(async () => f?.db.close());

  const submitBody = (assetId: string, previousSubmissionId?: string) => ({
    requestKey: randomUUID(),
    documentAssetIds: [assetId],
    ...(previousSubmissionId ? { previousSubmissionId } : {}),
  });
  const decideBody = (action: string) => ({
    action,
    expectedStatus: 'PENDING_REVIEW',
    note: 'Review of synthetic evidence.',
  });
  function decision(id: string) {
    return request(f.app)
      .post(`${adminPath}/${id}/decision`)
      .set(f.admin.headers);
  }
  async function draft(label: string) {
    const owner = await f.account(label);
    const res = await request(f.app)
      .post(ownerPath)
      .set(owner.headers)
      .send(fixtureProfile)
      .expect(201);
    const document = await f.stage(owner, label + '-document');
    return { owner, id: res.body.data.id as string, document };
  }

  test('role-gates draft creation, normalizes profile data and enforces one company per owner', async () => {
    const owner = await f.account('profile-owner');
    const customer = await f.account('profile-customer', 'CUSTOMER');
    await request(f.app).post(ownerPath).send(fixtureProfile).expect(401);
    await request(f.app)
      .post(ownerPath)
      .set(customer.headers)
      .send(fixtureProfile)
      .expect(403);
    await request(f.app).get(ownerPath).set(owner.headers).expect(404);
    await request(f.app)
      .post(ownerPath)
      .set(owner.headers)
      .send({ ...fixtureProfile, verificationStatus: 'VERIFIED' })
      .expect(400);
    for (const fields of [
      { employeeCount: -1 },
      { employeeCount: 1.5 },
      { employeeCount: 1000001 },
      { contactEmail: 'invalid' },
      { contactPhone: '555' },
      { contactPhone: '123abc789' },
      { name: '   ' },
      { address: '' },
    ])
      await request(f.app)
        .post(ownerPath)
        .set(owner.headers)
        .send({ ...fixtureProfile, ...fields })
        .expect(400);
    const logo = await f.stage(owner, 'profile-logo', 'COMPANY_LOGO');
    const res = await request(f.app)
      .post(ownerPath)
      .set(owner.headers)
      .send({
        ...fixtureProfile,
        name: ' Normalized company ',
        employeeCount: 0,
        contactPhone: '+92 (21) 1234-567',
        contactEmail: ' Team@EXAMPLE.TEST ',
        logoAssetId: logo.assetId,
      })
      .expect(201);
    assert.equal(res.body.data.name, 'Normalized company');
    assert.equal(res.body.data.contactEmail, 'team@example.test');
    assert.equal(res.body.data.contactPhone, '+92211234567');
    assert.equal(res.body.data.employeeCount, 0);
    assert.equal(res.body.data.verificationStatus, 'DRAFT');
    assert.equal(res.body.data.discoverable, false);
    const logoRow = await f.db.models.mediaAssets.findById(logo._id);
    assert.equal(String(logoRow?.targetId), res.body.data.id);
    assert.equal(logoRow?.status, 'ATTACHED');
    await request(f.app)
      .post('/api/v1/media/' + logo.assetId + '/access')
      .expect(404);
    await request(f.app)
      .post(ownerPath)
      .set(owner.headers)
      .send(fixtureProfile)
      .expect(409);
    await request(f.app)
      .patch(ownerPath)
      .set(owner.headers)
      .send({ logoAssetId: null, employeeCount: 3 })
      .expect(200);
    const current = await request(f.app)
      .get(ownerPath)
      .set(owner.headers)
      .expect(200);
    assert.equal(current.body.data.logo, null);
    assert.equal(current.body.data.employeeCount, 3);
  });

  test('rejects foreign, invalid or duplicate evidence without changing company state', async () => {
    const current = await draft('evidence-owner');
    const logo = await f.stage(
      current.owner,
      'evidence-wrong-purpose',
      'COMPANY_LOGO',
    );
    const call = () => request(f.app).post(history).set(current.owner.headers);
    const invalid = [f.pending.document.assetId, logo.assetId, 'unavailable'];
    for (const assetId of invalid)
      await call().send(submitBody(assetId)).expect(400);
    await call()
      .send({
        ...submitBody(current.document.assetId),
        documentAssetIds: Array(2).fill(current.document.assetId),
      })
      .expect(400);
    await call()
      .send({ ...submitBody(current.document.assetId), documentAssetIds: [] })
      .expect(400);
    await call()
      .send({
        ...submitBody(current.document.assetId),
        companyId: f.pending.companyId,
      })
      .expect(400);
    const company = await f.db.models.companies.findById(current.id);
    assert.equal(company?.verificationStatus, 'DRAFT');
    company!.contactPhone = '000';
    await company!.save();
    await call().send(submitBody(current.document.assetId)).expect(400);
    assert.equal(
      await f.db.models.verificationSubmissions.countDocuments({
        companyId: current.id,
      }),
      0,
    );
    assert.equal(
      await f.db.models.auditLogs.countDocuments({ companyId: current.id }),
      0,
    );
  });

  test('rolls back submitted state and the first attachment if another attachment fails', async () => {
    const current = await draft('rollback-owner');
    const second = await f.stage(current.owner, 'rollback-second-document');
    const service = createCompanyService(f.db.connection, f.db.models, {
      async attach(...args) {
        if (args[1] === second.assetId)
          throw new Error('test attachment failure');
        return f.media.attach(...args);
      },
    });
    await assert.rejects(
      service.submit(
        current.owner.actor,
        {
          requestKey: randomUUID(),
          documentAssetIds: [current.document.assetId, second.assetId],
        },
        randomUUID(),
      ),
      /test attachment failure/,
    );
    assert.equal(
      (await f.db.models.companies.findById(current.id))?.verificationStatus,
      'DRAFT',
    );
    assert.equal(
      (await f.db.models.mediaAssets.findById(current.document._id))?.status,
      'UPLOADED',
    );
    assert.equal(
      await f.db.models.verificationSubmissions.countDocuments({
        companyId: current.id,
      }),
      0,
    );
    assert.equal(
      await f.db.models.auditLogs.countDocuments({ companyId: current.id }),
      0,
    );
  });

  test('serializes pending attempts, replays the same key, and preserves a corrected revision and its evidence', async () => {
    const current = await draft('revision-owner');
    const submit = () =>
      request(f.app).post(history).set(current.owner.headers);
    const firstBody = submitBody(current.document.assetId);
    const raced = await Promise.all([
      submit().send(firstBody),
      submit().send(firstBody),
      submit().send(submitBody(current.document.assetId)),
    ]);
    assert.equal(raced.filter(result => result.status === 201).length, 1);
    // The different-key request can win. Use its persisted key for the explicit replay.
    assert.ok(raced.every(result => [200, 201, 409].includes(result.status)));
    const first = raced.find(result => result.status === 201)!.body.data;
    const saved = (await f.db.models.verificationSubmissions.findById(
      first.id,
    ))!;
    const firstAudit = await f.db.models.auditLogs.find({
      companyId: current.id,
    });
    assert.equal(firstAudit.length, 1);
    const replay = await submit()
      .send({ ...firstBody, requestKey: saved.requestKey })
      .expect(200);
    assert.equal(replay.body.data.id, first.id);
    await submit()
      .send({
        ...firstBody,
        requestKey: saved.requestKey,
        documentAssetIds: ['different'],
      })
      .expect(409);
    await request(f.app)
      .patch(ownerPath)
      .set(current.owner.headers)
      .send({ employeeCount: 30 })
      .expect(409);
    await decision(first.id)
      .send({ ...decideBody('REQUEST_CORRECTION'), expectedStatus: 'APPROVED' })
      .expect(400);
    const corrected = await decision(first.id)
      .send(decideBody('REQUEST_CORRECTION'))
      .expect(200);
    assert.equal(
      corrected.body.data.company.verificationStatus,
      'CORRECTION_REQUIRED',
    );
    assert.equal(corrected.body.data.submission.status, 'CORRECTION_REQUIRED');
    await decision(first.id).send(decideBody('APPROVE')).expect(409);
    await submit().send(submitBody(current.document.assetId)).expect(409);
    await submit()
      .send(submitBody(current.document.assetId, f.pending.submissionId))
      .expect(409);
    await request(f.app)
      .patch(ownerPath)
      .set(current.owner.headers)
      .send({ employeeCount: 30 })
      .expect(200);

    const replacement = await f.stage(current.owner, 'revision-new-document');
    const next = await submit()
      .send({
        ...submitBody(replacement.assetId, first.id),
        documentAssetIds: [current.document.assetId, replacement.assetId],
      })
      .expect(201);
    assert.equal(next.body.data.revision, 2);
    assert.equal(next.body.data.previousSubmissionId, first.id);
    assert.equal(next.body.data.profile.employeeCount, 30);
    assert.equal(
      String(
        (await f.db.models.mediaAssets.findById(current.document._id))
          ?.targetId,
      ),
      first.id,
    );
    assert.equal(
      String(
        (await f.db.models.mediaAssets.findById(replacement._id))?.targetId,
      ),
      next.body.data.id,
    );
    const old = await request(f.app)
      .get(`${history}/${first.id}`)
      .set(current.owner.headers)
      .expect(200);
    assert.equal(
      old.body.data.profile.employeeCount,
      fixtureProfile.employeeCount,
    );
    assert.equal(old.body.data.documentCount, 1);
    assert.equal(
      old.body.data.decisionNote,
      decideBody('REQUEST_CORRECTION').note,
    );
    const page = await request(f.app)
      .get(history)
      .query({ limit: 1 })
      .set(current.owner.headers)
      .expect(200);
    assert.equal(page.body.data.items[0].id, next.body.data.id);
    const earlier = await request(f.app)
      .get(history)
      .query({ limit: 1, cursor: page.body.data.page.nextCursor })
      .set(current.owner.headers)
      .expect(200);
    assert.deepEqual(
      earlier.body.data.items.map((item: { id: string }) => item.id),
      [first.id],
    );
    assert.equal(earlier.body.data.page.nextCursor, null);
  });

  test('limits history and restricted documents to the owning tenant and active Admin', async () => {
    const manager = await f.account('unrelated-manager', 'MANAGER');
    await request(f.app)
      .get(adminPath)
      .set(f.pending.owner.headers)
      .expect(403);
    await request(f.app).get(adminPath).set(manager.headers).expect(403);
    await request(f.app)
      .get(`${adminPath}/${f.pending.submissionId}`)
      .set(f.verified.owner.headers)
      .expect(403);
    await request(f.app)
      .get(`${history}/${f.pending.submissionId}`)
      .set(f.verified.owner.headers)
      .expect(404);
    const own = await request(f.app)
      .get(history)
      .set(f.verified.owner.headers)
      .expect(200);
    assert.deepEqual(
      own.body.data.items.map((item: { id: string }) => item.id),
      [f.verified.submissionId],
    );
    const queue = await request(f.app)
      .get(adminPath)
      .set(f.admin.headers)
      .expect(200);
    assert.ok(
      queue.body.data.items.some(
        (item: { id: string }) => item.id === f.pending.submissionId,
      ),
    );
    assert.ok(
      queue.body.data.items.every(
        (item: { status: string; documents?: object }) =>
          item.status === 'PENDING_REVIEW' && !item.documents,
      ),
    );
    const details = await request(f.app)
      .get(`${adminPath}/${f.pending.submissionId}`)
      .set(f.admin.headers)
      .expect(200);
    assert.equal(details.body.data.documents[0].visibility, 'RESTRICTED');
    assert.ok(!JSON.stringify(details.body).includes('providerPublicId'));
    const path = '/api/v1/media/' + f.pending.document.assetId + '/access';
    await request(f.app).post(path).expect(404);
    for (const headers of [f.verified.owner.headers, manager.headers])
      await request(f.app).post(path).set(headers).expect(404);
    for (const headers of [f.pending.owner.headers, f.admin.headers])
      await request(f.app).post(path).set(headers).expect(200);
    const blocked = await f.account('blocked-reviewer', 'ADMIN');
    blocked.actor.status = 'BLOCKED';
    await blocked.actor.save();
    await request(f.app).get(adminPath).set(blocked.headers).expect(403);
    await request(f.app).post(path).set(blocked.headers).expect(403);
  });

  test('commits only one concurrent decision and keeps reviewer, note and request ID auditable', async () => {
    const current = await draft('race-owner');
    const row = await request(f.app)
      .post(history)
      .set(current.owner.headers)
      .send(submitBody(current.document.assetId))
      .expect(201);
    const submissionId = row.body.data.id;
    await request(f.app)
      .post(`${adminPath}/${submissionId}/decision`)
      .set(current.owner.headers)
      .send(decideBody('APPROVE'))
      .expect(403);
    const requestIds = [randomUUID(), randomUUID()];
    const results = await Promise.all([
      decision(submissionId)
        .set('X-Request-ID', requestIds[0]!)
        .send(decideBody('APPROVE')),
      decision(submissionId)
        .set('X-Request-ID', requestIds[1]!)
        .send(decideBody('REJECT')),
    ]);
    assert.deepEqual(results.map(result => result.status).sort(), [200, 409]);
    const winner = results.find(result => result.status === 200)!;
    const audits = await f.db.models.auditLogs.find({
      targetId: submissionId,
      action: 'COMPANY_DECIDED',
    });
    assert.equal(audits.length, 1);
    assert.equal(audits[0]?.requestId, winner.body.meta.requestId);
    assert.equal(String(audits[0]?.actorId), String(f.admin.actor._id));
    assert.equal(audits[0]?.previousState, 'PENDING_REVIEW');
    assert.equal(audits[0]?.newState, winner.body.data.submission.status);
    const stored = (await f.db.models.verificationSubmissions.findById(
      submissionId,
    ))!;
    assert.equal(String(stored.reviewedBy), String(f.admin.actor._id));
    stored.decisionNote = 'Different review note';
    await assert.rejects(
      stored.save(),
      (error: unknown) =>
        error instanceof AppError &&
        error.details?.[0]?.code === 'verification_decision_immutable',
    );
    await decision(submissionId).send(decideBody('APPROVE')).expect(409);
    await request(f.app)
      .post(history)
      .set(current.owner.headers)
      .send(submitBody(current.document.assetId))
      .expect(409);
  });

  test('keeps rejected and inactive companies outside discovery, business setup and new inquiries', async () => {
    const current = await draft('rejected-owner');
    const row = await request(f.app)
      .post(history)
      .set(current.owner.headers)
      .send(submitBody(current.document.assetId))
      .expect(201);
    await decision(row.body.data.id).send(decideBody('REJECT')).expect(200);
    await request(f.app)
      .patch(ownerPath)
      .set(current.owner.headers)
      .send({ employeeCount: 10 })
      .expect(409);
    await request(f.app)
      .post(history)
      .set(current.owner.headers)
      .send(submitBody(current.document.assetId))
      .expect(409);
    const verified = await f.db.models.companies.findById(f.verified.companyId);
    assert.ok(verified);
    const businessInput = {
      type: 'ELECTRICAL' as const,
      name: 'Fixture business',
      description: 'Test scope',
    };
    for (const id of [current.id, f.pending.companyId])
      await assert.rejects(
        f.db.models.businesses.create({ ...businessInput, companyId: id }),
        (error: unknown) =>
          error instanceof AppError &&
          error.details?.[0]?.code === 'offering_unavailable',
      );
    await f.db.models.businesses.create({
      ...businessInput,
      companyId: verified._id,
    });
    assert.ok(
      await f.db.models.companies.exists({
        _id: verified._id,
        ...discoverableCompany,
      }),
    );
    const logo = await f.stage(
      f.verified.owner,
      'verified-public-logo',
      'COMPANY_LOGO',
    );
    await request(f.app)
      .patch(ownerPath)
      .set(f.verified.owner.headers)
      .send({ logoAssetId: logo.assetId })
      .expect(200);
    await request(f.app)
      .post('/api/v1/media/' + logo.assetId + '/access')
      .expect(200);
    assert.equal(
      await f.db.models.companies.countDocuments({
        _id: { $in: [current.id, f.pending.companyId] },
        ...discoverableCompany,
      }),
      0,
    );
    const offering = await graph(f.db.models);
    offering.company.active = false;
    await offering.company.save();
    await assert.rejects(
      f.db.models.inquiries.create(offering.inquiryInput()),
      (error: unknown) =>
        error instanceof AppError &&
        error.details?.[0]?.code === 'offering_unavailable',
    );
    assert.equal(
      await f.db.models.companies.countDocuments({
        _id: offering.company._id,
        ...discoverableCompany,
      }),
      0,
    );
    await request(f.app)
      .get(`${adminPath}/${new Types.ObjectId()}`)
      .set(f.admin.headers)
      .expect(404);
  });
});
