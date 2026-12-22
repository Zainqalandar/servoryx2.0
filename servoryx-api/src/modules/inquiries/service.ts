import { createHash, randomUUID } from 'node:crypto';
import mongoose, { Types, type ClientSession, type Connection } from 'mongoose';
import { AppError } from '../../shared/errors';
import { cursorPage, encodeCursor, type Cursor } from '../../shared/pagination';
import { toUtcDate } from '../../shared/contracts';
import { inTransaction, type Models } from '../../shared/persistence/models';
import type { MediaRef } from '../../shared/persistence/values';
import { accessDenied, createAccessPolicy, type Actor } from '../access/policy';
import type { createMediaService } from '../media/service';
import { conversationService } from './conversations';
import { availableOffering, conversationAccess } from './access';
import type {
  InboxQuery,
  InquiryInput,
  MessageInput,
  MessagePageQuery,
} from './contracts';
import { inquiryDto, messageDto, type Inquiry, type Message } from './dto';

const newest = { createdAt: -1, _id: -1 } as const;
const notFound = () =>
  new AppError(404, 'NOT_FOUND', 'Inquiry is unavailable.');

function boundary(cursor: Cursor | undefined, direction: '$lt' | '$gt') {
  if (!cursor) return {};
  const createdAt = new Date(cursor.createdAt);
  return {
    $or: [
      { createdAt: { [direction]: createdAt } },
      { createdAt, _id: { [direction]: new Types.ObjectId(cursor.id) } },
    ],
  };
}
function position(row: Inquiry | Message): Cursor {
  return { v: 1, createdAt: toUtcDate(row.createdAt), id: String(row._id) };
}
function pageResult<T extends Inquiry | Message, D>(
  rows: T[],
  page: { limit: number },
  dto: (row: T) => D,
) {
  const result = cursorPage(rows, page.limit, position);
  return { items: result.items.map(dto), page: result.page };
}
function fingerprint(payload: object) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
function checkFingerprint(saved: Inquiry | Message, expected: string) {
  if (saved.requestFingerprint !== expected)
    throw new AppError(
      409,
      'IDEMPOTENCY_CONFLICT',
      'This request key was already used with different content.',
    );
}
function requestKeyRace(error: unknown, fields: string[]) {
  return (
    error instanceof mongoose.mongo.MongoServerError &&
    error.code === 11000 &&
    error.keyPattern &&
    Object.keys(error.keyPattern).length === fields.length &&
    fields.every(field => error.keyPattern[field] === 1)
  );
}

