import { z } from 'zod';
import { authorized } from '../../services/session';
import { currency, recordId } from '../owner/contracts';
import type { Money } from '../discovery/discoveryApi';

const utc = z.iso.datetime({ precision: 3 });
const money = z.object({
  amount: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/),
  currencyCode: currency,
});
const chatImage = z.object({
  assetId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
  resourceType: z.literal('image'),
  visibility: z.literal('RESTRICTED'),
});
const offering = z.object({
  companyName: z.string().min(1),
  businessName: z.string().min(1),
  branchName: z.string().min(1),
  serviceName: z.string().min(1),
  price: money,
});
const inquiry = z.object({
  id: recordId,
  customerId: recordId,
  companyId: recordId,
  businessId: recordId,
  branchId: recordId,
  serviceId: recordId,
  branchServiceId: recordId,
  offering,
  createdAt: utc,
});
export const savedMessage = z
  .object({
    id: recordId,
    inquiryId: recordId,
    senderId: recordId,
    senderSide: z.enum(['CUSTOMER', 'COMPANY']),
    kind: z.enum(['TEXT', 'IMAGE', 'VOICE', 'QUOTATION']),
    body: z.string().max(5000).nullable(),
    attachments: z
      .array(chatImage.extend({ resourceType: z.enum(['image', 'raw']) }))
      .max(5),
    voice: z
      .object({
        durationMs: z.number().int().min(500).max(120000),
        waveform: z.array(z.number().int().min(0).max(100)).length(32),
      })
      .optional(),
    quotation: z
      .object({
        price: money,
        estimateText: z.string().min(1).max(2000),
        validityNote: z.string().max(500).nullable(),
      })
      .nullable(),
    createdAt: utc,
  })
  .refine(message =>
    message.kind === 'VOICE'
      ? !!message.voice &&
        !message.body &&
        !message.quotation &&
        message.attachments.length === 1 &&
        message.attachments[0].resourceType === 'raw'
      : !message.voice &&
        message.attachments.every(item => item.resourceType === 'image'),
  );
const created = z.object({ inquiry, firstMessage: savedMessage });
export type Inquiry = z.infer<typeof inquiry>;
export type Message = z.infer<typeof savedMessage>;
export type OfferingContext = z.infer<typeof offering>;
const publicPhoto = chatImage
  .extend({ visibility: z.literal('PUBLIC') })
  .nullable();
export const receiptEvent = z.strictObject({
  inquiryId: recordId,
  messageId: recordId,
  createdAt: utc,
  status: z.enum(['DELIVERED', 'SEEN']),
});
export type ReceiptEvent = z.infer<typeof receiptEvent>;
const receipt = z.enum(['SENT', 'DELIVERED', 'SEEN']);
export type MessageReceipt = z.infer<typeof receipt>;
const identity = z.object({
  companyName: z.string(),
  branchName: z.string(),
  city: z.string(),
  businessType: z.enum(['PLUMBING', 'ELECTRICAL']).nullable(),
  verified: z.boolean(),
  customerName: z.string().nullable(),
  logo: publicPhoto,
});
const entry = z.object({
  inquiry,
  message: savedMessage,
  identity,
  first: z.boolean(),
  available: z.boolean(),
  image: publicPhoto,
  staff: z
    .object({ name: z.string(), role: z.enum(['MANAGER', 'OWNER']) })
    .nullable(),
  unread: z.number().int().nonnegative(),
  receipt: receipt.nullable().optional(),
});
export type ChatEntry = z.infer<typeof entry>;
export type Identity = z.infer<typeof identity>;
export type ChatFilter = 'all' | 'unread' | 'unanswered';
export type ChatSearch = {
  businessId?: string;
  branchId?: string;
  branchServiceId?: string;
  filter?: ChatFilter;
  q?: string;
  limit?: number;
};
export type InquirySelection = {
  image?: Identity['logo'];
  logo?: Identity['logo'];
  city?: string;
  companyId: string;
  businessId: string;
  branchId: string;
  serviceId: string;
  branchServiceId: string;
  offering: OfferingContext;
};

