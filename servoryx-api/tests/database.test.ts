import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose, { Types } from 'mongoose';
import request from 'supertest';
import { databaseFixture } from './database/fixture';
import { graph, hours, fingerprint } from './database/records';
import {
  definitions,
  createDatabaseIndexes,
  inTransaction,
} from '../src/shared/persistence/models';
import {
  moneyDto,
  workingHours,
  grantValue,
} from '../src/shared/persistence/values';
import { effectivePrice } from '../src/shared/persistence/integrity';
import { sessionRetentionMs } from '../src/modules/infrastructure/schemas';
import { matchesGrantScope } from '../src/modules/access/scope';
import { databaseStatusFromHello } from '../src/configs/database';
import { createApp } from '../src/app';
import { fixture as httpFixture } from './helpers';
import { mapError } from '../src/shared/errors';

function duplicate(error: unknown) {
  return (
    error instanceof mongoose.mongo.MongoServerError && error.code === 11000
  );
}
describe(
  'isolated replica-set persistence contracts',
  { timeout: 180000 },
  () => {
    let db: Awaited<ReturnType<typeof databaseFixture>>;
    before(async () => {
      db = await databaseFixture();
    });
    beforeEach(async () => {
      await db.clear();
    });
    after(async () => {
      await db?.close();
    });

    test('all 20 Chapter 3 + 5 infrastructure collections and additive indexes exist; readiness uses actual replica', async () => {
      assert.equal(Object.keys(definitions).length, 25);
      await createDatabaseIndexes(db.models);
      const names = (await db.connection.db!.listCollections().toArray()).map(
        row => row.name,
      );
      for (const [name, model] of Object.entries(db.models)) {
        assert.equal(model.collection.name, name);
        assert.ok(names.includes(name));
      }
      const { config, logger } = httpFixture();
      const app = createApp(config, {
        logger,
        isDraining: () => false,
        databaseStatus: async () =>
          databaseStatusFromHello(
            await db.connection.db!.admin().command({ hello: 1 }),
          ),
      });
      const response = await request(app).get('/api/v1/ready').expect(200);
      assert.equal(response.body.data.checks.transactions, 'supported');
      const sessionIndexes = await db.models.authSessions.listIndexes();
      assert.equal(
        sessionIndexes.find(index => index.name === 'session_retention_ttl')
          ?.expireAfterSeconds,
        0,
      );
      assert.deepEqual(
        sessionIndexes.find(index => index.name === 'session_retention_ttl')
          ?.key,
        { purgeAt: 1 },
      );
    });

    test('normalized email, one company per Owner, and maximum one business of each type are database constraints', async () => {
      const g = await graph(db.models);
      await assert.rejects(
        db.models.accounts.create({
          name: 'Duplicate',
          normalizedEmail: ' ' + g.owner.normalizedEmail.toUpperCase() + ' ',
          role: 'OWNER',
          credentialHash: 'fixture-hash',
        }),
        duplicate,
      );
      await assert.rejects(
        db.models.companies.create({
          ownerId: g.owner._id,
          name: 'Second',
          description: 'Test',
          contactEmail: 'a@example.test',
          contactPhone: '0',
          address: 'Test',
        }),
        duplicate,
      );
      await assert.rejects(
        db.models.businesses.create({
          companyId: g.company._id,
          type: 'PLUMBING',
          name: 'Duplicate',
          description: 'Test',
        }),
        duplicate,
      );
      await db.models.businesses.create({
        companyId: g.company._id,
        type: 'ELECTRICAL',
        name: 'Second business',
        description: 'Test',
      });
      await assert.rejects(
        db.models.companies.create({
          ownerId: g.customer._id,
          name: 'Wrong owner',
          description: 'Test',
          contactEmail: 'a@example.test',
          contactPhone: '0',
          address: 'Test',
        }),
      );
      assert.equal(
        (await db.models.accounts.findById(g.owner._id))!.credentialHash,
        undefined,
      );
      assert.equal('credentialHash' in g.owner.toJSON(), false);
      g.owner.status = 'BLOCKED';
      await g.owner.save(); // default/private projection saves work too
      const account = await db.models.accounts.findById(g.owner._id);
      account!.status = 'ACTIVE';
      await account!.save();
    });

    test('scope IDs derive from parents; dangling/cross-company/business/category references fail', async () => {
      const g = await graph(db.models);
      const other = await graph(db.models);
      assert.ok(g.branch.companyId.equals(g.company._id));
      assert.ok(g.service.companyId.equals(g.company._id));
      await assert.rejects(
        db.models.branches.create({
          ...g.branchInput,
          companyId: other.company._id,
        }),
      );
      await assert.rejects(
        db.models.branches.create({
          ...g.branchInput,
          businessId: new Types.ObjectId(),
        }),
      );
      await assert.rejects(
        db.models.branchServices.create({
          branchId: other.branch._id,
          serviceId: g.service._id,
        }),
      );
      const electric = await db.models.businesses.create({
        companyId: g.company._id,
        type: 'ELECTRICAL',
        name: 'Electrical',
        description: 'Test',
      });
      const category = await db.models.serviceCategories.create({
        name: 'Electrical category',
        businessType: 'ELECTRICAL',
      });
      await assert.rejects(
        db.models.services.create({
          businessId: g.business._id,
          categoryId: category._id,
          name: 'Wrong category',
          description: 'Test',
          image: g.image,
          basePrice: g.service.basePrice,
        }),
      );
      const electricBranch = await db.models.branches.create({
        ...g.branchInput,
        businessId: electric._id,
      });
      await assert.rejects(
        db.models.branchServices.create({
          branchId: electricBranch._id,
          serviceId: g.service._id,
        }),
      );
      await assert.rejects(
        db.models.branchServices.create({
          branchId: g.branch._id,
          serviceId: g.service._id,
        }),
        duplicate,
      );
      const derived = await db.models.inquiries.create(g.inquiryInput());
      await assert.rejects(
        db.models.reviews.create({
          inquiryId: derived._id,
          customerId: other.customer._id,
          stars: 4,
          text: 'Mismatch',
        }),
      );
    });

    test('Decimal128 zero override, explicit currency and branch/service currency edits preserve enabled price integrity', async () => {
      const g = await graph(db.models);
      const usdBranch = await db.models.branches.create({
        ...g.branchInput,
        priceCurrencyCode: 'USD',
      });
      await assert.rejects(
        db.models.branchServices.create({
          branchId: usdBranch._id,
          serviceId: g.service._id,
        }),
      );
      const link = await db.models.branchServices.create({
        branchId: usdBranch._id,
        serviceId: g.service._id,
        overridePrice: { amount: '0.00', currencyCode: 'USD' },
      });
      assert.deepEqual(
        moneyDto(
          effectivePrice(g.service.basePrice, 'USD', link.overridePrice),
        ),
        { amount: '0.00', currencyCode: 'USD' },
      );
      assert.ok(link.overridePrice!.amount instanceof Types.Decimal128);
      for (const amount of [1.25, '-1.00', '1.234', 'NaN', '1000000000000.00'])
        await assert.rejects(
          db.models.branchServices.create({
            branchId: usdBranch._id,
            serviceId: g.service._id,
            overridePrice: { amount, currencyCode: 'USD' },
          }),
        );
      usdBranch.priceCurrencyCode = 'EUR';
      await assert.rejects(usdBranch.save());
      g.service.basePrice = {
        amount: Types.Decimal128.fromString('12.00'),
        currencyCode: 'USD',
      };
      await assert.rejects(g.service.save());
    });

    test('required fields, enums, unknown fields, coordinates, timezone and weekly hours validate', async () => {
      const g = await graph(db.models);
      for (const patch of [
        { timezone: 'Invalid/Zone' },
        { location: { latitude: 91, longitude: 0 } },
        { workingHours: hours().slice(1) },
        { serviceAreas: ['Central', ' CENTRAL '] },
      ])
        await assert.rejects(
          db.models.branches.create({ ...g.branchInput, ...patch }),
        );
      await assert.rejects(
        db.models.businesses.create({
          companyId: g.company._id,
          // @ts-expect-error Deliberate runtime enum violation.
          type: 'OTHER',
          name: 'Test',
          description: 'Test',
        }),
      );
      assert.throws(
        () => new db.models.accounts({ name: 'Test', unexpected: true }),
      );
      await assert.rejects(db.models.accounts.create({ role: 'CUSTOMER' }));
      await assert.rejects(
        db.models.services.create({
          businessId: g.business._id,
          name: 'Missing image',
          description: 'Test',
          basePrice: g.service.basePrice,
        }),
        error => {
          assert.equal(mapError(error).status, 400);
          return true;
        },
      );
      assert.equal(g.branch.cityKey, 'karachi');
      const overnight = hours();
      overnight[6]!.intervals = [
        { open: '22:00', close: '02:00', overnight: true },
      ];
      assert.equal(workingHours.safeParse(overnight).success, true);
      overnight[0]!.intervals = [
        { open: '01:00', close: '03:00', overnight: false },
      ];
      assert.equal(workingHours.safeParse(overnight).success, false);
    });

    test('Manager memberships/grants enforce role, same-company targets, uniqueness and exact scope inheritance', async () => {
      const g = await graph(db.models);
      const other = await graph(db.models);
      await assert.rejects(
        db.models.companyMemberships.create({
          companyId: g.company._id,
          accountId: g.customer._id,
        }),
      );
      const member = await db.models.companyMemberships.create({
        companyId: g.company._id,
        accountId: g.manager._id,
      });
      await assert.rejects(
        db.models.companyMemberships.create({
          companyId: g.company._id,
          accountId: g.manager._id,
        }),
        duplicate,
      );
      await assert.rejects(
        db.models.accessGrants.create({
          membershipId: member._id,
          scope: 'BRANCH',
          targetId: other.branch._id,
          actions: ['BRANCH_READ'],
        }),
      );
      for (const actions of [
        ['CATALOGUE_MANAGE'],
        ['INQUIRY_REPLY'],
        ['BRANCH_UPDATE'],
        ['BRANCH_READ', 'BRANCH_READ'],
      ] as const)
        await assert.rejects(
          db.models.accessGrants.create({
            membershipId: member._id,
            scope: 'BRANCH',
            targetId: g.branch._id,
            actions: [...actions],
          }),
        );
      const branchGrant = await db.models.accessGrants.create({
        membershipId: member._id,
        scope: 'BRANCH',
        targetId: g.branch._id,
        actions: ['BRANCH_READ', 'ANALYTICS_READ'],
      });
      await assert.rejects(
        db.models.accessGrants.create({
          membershipId: member._id,
          scope: 'BRANCH',
          targetId: g.branch._id,
          actions: ['BRANCH_READ'],
        }),
        duplicate,
      );
      assert.equal(
        grantValue.safeParse({
          scope: 'BUSINESS',
          targetId: g.business._id,
          actions: ['CATALOGUE_MANAGE'],
        }).success,
        false,
      );
      const catalogueGrant = grantValue.parse({
        scope: 'BUSINESS',
        targetId: g.business._id,
        actions: ['BRANCH_READ', 'CATALOGUE_MANAGE'],
      });
      assert.equal(
        matchesGrantScope(catalogueGrant, 'CATALOGUE_MANAGE', {
          scope: 'BRANCH',
          targetId: g.branch._id,
          businessId: g.business._id,
        }),
        false,
      );
      const parentGrant = grantValue.parse({
        scope: 'BUSINESS',
        targetId: g.business._id,
        actions: ['BRANCH_READ', 'ANALYTICS_READ'],
      });
      assert.equal(
        matchesGrantScope(parentGrant, 'BRANCH_READ', {
          scope: 'BRANCH',
          targetId: g.branch._id,
          businessId: g.business._id,
        }),
        true,
      );
      assert.equal(
        matchesGrantScope(branchGrant, 'ANALYTICS_READ', {
          scope: 'BUSINESS',
          targetId: g.business._id,
        }),
        false,
      );
      assert.equal(
        matchesGrantScope(parentGrant, 'BRANCH_READ', {
          scope: 'BRANCH',
          targetId: other.branch._id,
          businessId: other.business._id,
        }),
        false,
      );
    });

    test('pending invitation and verification partial unique indexes permit history after terminal transitions', async () => {
      const g = await graph(db.models);
      const invitationInput = {
        companyId: g.company._id,
        invitedBy: g.owner._id,
        invitedEmail: g.manager.normalizedEmail,
        proposedGrants: [
          {
            scope: 'BUSINESS' as const,
            targetId: g.business._id,
            actions: ['BRANCH_READ' as const],
          },
        ],
        expiresAt: new Date(Date.now() + 86400000),
        tokenHash: 'a'.repeat(64),
      };
      const invitation = await db.models.managerInvitations.create(
        invitationInput,
      );
      await assert.rejects(
        db.models.managerInvitations.create({
          ...invitationInput,
          tokenHash: 'b'.repeat(64),
        }),
        duplicate,
      );
      invitation.status = 'REVOKED';
      await invitation.save();
      await db.models.managerInvitations.create({
        ...invitationInput,
        tokenHash: 'b'.repeat(64),
      });
      invitation.status = 'PENDING';
      await assert.rejects(invitation.save());
      const evidence = await db.models.mediaAssets.create({
        assetId: randomUUID(),
        resourceType: 'raw',
        visibility: 'RESTRICTED',
        companyId: g.company._id,
        uploaderId: g.owner._id,
        purpose: 'VERIFICATION_DOCUMENT',
        mimeType: 'application/pdf',
        bytes: 100,
      });
      const submissionInput = {
        companyId: g.company._id,
        submittedBy: g.owner._id,
        documents: [
          {
            assetId: evidence.assetId,
            resourceType: 'raw' as const,
            visibility: 'RESTRICTED' as const,
          },
        ],
      };
      const submission = await db.models.verificationSubmissions.create(
        submissionInput,
      );
      await assert.rejects(
        db.models.verificationSubmissions.create(submissionInput),
        duplicate,
      );
      submission.status = 'CORRECTION_REQUIRED';
      submission.reviewedBy = g.admin._id;
      submission.reviewedAt = new Date();
      submission.decisionNote = 'Fixture correction';
      await submission.save();
      await db.models.verificationSubmissions.create(submissionInput);
      submission.documents = [];
      await assert.rejects(submission.save());
    });

    test('20 concurrent identical request keys yield one inquiry; changed fingerprint cannot bypass unique key', async () => {
      const g = await graph(db.models);
      const input = g.inquiryInput();
      const outcomes = await Promise.allSettled(
        Array.from({ length: 20 }, () => db.models.inquiries.create(input)),
      );
      assert.equal(
        outcomes.filter(result => result.status === 'fulfilled').length,
        1,
      );
      assert.equal(
        outcomes.filter(
          result => result.status === 'rejected' && duplicate(result.reason),
        ).length,
        19,
      );
      await assert.rejects(
        db.models.inquiries.create({
          ...input,
          requestFingerprint: 'b'.repeat(64),
        }),
        duplicate,
      );
      assert.equal(
        await db.models.inquiries.countDocuments({
          customerId: g.customer._id,
          requestKey: input.requestKey,
        }),
        1,
      );
    });

    test('message/request, review and notification uniqueness plus kind/participant validation', async () => {
      const g = await graph(db.models);
      const inquiry = await db.models.inquiries.create(g.inquiryInput());
      const messageInput = {
        inquiryId: inquiry._id,
        senderId: g.customer._id,
        requestKey: randomUUID(),
        requestFingerprint: fingerprint,
        kind: 'TEXT' as const,
        body: 'Fixture first text',
      };
      const message = await db.models.messages.create(messageInput);
      await assert.rejects(db.models.messages.create(messageInput), duplicate);
      await assert.rejects(
        db.models.messages.create({
          ...messageInput,
          requestKey: randomUUID(),
          body: '',
        }),
      );
      await assert.rejects(
        db.models.messages.create({
          ...messageInput,
          requestKey: randomUUID(),
          senderId: g.admin._id,
        }),
      );
      for (const stars of [0, 6, 3.5])
        await assert.rejects(
          db.models.reviews.create({
            inquiryId: inquiry._id,
            stars,
            text: 'Invalid rating',
          }),
        );
      const review = await db.models.reviews.create({
        inquiryId: inquiry._id,
        stars: 4,
        text: 'Fixture feedback',
      });
      assert.ok(review.customerId.equals(g.customer._id));
      await assert.rejects(
        db.models.reviews.create({
          inquiryId: inquiry._id,
          stars: 5,
          text: 'Second',
        }),
        duplicate,
      );
      const event = await db.models.pendingEvents.create({
        subjectId: message._id,
        type: 'MESSAGE_CREATED',
      });
      event.status = 'PROCESSING';
      event.lockedBy = randomUUID();
      event.lockedUntil = new Date(Date.now() + 60000);
      event.attempts = 1;
      await event.save();
      event.status = 'PROCESSED';
      event.lockedBy = undefined;
      event.lockedUntil = undefined;
      event.processedAt = new Date();
      await event.save();
      const notificationInput = {
        recipientId: g.owner._id,
        eventId: event._id,
        type: 'MESSAGE_CREATED' as const,
      };
      await db.models.notifications.create(notificationInput);
      await assert.rejects(
        db.models.notifications.create(notificationInput),
        duplicate,
      );
      await db.models.activityEvents.create({
        subjectId: review._id,
        type: 'REVIEW_CREATED',
        sourceEventId: (
          await db.models.pendingEvents.create({
            subjectId: review._id,
            type: 'REVIEW_CREATED',
          })
        )._id,
      });
    });

    test('transaction rollback removes inquiry/message/event writes; success commits all three sequentially', async () => {
      const g = await graph(db.models);
      const write = async (session: mongoose.ClientSession, abort: boolean) => {
        const inquiry = new db.models.inquiries(g.inquiryInput());
        await inquiry.save({ session });
        const message = new db.models.messages({
          inquiryId: inquiry._id,
          senderId: g.customer._id,
          requestKey: randomUUID(),
          requestFingerprint: fingerprint,
          kind: 'TEXT',
          body: 'Transaction fixture',
        });
        await message.save({ session });
        await new db.models.pendingEvents({
          subjectId: inquiry._id,
          type: 'INQUIRY_CREATED',
        }).save({ session });
        if (abort) throw new Error('Deliberate fixture rollback');
      };
      await assert.rejects(
        inTransaction(db.connection, session => write(session, true)),
      );
      for (const name of ['inquiries', 'messages', 'pendingEvents'] as const)
        assert.equal(await db.models[name].countDocuments(), 0);
      await inTransaction(db.connection, session => write(session, false));
      for (const name of ['inquiries', 'messages', 'pendingEvents'] as const)
        assert.equal(await db.models[name].countDocuments(), 1);
    });

    test('membership/grant writes roll back together on validation failure', async () => {
      const g = await graph(db.models);
      const other = await graph(db.models);
      await assert.rejects(
        inTransaction(db.connection, async session => {
          const member = await new db.models.companyMemberships({
            companyId: g.company._id,
            accountId: g.manager._id,
          }).save({ session });
          await new db.models.accessGrants({
            membershipId: member._id,
            scope: 'BRANCH',
            targetId: other.branch._id,
            actions: ['BRANCH_READ'],
          }).save({ session });
        }),
      );
      assert.equal(await db.models.companyMemberships.countDocuments(), 0);
      assert.equal(await db.models.accessGrants.countDocuments(), 0);
    });

    test('immutable parents/history, state graphs, version conflicts and query/bulk/delete bypasses are guarded', async () => {
      const g = await graph(db.models);
      const inquiry = await db.models.inquiries.create(g.inquiryInput());
      inquiry.requestFingerprint = 'b'.repeat(64);
      await assert.rejects(inquiry.save());
      g.company.verificationStatus = 'DRAFT';
      await assert.rejects(g.company.save());
      const a = await db.models.companies.findById(g.company._id);
      const b = await db.models.companies.findById(g.company._id);
      a!.name = 'Renamed';
      await a!.save();
      b!.name = 'Stale';
      await assert.rejects(b!.save(), error => {
        assert.ok(error instanceof mongoose.Error.VersionError);
        assert.equal(mapError(error).status, 409);
        return true;
      });
      await assert.rejects(
        db.models.branches.updateOne(
          { _id: g.branch._id },
          { businessId: new Types.ObjectId() },
        ),
      );
      await assert.rejects(db.models.accounts.insertMany([{ name: 'Bypass' }]));
      await assert.rejects(
        db.models.accounts.bulkWrite([
          { deleteOne: { filter: { _id: g.customer._id } } },
        ]),
      );
      await assert.rejects(g.branch.deleteOne());
      const audit = await db.models.auditLogs.create({
        actorId: g.admin._id,
        action: 'COMPANY_DECIDED',
        targetType: 'COMPANY',
        targetId: g.company._id,
        newState: 'VERIFIED',
        requestId: randomUUID(),
      });
      audit.newState = 'REJECTED';
      await assert.rejects(audit.save());
    });

    test('media purpose/privacy/ownership and service image references reject incompatible assets', async () => {
      const g = await graph(db.models);
      const other = await graph(db.models);
      await assert.rejects(
        db.models.mediaAssets.create({
          assetId: 'https://invalid.example/image.jpg',
          resourceType: 'image',
          visibility: 'PUBLIC',
          uploaderId: g.owner._id,
          companyId: g.company._id,
          purpose: 'SERVICE_IMAGE',
          mimeType: 'image/jpeg',
          bytes: 100,
        }),
      );
      await assert.rejects(
        db.models.services.create({
          businessId: other.business._id,
          name: 'Cross media',
          description: 'Test',
          image: g.image,
          basePrice: g.service.basePrice,
        }),
      );
      await assert.rejects(
        db.models.mediaAssets.create({
          assetId: randomUUID(),
          resourceType: 'image',
          visibility: 'PUBLIC',
          uploaderId: g.customer._id,
          purpose: 'CHAT_IMAGE',
          mimeType: 'image/jpeg',
          bytes: 100,
        }),
      );
      await assert.rejects(
        db.models.services.create({
          businessId: g.business._id,
          name: 'Missing media',
          description: 'Test',
          image: { ...g.image, assetId: randomUUID() },
          basePrice: g.service.basePrice,
        }),
      );
      const provisional = await db.models.mediaAssets.create({
        assetId: randomUUID(),
        resourceType: 'image',
        visibility: 'PUBLIC',
        uploaderId: g.owner._id,
        purpose: 'COMPANY_LOGO',
        mimeType: 'image/jpeg',
        bytes: 100,
      });
      g.company.logo = {
        assetId: provisional.assetId,
        resourceType: 'image',
        visibility: 'PUBLIC',
      };
      await g.company.save();
      provisional.status = 'ATTACHED';
      provisional.targetType = 'COMPANY';
      provisional.targetId = g.company._id;
      await provisional.save();
      assert.ok(provisional.companyId!.equals(g.company._id));
      provisional.companyId = other.company._id;
      await assert.rejects(provisional.save());
      const asset = await db.models.mediaAssets.findById(g.asset._id);
      asset!.status = 'REVOKED';
      await asset!.save();
      await assert.rejects(
        db.models.services.create({
          businessId: g.business._id,
          name: 'Revoked media',
          description: 'Test',
          image: g.image,
          basePrice: g.service.basePrice,
        }),
      );
    });

    test('informational products, scoped portfolio and report evidence validate real target relationships', async () => {
      const g = await graph(db.models);
      const other = await graph(db.models);
      async function publicAsset(purpose: 'PRODUCT_IMAGE' | 'PORTFOLIO_MEDIA') {
        const asset = await db.models.mediaAssets.create({
          assetId: randomUUID(),
          resourceType: 'image',
          visibility: 'PUBLIC',
          uploaderId: g.owner._id,
          companyId: g.company._id,
          purpose,
          mimeType: 'image/jpeg',
          bytes: 100,
        });
        return {
          assetId: asset.assetId,
          resourceType: 'image' as const,
          visibility: 'PUBLIC' as const,
        };
      }
      const product = await db.models.productListings.create({
        businessId: g.business._id,
        name: 'Fixture information',
        description: 'No checkout',
        image: await publicAsset('PRODUCT_IMAGE'),
      });
      assert.ok(product.companyId.equals(g.company._id));
      await assert.rejects(
        db.models.portfolioPosts.create({
          companyId: g.company._id,
          scope: 'BRANCH',
          targetId: other.branch._id,
          caption: 'Mismatch',
          media: [await publicAsset('PORTFOLIO_MEDIA')],
        }),
      );
      const post = await db.models.portfolioPosts.create({
        scope: 'BRANCH',
        targetId: g.branch._id,
        caption: 'Fixture work',
        media: [await publicAsset('PORTFOLIO_MEDIA')],
      });
      assert.ok(post.companyId.equals(g.company._id));
      const inquiry = await db.models.inquiries.create(g.inquiryInput());
      const message = await db.models.messages.create({
        inquiryId: inquiry._id,
        senderId: g.customer._id,
        requestKey: randomUUID(),
        requestFingerprint: fingerprint,
        kind: 'TEXT',
        body: 'Evidence fixture',
      });
      const report = await db.models.reports.create({
        reporterId: g.customer._id,
        targetType: 'MESSAGE',
        targetId: message._id,
        reason: 'Fixture report',
        evidenceMessageIds: [message._id],
      });
      await assert.rejects(
        db.models.reports.create({
          reporterId: other.customer._id,
          targetType: 'MESSAGE',
          targetId: message._id,
          reason: 'Unrelated reporter',
        }),
      );
      report.status = 'UNDER_REVIEW';
      report.reviewerId = g.admin._id;
      await report.save();
      report.status = 'RESOLVED';
      report.decision = 'Fixture decision';
      report.decidedAt = new Date();
      await report.save();
      report.status = 'OPEN';
      await assert.rejects(report.save());
    });

    test('restricted images attach to their actual message and cannot cross conversations', async () => {
      const g = await graph(db.models);
      const inquiry = await db.models.inquiries.create(g.inquiryInput());
      const second = await db.models.inquiries.create(g.inquiryInput());
      const asset = await db.models.mediaAssets.create({
        assetId: randomUUID(),
        resourceType: 'image',
        visibility: 'RESTRICTED',
        uploaderId: g.customer._id,
        companyId: g.company._id,
        purpose: 'CHAT_IMAGE',
        mimeType: 'image/jpeg',
        bytes: 100,
      });
      const image = {
        assetId: asset.assetId,
        resourceType: 'image' as const,
        visibility: 'RESTRICTED' as const,
      };
      const message = await db.models.messages.create({
        inquiryId: inquiry._id,
        senderId: g.customer._id,
        requestKey: randomUUID(),
        requestFingerprint: fingerprint,
        kind: 'IMAGE',
        attachments: [image],
      });
      asset.status = 'ATTACHED';
      asset.targetType = 'MESSAGE';
      asset.targetId = message._id;
      await asset.save();
      await assert.rejects(
        db.models.messages.create({
          inquiryId: second._id,
          senderId: g.customer._id,
          requestKey: randomUUID(),
          requestFingerprint: fingerprint,
          kind: 'IMAGE',
          attachments: [image],
        }),
      );
      await assert.rejects(
        db.models.messages.create({
          inquiryId: inquiry._id,
          senderId: g.customer._id,
          requestKey: randomUUID(),
          requestFingerprint: fingerprint,
          kind: 'QUOTATION',
          quotation: {
            price: g.service.basePrice,
            estimateText: 'Invalid customer estimate',
          },
        }),
      );
      await db.models.messages.create({
        inquiryId: inquiry._id,
        senderId: g.owner._id,
        requestKey: randomUUID(),
        requestFingerprint: fingerprint,
        kind: 'QUOTATION',
        quotation: {
          price: g.service.basePrice,
          estimateText: 'Fixture estimate',
        },
      });
      const audit = await db.models.auditLogs.create({
        actorId: g.admin._id,
        action: 'CONTENT_MODERATED',
        targetType: 'MESSAGE',
        targetId: message._id,
        requestId: randomUUID(),
        newState: 'REVIEWED',
      });
      assert.ok(audit.companyId!.equals(g.company._id));
    });

    test('session family, device ownership, audience binding, token privacy and retention are explicit', async () => {
      const g = await graph(db.models);
      const expiresAt = new Date(Date.now() + 86400000);
      const installationId = randomUUID();
      const input = {
        accountId: g.customer._id,
        familyId: new Types.ObjectId(),
        installationId,
        tokenHash: 'c'.repeat(64),
        expiresAt,
        purgeAt: new Date(expiresAt.getTime() + sessionRetentionMs),
      };
      const session = await db.models.authSessions.create(input);
      await assert.rejects(db.models.authSessions.create(input), duplicate);
      await assert.rejects(
        db.models.authSessions.create({
          ...input,
          tokenHash: 'd'.repeat(64),
          purgeAt: expiresAt,
        }),
      );
      const deviceInput = {
        accountId: g.customer._id,
        sessionId: session._id,
        installationId,
        audience: 'CUSTOMER' as const,
        platform: 'ANDROID' as const,
        pushToken: 'fixture-push-token',
      };
      const device = await db.models.deviceRegistrations.create(deviceInput);
      await assert.rejects(
        db.models.deviceRegistrations.create(deviceInput),
        duplicate,
      );
      await assert.rejects(
        db.models.deviceRegistrations.create({
          ...deviceInput,
          accountId: g.manager._id,
        }),
      );
      await assert.rejects(
        db.models.deviceRegistrations.create({
          ...deviceInput,
          audience: 'COMPANY',
        }),
      );
      assert.equal('pushToken' in device.toJSON(), false);
      assert.equal('tokenHash' in session.toJSON(), false);
      assert.equal(
        (await db.models.authSessions.findById(session._id))!.tokenHash,
        undefined,
      );
      const replacement = await db.models.authSessions.create({
        ...input,
        tokenHash: 'e'.repeat(64),
      });
      session.status = 'ROTATED';
      session.replacedBySessionId = replacement._id;
      session.rotatedAt = new Date();
      await session.save();
      session.status = 'REVOKED';
      session.revokedAt = new Date();
      await session.save();
      assert.ok(session.replacedBySessionId!.equals(replacement._id));
      session.replacedBySessionId = new Types.ObjectId();
      await assert.rejects(session.save());
    });
  },
);
