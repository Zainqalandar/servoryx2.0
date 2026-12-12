import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import request from 'supertest';
import sharp from 'sharp';
import { Types } from 'mongoose';
import { verificationFixture, fixtureProfile } from './database/companies';
import { hours } from './database/records';
import { createManagerAccessService } from '../src/modules/access/service';
import { managerAccessRoutes } from '../src/modules/access/routes';
import { createCatalogueService } from '../src/modules/catalogues/service';
import { catalogueRoutes } from '../src/modules/catalogues/routes';
import { createAccessPolicy } from '../src/modules/access/policy';
import { createLogger } from '../src/shared/logger';

const root = '/api/v1';
const invites = root + '/owner/invitations';
const members = root + '/owner/memberships';
const managerBusinesses = root + '/manager/businesses/';
const branchPath = (business: string, branch: string) =>
  managerBusinesses + business + '/branches/' + branch;
const proposed = (
  scope: 'BUSINESS' | 'BRANCH',
  targetId: string,
  actions: string[],
) => ({ scope, targetId, actions });

describe('P09 invitation and access policies on an isolated replica set', () => {
  let f: Awaited<ReturnType<typeof verificationFixture>>;
  let second: Awaited<ReturnType<typeof f.account>>;
  let business: string;
  let sisterBusiness: string;
  let otherBusiness: string;
  let firstBranch: string;
  let otherBranch: string;
  let sisterBranch: string;
  let png: Buffer;
  const logs: string[] = [];

  async function makeBusiness(
    companyId: string,
    type: 'PLUMBING' | 'ELECTRICAL' = 'PLUMBING',
  ) {
    return f.db.models.businesses.create({
      companyId,
      type,
      name: 'Synthetic business',
      description: 'Test profile',
    });
  }
  async function makeBranch(businessId: string, name: string) {
    return f.db.models.branches.create({
      businessId,
      name,
      address: 'Synthetic address',
      contactPhone: '+92211234567',
      countryCode: 'PK',
      city: 'Karachi',
      serviceAreas: ['Central'],
      location: { latitude: 24.86, longitude: 67.01 },
      timezone: 'Asia/Karachi',
      priceCurrencyCode: 'PKR',
      workingHours: hours(),
    });
  }

  before(async () => {
    f = await verificationFixture();
    const catalogue = createCatalogueService(
      f.db.connection,
      f.db.models,
      f.media,
    );
    f.routes.use(catalogueRoutes(catalogue, f.auth.authenticate));
    f.routes.use(catalogueRoutes(catalogue, f.auth.authenticate, 'MANAGER'));
    f.routes.use(
      managerAccessRoutes(
        createManagerAccessService(f.db.connection, f.db.models),
        f.auth.authenticate,
        createLogger(
          { NODE_ENV: 'test', LOG_LEVEL: 'info' },
          {
            write: value => {
              logs.push(value);
            },
          },
        ),
      ),
    );
    second = await f.account('p09-other-owner');
    const c = await f.companies.updateProfile(
      second.actor,
      fixtureProfile,
      true,
    );
    const image = await f.stage(second, 'p09-company-doc');
    const draft = await f.companies.submit(
      second.actor,
      { requestKey: randomUUID(), documentAssetIds: [image.assetId] },
      randomUUID(),
    );
    await f.companies.decide(
      f.admin.actor,
      draft.data.id,
      {
        action: 'APPROVE',
        expectedStatus: 'PENDING_REVIEW',
        note: 'Fixture evidence accepted.',
      },
      randomUUID(),
    );
    business = (await makeBusiness(f.verified.companyId)).id;
    sisterBusiness = (await makeBusiness(f.verified.companyId, 'ELECTRICAL'))
      .id;
    otherBusiness = (await makeBusiness(c.id)).id;
    firstBranch = (await makeBranch(business, 'First branch')).id;
    otherBranch = (await makeBranch(business, 'Other branch')).id;
    sisterBranch = (await makeBranch(sisterBusiness, 'Sibling business branch'))
      .id;
    png = await sharp({
      create: { width: 2, height: 2, channels: 3, background: '#104422' },
    })
      .png()
      .toBuffer();
  });
  after(async () => f?.db.close());

  function issue(email: string, grants: unknown[], owner = f.verified.owner) {
    return request(f.app)
      .post(invites)
      .set(owner.headers)
      .send({ email, expiresInHours: 1, grants });
  }
  function accept(
    manager: Awaited<ReturnType<typeof f.account>>,
    token: string,
  ) {
    return request(f.app)
      .post(root + '/invitations/accept')
      .set(manager.headers)
      .send({ token });
  }
  async function inviteExisting(label: string, grants: unknown[]) {
    const manager = await f.account(label, 'MANAGER');
    const sent = await issue(manager.actor.normalizedEmail, grants).expect(201);
    const accepted = await accept(manager, sent.body.data.inviteToken).expect(
      200,
    );
    return {
      manager,
      membershipId: accepted.body.data.membership.id as string,
      grants: accepted.body.data.grants,
    };
  }

  test('validates roles, company ownership, target kinds and dependent actions at issue', async () => {
    const email = 'intended@example.test';
    const valid = proposed('BRANCH', firstBranch, [
      'BRANCH_READ',
      'BRANCH_UPDATE',
    ]);
    await request(f.app)
      .post(invites)
      .send({ email, grants: [valid] })
      .expect(401);
    await issue(email, [valid], f.admin).expect(403);
    await issue(email, [valid], f.pending.owner).expect(403);
    for (const grant of [
      proposed('BUSINESS', otherBusiness, ['BRANCH_READ']),
      proposed('BUSINESS', firstBranch, ['BRANCH_READ']),
      proposed('BRANCH', firstBranch, ['BRANCH_UPDATE']),
      proposed('BRANCH', firstBranch, ['BRANCH_READ', 'CATALOGUE_MANAGE']),
      proposed('BRANCH', firstBranch, ['INQUIRY_REPLY']),
      proposed('BRANCH', firstBranch, ['BRANCH_READ', 'BRANCH_READ']),
    ])
      await issue(email, [grant]).expect(400);
    await issue(email, [valid, valid]).expect(400);
    const ownerEmail = f.verified.owner.actor.normalizedEmail;
    await issue(ownerEmail, [valid]).expect(409);
    const issued = await issue(' Intended@EXAMPLE.TEST ', [valid]).expect(201);
    assert.equal(issued.body.data.invitation.invitedEmail, email);
    const token: string = issued.body.data.inviteToken;
    const stored = await f.db.models.managerInvitations
      .findById(issued.body.data.invitation.id)
      .select('+tokenHash');
    assert.ok(
      typeof token === 'string' &&
        token.length === 43 &&
        stored?.tokenHash === createHash('sha256').update(token).digest('hex'),
    );
    assert.ok(issued.body.data.invitationLink.endsWith('#token=' + token));
    const listed = await request(f.app)
      .get(invites)
      .set(f.verified.owner.headers)
      .expect(200);
    assert.ok(!JSON.stringify(listed.body).includes(token));
    assert.ok(!JSON.stringify(listed.body).includes('tokenHash'));
    const foreign = await request(f.app)
      .get(invites)
      .set(second.headers)
      .expect(200);
    assert.deepEqual(foreign.body.data.items, []);
    await request(f.app)
      .delete(invites + '/' + stored!.id)
      .set(second.headers)
      .expect(404);
    const duplicate = await issue(email, [valid]).expect(409);
    assert.ok(!JSON.stringify(duplicate.body).includes(token));
    await request(f.app)
      .delete(invites + '/' + stored!.id)
      .set(f.verified.owner.headers)
      .expect(204);
    const wrong = await request(f.app)
      .post(root + '/invitations/enroll')
      .send({ token, email, name: 'Synthetic person', password: randomUUID() })
      .expect(404);
    assert.ok(!JSON.stringify(wrong.body).includes(token));
  });

  test('expires pending slots and safely issues a replacement without restoring the old token', async () => {
    const grants = [proposed('BRANCH', firstBranch, ['BRANCH_READ'])];
    const email = 'expired@example.test';
    const sent = await issue(email, grants).expect(201);
    const original = sent.body.data.invitation.id;
    // Test-only clock setup on the isolated replica so the API still uses its real clock.
    await f.db.connection
      .collection('managerInvitations')
      .updateOne(
        { _id: (await f.db.models.managerInvitations.findById(original))!._id },
        { $set: { expiresAt: new Date(Date.now() - 1000) } },
      );
    const requestBody = {
      token: sent.body.data.inviteToken,
      email,
      name: 'Expired invite',
      password: randomUUID(),
    };
    await request(f.app)
      .post(root + '/invitations/enroll')
      .send(requestBody)
      .expect(404);
    const listed = await request(f.app)
      .get(invites)
      .set(f.verified.owner.headers)
      .expect(200);
    assert.equal(
      listed.body.data.items.find((row: { id: string }) => row.id === original)
        .status,
      'EXPIRED',
    );
    const replacement = await issue(email, grants).expect(201);
    assert.notEqual(replacement.body.data.invitation.id, original);
    assert.equal(
      (await f.db.models.managerInvitations.findById(original))?.status,
      'EXPIRED',
    );
    await request(f.app)
      .post(root + '/invitations/enroll')
      .send(requestBody)
      .expect(404);
  });

  test('enrolls exactly one Manager for a matching invitation and commits grants and audit once', async () => {
    const email = 'new-manager@example.test';
    const grants = [proposed('BRANCH', firstBranch, ['BRANCH_READ'])];
    const sent = await issue(email, grants).expect(201);
    const token = sent.body.data.inviteToken;
    const password = randomUUID();
    const body = { token, email, name: 'Synthetic new manager', password };
    const enroll = () => request(f.app).post(root + '/invitations/enroll');
    await enroll()
      .send({ ...body, email: 'somebody-else@example.test' })
      .expect(404);
    await enroll()
      .send({ ...body, role: 'OWNER' })
      .expect(400);
    const race = await Promise.all([enroll().send(body), enroll().send(body)]);
    assert.equal(race.filter(response => response.status === 201).length, 1);
    assert.ok(
      race.every(response => [201, 404, 409].includes(response.status)),
    );
    assert.equal(
      await f.db.models.accounts.countDocuments({ normalizedEmail: email }),
      1,
    );
    const account = (await f.db.models.accounts.findOne({
      normalizedEmail: email,
    }))!;
    assert.equal(account.role, 'MANAGER');
    const login = await f.auth.login({ email, password, audience: 'COMPANY' });
    const auth = { Authorization: 'Bearer ' + login.accessToken };
    const own = await request(f.app)
      .get(root + '/manager/memberships')
      .set(auth)
      .expect(200);
    assert.equal(own.body.data.items.length, 1);
    const member = own.body.data.items[0];
    assert.equal(member.companyId, f.verified.companyId);
    const current = await request(f.app)
      .get(root + '/manager/memberships/' + member.id + '/grants')
      .set(auth)
      .expect(200);
    assert.equal(current.body.data.items[0].businessId, business);
    assert.equal(current.body.data.items[0].targetId, firstBranch);
    const accepted = await f.db.models.managerInvitations.findById(
      sent.body.data.invitation.id,
    );
    assert.equal(accepted?.status, 'ACCEPTED');
    assert.equal(
      await f.db.models.auditLogs.countDocuments({
        targetId: accepted!._id,
        action: 'INVITATION_ACCEPTED',
      }),
      1,
    );
    assert.equal(
      await f.db.models.pendingEvents.countDocuments({
        subjectId: accepted!._id,
        type: 'INVITATION_ACCEPTED',
      }),
      1,
    );
    await enroll().send(body).expect(404);
    assert.ok(!logs.join('').includes(token));
  });

  test('requires an authenticated existing Manager with the intended email and live targets', async () => {
    const intended = await f.account('p09-intended', 'MANAGER');
    const other = await f.account('p09-incorrect', 'MANAGER');
    const grant = proposed('BRANCH', firstBranch, ['BRANCH_READ']);
    const sent = await issue(intended.actor.normalizedEmail, [grant]).expect(
      201,
    );
    const token = sent.body.data.inviteToken;
    await accept(other, token).expect(404);
    await accept(f.verified.owner, token).expect(403);
    const attempts = await Promise.all([
      accept(intended, token),
      accept(intended, token),
    ]);
    assert.deepEqual(attempts.map(result => result.status).sort(), [200, 404]);
    assert.equal(
      await f.db.models.companyMemberships.countDocuments({
        accountId: intended.actor._id,
      }),
      1,
    );

    const recheck = await f.account('p09-inactive-target', 'MANAGER');
    const soonInactive = await makeBranch(business, 'Later inactive');
    const past = await issue(recheck.actor.normalizedEmail, [
      proposed('BRANCH', soonInactive.id, ['BRANCH_READ']),
    ]).expect(201);
    soonInactive.active = false;
    await soonInactive.save();
    await accept(recheck, past.body.data.inviteToken).expect(400);
    assert.equal(
      await f.db.models.companyMemberships.countDocuments({
        accountId: recheck.actor._id,
      }),
      0,
    );
    assert.equal(
      (
        await f.db.models.managerInvitations.findById(
          past.body.data.invitation.id,
        )
      )?.status,
      'PENDING',
    );
  });

  test('rejects an incompatible account created after issue without consuming the invite', async () => {
    const label = 'p09-late-customer';
    const email = label + '@example.test';
    const sent = await issue(email, [
      proposed('BRANCH', firstBranch, ['BRANCH_READ']),
    ]).expect(201);
    const account = await f.account(label, 'CUSTOMER');
    const token = sent.body.data.inviteToken;
    await request(f.app)
      .post(root + '/invitations/enroll')
      .send({
        token,
        email,
        name: 'Synthetic conflict',
        password: randomUUID(),
      })
      .expect(409);
    await accept(account, token).expect(403);
    assert.equal(
      (await f.db.models.accounts.findById(account.actor._id))?.role,
      'CUSTOMER',
    );
    assert.equal(
      (
        await f.db.models.managerInvitations.findById(
          sent.body.data.invitation.id,
        )
      )?.status,
      'PENDING',
    );
  });

  test('filters branch lists before paging and prevents branch access from inheriting upwards', async () => {
    const { manager } = await inviteExisting('p09-branch-only', [
      proposed('BRANCH', firstBranch, ['BRANCH_READ', 'ANALYTICS_READ']),
      proposed('BRANCH', sisterBranch, ['BRANCH_READ']),
    ]);
    const branchList = await request(f.app)
      .get(managerBusinesses + business + '/branches?limit=1')
      .set(manager.headers)
      .expect(200);
    assert.deepEqual(
      branchList.body.data.items.map((row: { id: string }) => row.id),
      [firstBranch],
    );
    assert.equal(branchList.body.data.page.hasMore, false);
    await request(f.app)
      .get(branchPath(business, otherBranch))
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .patch(branchPath(business, firstBranch))
      .set(manager.headers)
      .send({ city: 'Lahore' })
      .expect(404);
    await request(f.app)
      .get(managerBusinesses + business + '/services')
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(root + '/owner/businesses/' + business + '/branches')
      .set(manager.headers)
      .expect(403);
    const policy = createAccessPolicy(f.db.models);
    const branch = new Types.ObjectId(firstBranch);
    const parent = new Types.ObjectId(business);
    assert.equal(
      await policy.allows(
        manager.actor,
        { scope: 'BRANCH', targetId: branch },
        ['ANALYTICS_READ'],
      ),
      true,
    );
    assert.equal(
      await policy.allows(
        manager.actor,
        { scope: 'BUSINESS', targetId: parent },
        ['ANALYTICS_READ'],
      ),
      false,
    );
  });

  test('inherits explicit business actions to current and future children, and revokes access on the same session', async () => {
    const { manager, membershipId, grants } = await inviteExisting(
      'p09-business-manager',
      [
        proposed('BUSINESS', business, [
          'BRANCH_READ',
          'BRANCH_UPDATE',
          'CATALOGUE_MANAGE',
        ]),
      ],
    );
    const future = await makeBranch(business, 'Future branch');
    await request(f.app)
      .patch(branchPath(business, future.id))
      .set(manager.headers)
      .send({ city: 'Lahore' })
      .expect(200);
    await request(f.app)
      .get(branchPath(sisterBusiness, sisterBranch))
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(branchPath(otherBusiness, firstBranch))
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(managerBusinesses + business + '/services')
      .set(manager.headers)
      .expect(200);
    const stageImage = () =>
      request(f.app)
        .post(root + '/media')
        .set(manager.headers)
        .field('purpose', 'SERVICE_IMAGE')
        .field('businessId', business)
        .field('requestKey', randomUUID())
        .attach('file', png, 'test.png')
        .expect(201);
    const image = await stageImage();
    await request(f.app)
      .post(managerBusinesses + business + '/services')
      .set(manager.headers)
      .send({
        name: 'Manager service',
        description: 'Synthetic description',
        imageAssetId: image.body.data.ref.assetId,
        basePrice: { amount: '0.00', currencyCode: 'PKR' },
      })
      .expect(201);
    const assetId = (await stageImage()).body.data.ref.assetId;
    await request(f.app)
      .post(root + '/media/' + assetId + '/access')
      .set(manager.headers)
      .expect(200);
    const edits = members + '/' + membershipId + '/grants';
    await request(f.app)
      .put(edits)
      .set(second.headers)
      .send(proposed('BUSINESS', business, ['BRANCH_READ']))
      .expect(404);
    await request(f.app)
      .put(edits)
      .set(f.verified.owner.headers)
      .send(proposed('BUSINESS', business, ['BRANCH_READ']))
      .expect(200);
    await request(f.app)
      .patch(branchPath(business, future.id))
      .set(manager.headers)
      .send({ city: 'Karachi' })
      .expect(404);
    await request(f.app)
      .get(managerBusinesses + business + '/services')
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .post(root + '/media/' + assetId + '/access')
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(branchPath(business, future.id))
      .set(manager.headers)
      .expect(200);
    await request(f.app)
      .delete(edits + '/' + grants[0].id)
      .set(f.verified.owner.headers)
      .expect(204);
    await request(f.app)
      .get(branchPath(business, future.id))
      .set(manager.headers)
      .expect(404);
  });

  test('projects only branch service options and removes them after grant revocation', async () => {
    const { manager, membershipId, grants } = await inviteExisting(
      'p13-branch-pricing',
      [
        proposed('BRANCH', firstBranch, [
          'BRANCH_READ',
          'BRANCH_SERVICE_MANAGE',
        ]),
      ],
    );
    const owner = f.verified.owner.headers;
    const staged = await request(f.app)
      .post(root + '/media')
      .set(owner)
      .field('purpose', 'SERVICE_IMAGE')
      .field('businessId', business)
      .field('requestKey', randomUUID())
      .attach('file', png, 'fixture.png')
      .expect(201);
    const saved = await request(f.app)
      .post(root + '/owner/businesses/' + business + '/services')
      .set(owner)
      .send({
        name: 'Branch scoped service',
        description: 'Private service description',
        imageAssetId: staged.body.data.ref.assetId,
        basePrice: { amount: '25.00', currencyCode: 'PKR' },
      })
      .expect(201);
    const serviceId = saved.body.data.id as string;
    const mine = root + '/manager/memberships/' + membershipId + '/grants';
    const assigned = (
      await request(f.app).get(mine).set(manager.headers).expect(200)
    ).body.data.items[0];
    assert.equal(assigned.businessId, business);
    assert.equal(assigned.businessName, 'Synthetic business');
    assert.equal(assigned.businessType, 'PLUMBING');
    assert.equal(assigned.targetAvailable, true);
    assert.equal(typeof assigned.targetName, 'string');
    assert.equal(assigned.employeeCount, undefined);

    const branch = branchPath(business, firstBranch);
    const path = branch + '/service-options';
    const page = await request(f.app)
      .get(path + '?limit=1')
      .set(manager.headers)
      .expect(200);
    assert.equal(page.body.data.items.length, 1);
    const option = await request(f.app)
      .get(path + '/' + serviceId)
      .set(manager.headers)
      .expect(200);
    assert.deepEqual(option.body.data, {
      serviceId,
      serviceName: 'Branch scoped service',
      active: true,
      basePrice: { amount: '25.00', currencyCode: 'PKR' },
      offering: null,
    });
    await request(f.app)
      .get(branchPath(business, otherBranch) + '/service-options')
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(managerBusinesses + business + '/services/' + serviceId)
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .put(branch + '/services/' + serviceId)
      .set(manager.headers)
      .send({
        enabled: true,
        overridePrice: { amount: '0.00', currencyCode: 'PKR' },
      })
      .expect(201);
    const linked = await request(f.app)
      .get(path + '/' + serviceId)
      .set(manager.headers)
      .expect(200);
    assert.equal(linked.body.data.offering.effectivePrice.amount, '0.00');
    await request(f.app)
      .delete(members + '/' + membershipId + '/grants/' + grants[0].id)
      .set(owner)
      .expect(204);
    await request(f.app).get(path).set(manager.headers).expect(404);
    await request(f.app)
      .get(path + '/' + serviceId)
      .set(manager.headers)
      .expect(404);
  });

  test('revokes one tenant membership without affecting another and reenrolls only fresh grant targets', async () => {
    const { manager, membershipId } = await inviteExisting(
      'p09-multi-company',
      [proposed('BRANCH', firstBranch, ['BRANCH_READ'])],
    );
    const secondBranch = await makeBranch(
      otherBusiness,
      'Second company branch',
    );
    const grant = proposed('BUSINESS', otherBusiness, ['BRANCH_READ']);
    const sent = await issue(
      manager.actor.normalizedEmail,
      [grant],
      second,
    ).expect(201);
    await accept(manager, sent.body.data.inviteToken).expect(200);
    const own = () =>
      request(f.app)
        .get(root + '/manager/memberships')
        .set(manager.headers);
    assert.equal((await own().expect(200)).body.data.items.length, 2);
    await request(f.app)
      .delete(members + '/' + membershipId)
      .set(second.headers)
      .expect(404);
    await request(f.app)
      .delete(members + '/' + membershipId)
      .set(f.verified.owner.headers)
      .expect(204);
    await request(f.app)
      .get(branchPath(business, firstBranch))
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(branchPath(otherBusiness, secondBranch.id))
      .set(manager.headers)
      .expect(200);
    assert.equal((await own().expect(200)).body.data.items.length, 1);
    const again = await issue(manager.actor.normalizedEmail, [
      proposed('BRANCH', otherBranch, ['BRANCH_READ']),
    ]).expect(201);
    await accept(manager, again.body.data.inviteToken).expect(200);
    await request(f.app)
      .get(branchPath(business, firstBranch))
      .set(manager.headers)
      .expect(404);
    await request(f.app)
      .get(branchPath(business, otherBranch))
      .set(manager.headers)
      .expect(200);
    manager.actor.status = 'BLOCKED';
    await manager.actor.save();
    await request(f.app)
      .get(branchPath(otherBusiness, secondBranch.id))
      .set(manager.headers)
      .expect(403);
  });
});
