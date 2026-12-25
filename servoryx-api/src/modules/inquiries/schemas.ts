import { z } from 'zod';
import { Schema } from 'mongoose';
import { defineRecord } from '../../shared/persistence/definition';
import {
  objectId,
  text,
  hash,
  moneyValue,
  restrictedMedia,
  voiceMetadata,
  voiceSchema,
  date,
  integer,
  idField,
  optionalId,
  stringField,
  enumField,
  countField,
  moneyMongoSchema,
  mediaSchema,
} from '../../shared/persistence/values';
export const eventTypes = [
  'INQUIRY_CREATED',
  'MESSAGE_CREATED',
  'REVIEW_CREATED',
  'COMPANY_SUBMITTED',
  'COMPANY_VERIFIED',
  'INVITATION_ACCEPTED',
  'MEMBERSHIP_REVOKED',
  'GRANT_CHANGED',
] as const;
export const scopeFields = {
  companyId: idField('companies'),
  businessId: idField('businesses'),
  branchId: idField('branches'),
  serviceId: idField('services'),
};
const scopeValues = {
  companyId: objectId,
  businessId: objectId,
  branchId: objectId,
  serviceId: objectId,
};
export const inquiry = defineRecord(
  z.strictObject({
    ...scopeValues,
    customerId: objectId,
    branchServiceId: objectId,
    requestKey: z.uuid(),
    requestFingerprint: hash,
    firstMessageId: objectId.optional(),
    lastMessageAt: date.optional(),
    offeringSnapshot: z.strictObject({
      companyName: text(160),
      businessName: text(160),
      branchName: text(160),
      serviceName: text(160),
      price: moneyValue,
    }),
  }),
  {
    ...scopeFields,
    customerId: idField('accounts'),
    branchServiceId: idField('branchServices'),
    requestKey: stringField(36),
    requestFingerprint: stringField(64),
    firstMessageId: { type: Schema.Types.ObjectId, ref: 'messages' },
    lastMessageAt: Date,
    offeringSnapshot: {
      type: new Schema(
        {
          companyName: stringField(160),
          businessName: stringField(160),
          branchName: stringField(160),
          serviceName: stringField(160),
          price: { type: moneyMongoSchema, required: true },
        },
        { _id: false, versionKey: false, strict: 'throw' },
      ),
      required: true,
    },
  },
  [
    [
      { customerId: 1, requestKey: 1 },
      { unique: true, name: 'inquiry_request_unique' },
    ],
    [{ customerId: 1, updatedAt: -1, _id: -1 }],
    [{ companyId: 1, updatedAt: -1, _id: -1 }],
    [{ branchId: 1, updatedAt: -1, _id: -1 }],
    [{ customerId: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, businessId: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, businessId: 1, branchId: 1, createdAt: -1 }],
    [{ branchId: 1, createdAt: -1, _id: -1 }],
  ],
);
export const message = defineRecord(
  z
    .strictObject({
      inquiryId: objectId,
      senderId: objectId,
      requestKey: z.uuid(),
      requestFingerprint: hash,
      kind: z.enum(['TEXT', 'IMAGE', 'VOICE', 'QUOTATION']),
      body: text(5000).optional(),
      attachments: z.array(restrictedMedia).max(5),
      voice: voiceMetadata.optional(),
      quotation: z
        .strictObject({
          price: moneyValue,
          estimateText: text(2000),
          validityNote: text(500).optional(),
        })
        .optional(),
    })
    .refine(value => !!value.voice === (value.kind === 'VOICE'))
    .refine(value =>
      value.kind === 'VOICE'
        ? !value.body &&
          !value.quotation &&
          value.attachments.length === 1 &&
          value.attachments[0]?.resourceType === 'raw'
        : value.kind === 'TEXT'
        ? !!value.body && !value.attachments.length && !value.quotation
        : value.kind === 'IMAGE'
        ? value.attachments.length > 0 &&
          value.attachments.every(ref => ref.resourceType === 'image') &&
          !value.quotation
        : !!value.quotation && !value.attachments.length,
    ),
  {
    inquiryId: idField('inquiries'),
    senderId: idField('accounts'),
    requestKey: stringField(36),
    requestFingerprint: stringField(64),
    kind: enumField(['TEXT', 'IMAGE', 'VOICE', 'QUOTATION']),
    body: { type: String, trim: true, maxlength: 5000 },
    voice: { type: voiceSchema },
    attachments: { type: [mediaSchema], required: true, default: [] },
    quotation: {
      type: new Schema(
        {
          price: { type: moneyMongoSchema, required: true },
          estimateText: stringField(2000),
          validityNote: { type: String, maxlength: 500 },
        },
        { _id: false, versionKey: false, strict: 'throw' },
      ),
    },
  },
  [
    [
      { inquiryId: 1, senderId: 1, requestKey: 1 },
      { unique: true, name: 'message_request_unique' },
    ],
    [{ inquiryId: 1, createdAt: -1, _id: -1 }],
  ],
);
export const pendingEvent = defineRecord(
  z
    .strictObject({
      subjectId: objectId,
      companyId: objectId,
      type: z.enum(eventTypes),
      status: z.enum(['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED']),
      attempts: integer(),
      availableAt: date,
      lockedUntil: date.optional(),
      lockedBy: z.uuid().optional(),
      lastErrorCode: z
        .string()
        .regex(/^[A-Z_]{1,80}$/)
        .optional(),
      processedAt: date.optional(),
    })
    .refine(
      value =>
        (value.status === 'PROCESSING'
          ? !!value.lockedUntil && !!value.lockedBy
          : !value.lockedUntil && !value.lockedBy) &&
        (value.status === 'PROCESSED'
          ? !!value.processedAt
          : !value.processedAt),
    ),
  {
    subjectId: { type: Schema.Types.ObjectId, required: true },
    companyId: idField('companies'),
    type: enumField(eventTypes),
    status: enumField(
      ['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED'],
      'PENDING',
    ),
    attempts: countField,
    availableAt: { type: Date, required: true, default: Date.now },
    lockedUntil: Date,
    lockedBy: String,
    lastErrorCode: String,
    processedAt: Date,
  },
  [
    [{ status: 1, availableAt: 1, lockedUntil: 1 }],
    [{ status: 1, lockedUntil: 1 }],
  ],
);
export const notification = defineRecord(
  z.strictObject({
    recipientId: objectId,
    eventId: objectId,
    type: z.enum(eventTypes),
    targetId: objectId,
    readAt: date.optional(),
    pushStatus: z.enum(['PENDING', 'SENT', 'FAILED', 'SKIPPED']),
    pushAttempts: integer(),
    lastPushAt: date.optional(),
  }),
  {
    recipientId: idField('accounts'),
    eventId: idField('pendingEvents'),
    type: enumField(eventTypes),
    targetId: { type: Schema.Types.ObjectId, required: true },
    readAt: Date,
    pushStatus: enumField(['PENDING', 'SENT', 'FAILED', 'SKIPPED'], 'PENDING'),
    pushAttempts: countField,
    lastPushAt: Date,
  },
  [
    [
      { recipientId: 1, eventId: 1 },
      { unique: true, name: 'notification_event_unique' },
    ],
    [{ recipientId: 1, createdAt: -1, _id: -1 }],
  ],
);

// Each participant advances delivery and read positions independently.
export const inquiryRead = defineRecord(
  z
    .strictObject({
      accountId: objectId,
      inquiryId: objectId,
      messageId: objectId.optional(),
      through: date.optional(),
      deliveredMessageId: objectId.optional(),
      deliveredThrough: date.optional(),
    })
    .refine(r => !!r.messageId === !!r.through)
    .refine(r => !!r.deliveredMessageId === !!r.deliveredThrough)
    .refine(r => !!r.messageId || !!r.deliveredMessageId),
  {
    accountId: idField('accounts'),
    inquiryId: idField('inquiries'),
    messageId: optionalId('messages'),
    through: { type: Date },
    deliveredMessageId: optionalId('messages'),
    deliveredThrough: { type: Date },
  },
  [
    [
      { accountId: 1, inquiryId: 1 },
      { unique: true, name: 'inquiry_reader_unique' },
    ],
    [{ inquiryId: 1 }],
  ],
);
