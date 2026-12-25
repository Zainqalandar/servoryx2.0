import { z } from 'zod';
import { moneySchema, recordId } from '../../shared/contracts';
import { decodeCursor, paginationSchema } from '../../shared/pagination';
import { assetIdentifier, text } from '../../shared/persistence/values';

const requestKey = z.uuid().transform(value => value.toLowerCase());
const attachments = z
  .array(assetIdentifier)
  .max(5)
  .refine(ids => new Set(ids).size === ids.length);

export const inquiryInput = z.strictObject({
  branchServiceId: recordId,
  requestKey,
  body: text(5000),
  attachmentAssetIds: attachments.default([]),
});
export const messageInput = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('TEXT'), requestKey, body: text(5000) }),
  z.strictObject({
    kind: z.literal('IMAGE'),
    requestKey,
    body: text(5000).optional(),
    attachmentAssetIds: attachments.min(1),
  }),
  z.strictObject({
    kind: z.literal('VOICE'),
    requestKey,
    attachmentAssetIds: z.array(assetIdentifier).length(1),
  }),
  z.strictObject({
    kind: z.literal('QUOTATION'),
    requestKey,
    quotation: z.strictObject({
      price: moneySchema,
      estimateText: text(2000),
      validityNote: text(500).optional(),
    }),
  }),
]);
export const inquiryParams = z.strictObject({ inquiryId: recordId });
const paging = paginationSchema.extend({
  limit: paginationSchema.shape.limit.refine(limit => limit <= 50),
});
export const messagePageQuery = paging
  .extend({ after: paginationSchema.shape.cursor })
  .refine(value => !value.cursor || !value.after, { path: ['after'] })
  .transform(({ limit, cursor, after }) => ({
    limit,
    cursor: cursor === undefined ? undefined : decodeCursor(cursor),
    after: after === undefined ? undefined : decodeCursor(after),
  }));
export const inboxQuery = paging
  .extend({ businessId: recordId.optional(), branchId: recordId.optional() })
  .transform(({ limit, cursor, ...scope }) => ({
    ...scope,
    limit,
    cursor: cursor === undefined ? undefined : decodeCursor(cursor),
  }));

export type InquiryInput = z.output<typeof inquiryInput>;
export type MessageInput = z.output<typeof messageInput>;
export type MessagePageQuery = z.output<typeof messagePageQuery>;
export type InboxQuery = z.output<typeof inboxQuery>;

export const conversationQuery = paging
  .extend({
    businessId: recordId.optional(),
    branchId: recordId.optional(),
    branchServiceId: recordId.optional(),
    q: text(120).optional(),
    filter: z.enum(['all', 'unread', 'unanswered']).default('all'),
  })
  .transform(({ cursor, ...input }) => ({
    ...input,
    cursor: cursor ? decodeCursor(cursor) : undefined,
  }));
export const readInput = z.strictObject({
  messageId: recordId,
  status: z.enum(['DELIVERED', 'SEEN']).default('SEEN'),
});
export const discussionQuery = paging.transform(({ cursor, limit }) => ({
  limit,
  cursor: cursor ? decodeCursor(cursor) : undefined,
}));
export const topicQuery = paging
  .extend({
    kind: z.enum(['QUOTATION', 'IMAGE']).optional(),
  })
  .transform(({ cursor, ...input }) => ({
    ...input,
    cursor: cursor ? decodeCursor(cursor) : undefined,
  }));
export type ConversationQuery = z.output<typeof conversationQuery>;
export type TopicQuery = z.output<typeof topicQuery>;
