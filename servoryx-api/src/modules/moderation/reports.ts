import { createHash } from 'node:crypto';
import mongoose, {
  Types,
  type ClientSession,
  type Connection,
  type HydratedDocument,
} from 'mongoose';
import type { z } from 'zod';
import { moneyDto } from '../../shared/persistence/values';
import { AppError } from '../../shared/errors';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import {
  accessDenied,
  createAccessPolicy,
  type Actor,
  type Target,
} from '../access/policy';
import { publicPageResult, type PublicPage } from '../discovery/contracts';
import {
  availableBranchProfile,
  availableBusinessProfile,
  availableCompanyProfile,
  branchProfile,
} from '../discovery/pipelines';
import { conversationAccess } from '../inquiries/access';
import { containsRef, missing as mediaMissing } from '../media/access';
import type { createMediaService } from '../media/service';
import { publicShowcaseScope, showcaseAction } from '../showcase/scope';
import { reportDecision, reportInput, reportStatus } from './contracts';
import {
  type createAdminRecords,
  pageStages,
  stale,
  unavailable,
} from './records';

type Input = z.infer<typeof reportInput>;
type Report = Records['reports'] & { _id: Types.ObjectId };
type ReportDoc = HydratedDocument<Records['reports']>;
type ReportsStatus = z.infer<typeof reportStatus>;

function receipt(row: Report) {
  return {
    id: String(row._id),
    targetType: row.targetType,
    targetId: String(row.targetId),
    status: row.status,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
    decidedAt: row.decidedAt?.toISOString() ?? null,
    resultingTargetState: row.resultingTargetState ?? null,
  };
}