export type OpenInquiry = {
  branchServiceId: string;
  body: string;
  attachmentAssetIds?: string[];
};
export type SendMessage =
  | { kind: 'TEXT'; body: string }
  | { kind: 'VOICE'; attachmentAssetIds: string[] }
  | { kind: 'IMAGE'; body?: string; attachmentAssetIds: string[] }
  | {
      kind: 'QUOTATION';
      quotation: { price: Money; estimateText: string; validityNote?: string };
    };

function page<T>(item: z.ZodType<T>) {
  return z.object({
    items: z.array(item).max(50),
    page: z.object({
      nextCursor: z
        .string()
        .regex(/^[A-Za-z0-9_-]{1,256}$/)
        .nullable(),
      hasMore: z.boolean(),
      limit: z.number().int().min(1).max(50),
    }),
  });
}

const root = '/inquiries';
const route = (id: string) => root + '/' + recordId.parse(id);
const inquiryPage = page(inquiry);
const messagePage = page(savedMessage).extend({
  syncCursor: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,256}$/)
    .nullable()
    .optional(),
});
export const conversationInbox = page(entry).extend({
  unreadChats: z.number().int().nonnegative(),
  unreadMessages: z.number().int().nonnegative(),
});
export const conversationTimeline = page(entry).extend({
  syncCursor: messagePage.shape.syncCursor,
});
export const cachedConversationTimeline = conversationTimeline.extend({
  anchorId: recordId,
});
const branches = page(
  z.object({
    id: recordId,
    name: z.string(),
    businessId: recordId,
    businessType: z.enum(['PLUMBING', 'ELECTRICAL']),
    companyName: z.string(),
    logo: publicPhoto,
    city: z.string(),
  }),
);
export const inquiryApi = {
  chats: (search: ChatSearch, cursor: string | null, signal: AbortSignal) =>
    authorized(conversationInbox, {
      url: '/conversations',
      params: { ...search, cursor },
      signal,
    }),
  branches: (
    businessId: string | undefined,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(branches, {
      url: '/conversations/branches',
      params: { businessId, cursor },
      signal,
    }),
  timeline: (
    id: string,
    cursor: string | null,
    signal: AbortSignal,
    kind?: 'IMAGE' | 'QUOTATION',
  ) =>
    authorized(conversationTimeline, {
      url: route(id) + '/timeline',
      params: { cursor, kind },
      signal,
    }),
  discussions: (id: string, cursor: string | null, signal: AbortSignal) =>
    authorized(conversationTimeline, {
      url: route(id) + '/discussions',
      params: { cursor },
      signal,
    }),
  read: (
    id: string,
    messageId: string,
    signal: AbortSignal,
    status?: 'DELIVERED',
  ) =>
    authorized(z.object({ recorded: z.literal(true) }), {
      url: route(id) + '/read',
      method: 'POST',
      data: { messageId, ...(status ? { status } : {}) },
      signal,
    }),
  list: (
    businessId: string | undefined,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(inquiryPage, {
      url: root,
      params: { businessId, cursor },
      signal,
    }),
  detail: (id: string, signal: AbortSignal) =>
    authorized(inquiry, { url: route(id), signal }),
  history: (id: string, cursor: string | null, signal: AbortSignal) =>
    authorized(messagePage, {
      url: route(id) + '/messages',
      params: { cursor },
      signal,
    }),
  catchUp: (id: string, after: string, signal: AbortSignal) =>
    authorized(messagePage, {
      url: route(id) + '/messages',
      params: { after, limit: 50 },
      signal,
    }),
  create: (input: OpenInquiry, requestKey: string, signal: AbortSignal) =>
    authorized(created, {
      url: root,
      method: 'POST',
      data: { ...input, requestKey },
      signal,
    }),
  send: (
    id: string,
    input: SendMessage,
    requestKey: string,
    signal: AbortSignal,
  ) =>
    authorized(savedMessage, {
      url: route(id) + '/messages',
      method: 'POST',
      data: { ...input, requestKey },
      signal,
    }),
};