export function createInquiryService(
  connection: Connection,
  models: Models,
  media: Pick<ReturnType<typeof createMediaService>, 'attach'>,
) {
  const policy = createAccessPolicy(models);
  const allowed = conversationAccess(models);

  async function findAuthorized(
    actor: Actor,
    id: string,
    mode: 'read' | 'reply',
    session: ClientSession | null = null,
  ) {
    const inquiry = await models.inquiries.findById(id).session(session);
    if (!inquiry || !(await allowed(actor, inquiry, mode, session)))
      throw notFound();
    return inquiry;
  }

  async function inboxScope(
    actor: Actor,
    page: Pick<InboxQuery, 'branchId' | 'businessId'>,
  ) {
    let scope;
    const businessId = page.businessId && new Types.ObjectId(page.businessId);
    const branchId = page.branchId && new Types.ObjectId(page.branchId);
    if (actor.role === 'CUSTOMER') {
      if (!(await policy.currentRole(actor, 'CUSTOMER'))) throw accessDenied();
      scope = { customerId: actor._id };
    } else if (actor.role === 'OWNER') {
      const company = await policy.ownedCompany(actor);
      if (!company) throw accessDenied();
      scope = { companyId: company._id };
    } else if (actor.role === 'MANAGER') {
      if (!businessId)
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'Select a business to list inquiries.',
          [{ path: 'businessId', code: 'required' }],
        );
      const branches = await policy.branchFilter(
        actor,
        businessId,
        'INQUIRY_READ',
      );
      scope = {
        companyId: branches.companyId,
        businessId: branches.businessId,
        ...(branches._id ? { branchId: branches._id } : {}),
      };
    } else {
      throw accessDenied();
    }
    return {
      ...scope,
      $and: [
        {
          ...(businessId ? { businessId } : {}),
          ...(branchId ? { branchId } : {}),
        },
      ],
    };
  }

  async function list(actor: Actor, page: InboxQuery) {
    const scope = await inboxScope(actor, page);
    const rows = await models.inquiries
      .find({ ...scope, ...boundary(page.cursor, '$lt') })
      .sort(newest)
      .limit(page.limit + 1);
    return pageResult(rows, page, inquiryDto);
  }

  async function history(actor: Actor, id: string, page: MessagePageQuery) {
    const inquiry = await findAuthorized(actor, id, 'read');
    const forward = !!page.after;
    const rows = await models.messages
      .find({
        inquiryId: inquiry._id,
        ...boundary(page.after ?? page.cursor, forward ? '$gt' : '$lt'),
      })
      .sort(forward ? { createdAt: 1, _id: 1 } : newest)
      .limit(page.limit + 1);
    const newestRead = forward
      ? rows[Math.min(rows.length, page.limit) - 1]
      : rows[0];
    return {
      ...pageResult(rows, page, row => messageDto(row, inquiry)),
      syncCursor: newestRead ? encodeCursor(position(newestRead)) : null,
    };
  }

  async function advanceMessageClock(
    inquiry: Awaited<ReturnType<typeof findAuthorized>>,
    session: ClientSession,
  ) {
    // Lock this inquiry's write position so the cursor cannot overtake a late commit.
    const previous =
      inquiry.lastMessageAt ??
      (
        await models.messages
          .findOne({ inquiryId: inquiry._id })
          .sort(newest)
          .session(session)
      )?.createdAt;
    inquiry.lastMessageAt = new Date(
      Math.max(Date.now(), (previous?.getTime() ?? 0) + 1),
    );
    await inquiry.save({ session });
  }

  async function readAttachments(
    actor: Actor,
    inquiry: Inquiry,
    input: MessageInput,
    initial: boolean,
    session: ClientSession,
  ) {
    const audio = input.kind === 'VOICE';
    const ids = 'attachmentAssetIds' in input ? input.attachmentAssetIds : [];
    if (!ids.length) return { attachments: [] as MediaRef[] };
    const purpose = audio ? 'CHAT_VOICE' : 'CHAT_IMAGE';
    const resourceType = audio ? 'raw' : 'image';
    const assets = await models.mediaAssets
      .find({
        assetId: { $in: ids },
        provider: 'CLOUDINARY',
        uploaderId: actor._id,
        companyId: inquiry.companyId,
        purpose,
        resourceType,
        visibility: 'RESTRICTED',
        status: 'UPLOADED',
        providerPublicId: { $exists: true },
        uploadKey: { $exists: true },
        ...(initial
          ? {
              branchServiceId: inquiry.branchServiceId,
              inquiryId: { $exists: false },
            }
          : { inquiryId: inquiry._id, branchServiceId: { $exists: false } }),
      })
      .session(session);
    if (assets.length !== ids.length)
      throw new AppError(
        403,
        'FORBIDDEN',
        'A chat attachment is unavailable for this submission.',
      );
    return {
      attachments: ids.map(
        (assetId): MediaRef => ({
          assetId,
          resourceType,
          visibility: 'RESTRICTED',
        }),
      ),
      voice: audio ? assets[0]?.voice : undefined,
    };
  }

  async function persistMessage(
    actor: Actor,
    inquiry: Inquiry,
    input: MessageInput,
    digest: string,
    session: ClientSession,
    firstMessageId?: Types.ObjectId,
  ) {
    const { attachments, voice } = await readAttachments(
      actor,
      inquiry,
      input,
      !!firstMessageId,
      session,
    );
    const message = new models.messages({
      _id: firstMessageId ?? new Types.ObjectId(),
      inquiryId: inquiry._id,
      senderId: actor._id,
      requestKey: input.requestKey,
      requestFingerprint: digest,
      kind: input.kind,
      createdAt: inquiry.lastMessageAt,
      body: 'body' in input ? input.body : undefined,
      voice,
      attachments,
      quotation: input.kind === 'QUOTATION' ? input.quotation : undefined,
    });
    message.$locals.mediaActorId = actor._id;
    await message.save({ session });
    for (const { assetId } of attachments)
      await media.attach(
        actor._id,
        assetId,
        input.kind === 'VOICE' ? 'CHAT_VOICE' : 'CHAT_IMAGE',
        message._id,
        session,
      );
    const event = await new models.pendingEvents({
      companyId: inquiry.companyId,
      type: firstMessageId ? 'INQUIRY_CREATED' : 'MESSAGE_CREATED',
      subjectId: firstMessageId ? inquiry._id : message._id,
    }).save({ session });
    if (firstMessageId)
      await new models.activityEvents({
        type: 'INQUIRY_CREATED',
        subjectId: inquiry._id,
        sourceEventId: event._id,
        occurredAt: inquiry.createdAt,
      }).save({ session });
    return message;
  }

  async function create(actor: Actor, input: InquiryInput) {
    const { branchServiceId, body, attachmentAssetIds, requestKey } = input;
    const digest = fingerprint({ branchServiceId, body, attachmentAssetIds });
    const key = { customerId: actor._id, requestKey };
    async function replay(saved: Inquiry, session: ClientSession | null) {
      checkFingerprint(saved, digest);
      if (!saved.firstMessageId)
        throw new Error('Accepted inquiry has no first-message reference.');
      const first = await models.messages
        .findOne({
          _id: saved.firstMessageId,
          inquiryId: saved._id,
          senderId: actor._id,
        })
        .session(session);
      if (!first)
        throw new Error('Accepted inquiry is missing its first message.');
      return {
        created: false,
        data: {
          inquiry: inquiryDto(saved),
          firstMessage: messageDto(first, saved),
        },
      };
    }

    try {
      return await inTransaction(connection, async session => {
        if (!(await policy.currentRole(actor, 'CUSTOMER', session)))
          throw accessDenied();
        const existing = await models.inquiries.findOne(key).session(session);
        if (existing) return replay(existing, session);
        const link = await availableOffering(models, branchServiceId, session);
        if (!link)
          throw new AppError(
            404,
            'NOT_FOUND',
            'Branch service is unavailable.',
          );

        const firstId = new Types.ObjectId();
        const inquiry = await new models.inquiries({
          ...key,
          branchServiceId: link._id,
          requestFingerprint: digest,
          firstMessageId: firstId,
          lastMessageAt: new Date(),
        }).save({ session });
        const firstKey = randomUUID();
        const firstInput = attachmentAssetIds.length
          ? {
              kind: 'IMAGE' as const,
              requestKey: firstKey,
              body,
              attachmentAssetIds,
            }
          : { kind: 'TEXT' as const, requestKey: firstKey, body };
        const first = await persistMessage(
          actor,
          inquiry,
          firstInput,
          digest,
          session,
          firstId,
        );
        return {
          created: true,
          data: {
            inquiry: inquiryDto(inquiry),
            firstMessage: messageDto(first, inquiry),
          },
        };
      });
    } catch (error) {
      // Read the committed winner outside the aborted transaction's snapshot.
      if (requestKeyRace(error, ['customerId', 'requestKey'])) {
        if (!(await policy.currentRole(actor, 'CUSTOMER')))
          throw accessDenied();
        const existing = await models.inquiries.findOne(key);
        if (existing) return replay(existing, null);
      }
      throw error;
    }
  }

  async function send(actor: Actor, id: string, input: MessageInput) {
    const { requestKey, ...payload } = input;
    // Strict schemas emit these fields in a fixed order and normalize text before hashing.
    const digest = fingerprint(payload);
    const key = {
      inquiryId: new Types.ObjectId(id),
      senderId: actor._id,
      requestKey,
    };
    function requireCompany() {
      if (input.kind === 'QUOTATION' && actor.role === 'CUSTOMER')
        throw accessDenied();
    }
    function replay(saved: Message, inquiry: Inquiry) {
      checkFingerprint(saved, digest);
      return { created: false, data: messageDto(saved, inquiry) };
    }
    try {
      return await inTransaction(connection, async session => {
        const inquiry = await findAuthorized(actor, id, 'reply', session);
        const existing = await models.messages.findOne(key).session(session);
        if (existing) return replay(existing, inquiry);
        requireCompany();
        if (
          actor.role === 'MANAGER' &&
          !(await allowed(actor, inquiry, 'send', session))
        )
          throw notFound();
        await advanceMessageClock(inquiry, session);
        const message = await persistMessage(
          actor,
          inquiry,
          input,
          digest,
          session,
        );
        return { created: true, data: messageDto(message, inquiry) };
      });
    } catch (error) {
      if (requestKeyRace(error, ['inquiryId', 'senderId', 'requestKey'])) {
        const inquiry = await findAuthorized(actor, id, 'reply');
        const existing = await models.messages.findOne(key);
        if (existing) return replay(existing, inquiry);
      }
      throw error;
    }
  }

  return {
    async inboxAudience(id: string) {
      const topic = await models.inquiries
        .findById(id)
        .select('companyId customerId')
        .lean();
      if (!topic) return new Set<string>();
      const [company, members] = await Promise.all([
        models.companies.findById(topic.companyId).select('ownerId').lean(),
        models.companyMemberships
          .find({ companyId: topic.companyId, status: 'ACTIVE' })
          .select('accountId')
          .lean(),
      ]);
      return new Set([
        String(topic.customerId),
        String(company?.ownerId),
        ...members.map(m => String(m.accountId)),
      ]);
    },
    ...conversationService(connection, models, inboxScope, findAuthorized),
    list,
    detail: async (actor: Actor, id: string) =>
      inquiryDto(await findAuthorized(actor, id, 'read')),
    history,
    create,
    send,
  };
}