export function createReports(
  connection: Connection,
  models: Models,
  records: ReturnType<typeof createAdminRecords>,
  media: ReturnType<typeof createMediaService>,
) {
  const policy = createAccessPolicy(models);
  const conversation = conversationAccess(models);

  async function member(actor: Actor, session: ClientSession) {
    if (
      actor.role === 'ADMIN' ||
      !(await policy.currentRole(actor, actor.role, session))
    )
      throw accessDenied();
  }

  async function relatedMessage(
    messageId: Types.ObjectId,
    session: ClientSession,
  ) {
    const message = await models.messages.findById(messageId).session(session);
    const inquiry =
      message &&
      (await models.inquiries.findById(message.inquiryId).session(session));
    if (!message || !inquiry) throw unavailable();
    return { message, inquiry };
  }

  async function checkTarget(
    actor: Actor,
    input: Input,
    session: ClientSession,
  ) {
    const targetId = new Types.ObjectId(input.targetId);
    if (input.targetType === 'ACCOUNT' && targetId.equals(actor._id))
      return false;
    if (input.targetType === 'MESSAGE') {
      const { inquiry } = await relatedMessage(targetId, session);
      return conversation(actor, inquiry, 'read', session);
    }
    if (input.targetType === 'ACCOUNT') {
      const inquiry = await models.inquiries
        .findById(input.contextId)
        .session(session);
      if (!inquiry || !(await conversation(actor, inquiry, 'read', session)))
        return false;
      if (actor.role !== 'CUSTOMER') return inquiry.customerId.equals(targetId);
      const company = await models.companies
        .findById(inquiry.companyId)
        .select('ownerId')
        .session(session);
      if (company?.ownerId.equals(targetId)) return true;
      return !!(await models.messages
        .exists({ inquiryId: inquiry._id, senderId: targetId })
        .session(session));
    }
    if (input.targetType === 'REVIEW') {
      const review = await models.reviews
        .findOne({ _id: targetId, moderationStatus: 'VISIBLE' })
        .session(session);
      if (!review) return false;
      const target = { scope: 'BRANCH' as const, targetId: review.branchId };
      if (
        review.customerId.equals(actor._id) ||
        (await policy.allows(actor, target, ['REVIEW_READ'], { session }))
      )
        return true;
      // A visible review can appear on any currently available parent profile.
      for (const candidate of [
        target,
        { scope: 'BUSINESS' as const, targetId: review.businessId },
        { scope: 'COMPANY' as const, targetId: review.companyId },
      ]) {
        const [visible] = await publicShowcaseScope(models, candidate, session);
        if (visible?.companyId.equals(review.companyId)) return true;
      }
      return false;
    }
    if (input.targetType === 'SERVICE') {
      const service = await models.services.findById(targetId).session(session);
      if (!service) return false;
      if (
        await policy.allows(
          actor,
          { scope: 'BUSINESS', targetId: service.businessId },
          ['CATALOGUE_MANAGE'],
          { session },
        )
      )
        return true;
      if (!input.contextId) return false;
      const [branch] = await models.branches
        .aggregate<{ preview: unknown[] }>(
          branchProfile(
            new Types.ObjectId(input.contextId),
            undefined,
            targetId,
          ),
        )
        .session(session);
      return !!branch?.preview[0];
    }
    if (input.targetType === 'PRODUCT' || input.targetType === 'PORTFOLIO') {
      const product =
        input.targetType === 'PRODUCT'
          ? await models.productListings.findById(targetId).session(session)
          : null;
      const post =
        input.targetType === 'PORTFOLIO'
          ? await models.portfolioPosts.findById(targetId).session(session)
          : null;
      const item = product ?? post;
      if (!item || item.status === 'REMOVED') return false;
      const scope: Target = product
        ? { scope: 'BUSINESS', targetId: product.businessId }
        : { scope: post!.scope, targetId: post!.targetId };
      if (
        await policy.allows(
          actor,
          scope,
          [showcaseAction(product ? 'products' : 'portfolio')],
          { session },
        )
      )
        return true;
      if (item.status !== 'ACTIVE' || item.active === false) return false;
      const [visible] = await publicShowcaseScope(models, scope, session);
      return !!visible?.companyId.equals(item.companyId);
    }
    const scope = input.targetType;
    const target = { scope, targetId };
    // Owners and scoped Managers can report records they can inspect privately.
    if (await policy.allows(actor, target, ['BRANCH_READ'], { session }))
      return true;
    const [row] =
      scope === 'COMPANY'
        ? await models.companies
            .aggregate(availableCompanyProfile(targetId))
            .session(session)
        : scope === 'BUSINESS'
        ? await models.businesses
            .aggregate(availableBusinessProfile(targetId))
            .session(session)
        : await models.branches
            .aggregate(availableBranchProfile(targetId))
            .session(session);
    return !!row;
  }

  async function submit(actor: Actor, input: Input) {
    const key = { reporterId: actor._id, requestKey: input.requestKey };
    const fingerprint = createHash('sha256')
      .update(
        JSON.stringify([
          input.targetType,
          input.targetId,
          input.contextId ?? null,
          input.reason,
        ]),
      )
      .digest('hex');
    function prior(row: Report) {
      if (row.requestFingerprint !== fingerprint)
        throw new AppError(
          409,
          'CONFLICT',
          'This report request key is already in use.',
        );
      return { created: false, data: receipt(row) };
    }
    try {
      return await inTransaction(connection, async session => {
        await member(actor, session);
        const existing = await models.reports.findOne(key).session(session);
        if (existing) return prior(existing);
        if (!(await checkTarget(actor, input, session))) throw unavailable();
        const row = await new models.reports({
          ...key,
          targetType: input.targetType,
          targetId: input.targetId,
          reason: input.reason,
          requestFingerprint: fingerprint,
          evidenceMessageIds:
            input.targetType === 'MESSAGE' ? [input.targetId] : [],
        }).save({ session });
        return { created: true, data: receipt(row) };
      });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000 &&
        error.keyPattern?.requestKey === 1
      ) {
        return inTransaction(connection, async session => {
          await member(actor, session);
          const existing = await models.reports.findOne(key).session(session);
          if (existing) return prior(existing);
          throw error;
        });
      }
      throw error;
    }
  }

  function page(
    actor: Actor,
    admin: boolean,
    page: PublicPage,
    status?: ReportsStatus,
  ) {
    return inTransaction(connection, async session => {
      if (admin) await records.admin(actor, session);
      else await member(actor, session);
      const rows = await models.reports
        .aggregate<Report>([
          {
            $match: {
              ...(status ? { status } : {}),
              ...(!admin ? { reporterId: actor._id } : {}),
            },
          },
          ...pageStages(page),
          {
            $project: {
              targetType: 1,
              targetId: 1,
              reporterId: 1,
              reason: 1,
              status: 1,
              createdAt: 1,
              decidedAt: 1,
              resultingTargetState: 1,
            },
          },
        ])
        .session(session)
        .option({ maxTimeMS: 8000 });
      return publicPageResult(rows, page, row =>
        admin
          ? { ...receipt(row), reporterId: String(row.reporterId) }
          : receipt(row),
      );
    });
  }

  async function publicTarget(row: ReportDoc, session: ClientSession) {
    if (row.targetType === 'MESSAGE') return null;
    if (row.targetType === 'REVIEW') {
      const review = await models.reviews
        .findById(row.targetId)
        .select('stars text moderationStatus')
        .session(session);
      return review
        ? {
            kind: 'REVIEW',
            name: 'Inquiry review',
            state: review.moderationStatus,
            description: review.text,
            stars: review.stars,
          }
        : null;
    }
    const target = await records.detailInSession(
      row.targetType,
      String(row.targetId),
      session,
    );
    return {
      kind: target.kind,
      name: target.name,
      state: target.state,
      description: target.details.description,
      stars: null,
    };
  }

  function detail(actor: Actor, id: string) {
    return inTransaction(connection, async session => {
      await records.admin(actor, session);
      const row = await models.reports.findById(id).session(session);
      if (!row) throw unavailable();
      const target = await publicTarget(row, session).catch(
        (error: unknown) => {
          if (error instanceof AppError && error.status === 404) return null;
          throw error;
        },
      );
      let evidence = null;
      if (row.targetType === 'MESSAGE' && row.status === 'UNDER_REVIEW') {
        const { message } = await relatedMessage(row.targetId, session);
        evidence = {
          id: String(message._id),
          body: message.body ?? null,
          kind: message.kind,
          quotation: message.quotation
            ? {
                summary: message.quotation.estimateText,
                price: moneyDto(message.quotation.price),
                validityNote: message.quotation.validityNote ?? null,
              }
            : null,
          attachments: message.attachments.map(ref => ({
            assetId: ref.assetId,
            visibility: ref.visibility,
            resourceType: ref.resourceType,
          })),
          createdAt: message.createdAt.toISOString(),
        };
      }
      const reporter = await models.accounts
        .findById(row.reporterId)
        .select('name role')
        .session(session);
      return {
        ...receipt(row),
        reporterId: String(row.reporterId),
        reporterName: reporter?.name ?? null,
        reporterRole: reporter?.role ?? null,
        decision: row.decision ?? null,
        target,
        evidence,
        audit: await records.history('REPORT', id, session),
      };
    });
  }

  async function decide(
    actor: Actor,
    id: string,
    input: z.infer<typeof reportDecision>,
    requestId: string,
  ) {
    const signal = await inTransaction(connection, async session => {
      await records.admin(actor, session);
      const row = await models.reports.findById(id).session(session);
      if (!row) throw unavailable();
      if (row.status !== input.expectedStatus) throw stale();
      const context = { actor, session, requestId };
      let result = null;
      if (input.action === 'RESOLVE' && input.moderation) {
        if (row.targetType === 'MESSAGE') throw stale();
        result = await records.apply(
          context,
          row.targetType,
          String(row.targetId),
          { ...input.moderation, note: input.note },
        );
        row.resultingTargetState = input.moderation.state;
      }
      row.status =
        input.action === 'START'
          ? 'UNDER_REVIEW'
          : input.action === 'DISMISS'
          ? 'DISMISSED'
          : 'RESOLVED';
      row.reviewerId = actor._id;
      if (input.action !== 'START') {
        row.decision = input.note;
        row.decidedAt = new Date();
      }
      await row.save({ session });
      await records.audit(context, {
        action:
          input.action === 'START' ? 'REPORT_REVIEW_STARTED' : 'REPORT_DECIDED',
        targetType: 'REPORT',
        targetId: id,
        previousState: input.expectedStatus,
        newState: row.status,
        note: input.note,
      });
      return result;
    });
    records.signal(signal);
    return detail(actor, id);
  }

  function evidenceTicket(actor: Actor, reportId: string, assetId: string) {
    return inTransaction(connection, async session => {
      await records.admin(actor, session);
      const report = await models.reports
        .findOne({
          _id: reportId,
          status: 'UNDER_REVIEW',
          targetType: 'MESSAGE',
        })
        .session(session);
      if (!report) throw mediaMissing();
      const message = await models.messages
        .findById(report.targetId)
        .session(session);
      if (!message || !containsRef(message.attachments, assetId))
        throw mediaMissing();
      const asset = await models.mediaAssets
        .findOne({
          assetId,
          purpose: 'CHAT_IMAGE',
          status: 'ATTACHED',
          visibility: 'RESTRICTED',
          targetType: 'MESSAGE',
          targetId: message._id,
        })
        .session(session);
      if (!asset) throw mediaMissing();
      return media.issueTicket(asset);
    });
  }

  return { submit, page, detail, decide, evidenceTicket };
}
