import { Schema } from 'mongoose';
import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import { scopeFields } from '../inquiries/schemas';
import {
  objectId,
  text,
  integer,
  date,
  moneyValue,
  publicImage,
  idField,
  optionalId,
  enumField,
  stringField,
  mediaSchema,
  moneyMongoSchema,
  contentStates,
  hash,
} from '../../shared/persistence/values';
const originalRequest = {
  createdBy: objectId.optional(),
  requestKey: z.uuid().optional(),
  requestFingerprint: hash.optional(),
};
const publicationFields = {
  active: { type: Boolean, default: true },
  createdBy: optionalId('accounts'),
  requestKey: String,
  requestFingerprint: String,
};
const publicationKey = [
  { createdBy: 1, requestKey: 1 } as const,
  {
    unique: true,
    partialFilterExpression: { requestKey: { $type: 'string' } },
  },
] as const;
const validPublicationKey = (
  row: z.infer<z.ZodObject<typeof originalRequest>>,
) =>
  row.requestKey
    ? Boolean(row.createdBy && row.requestFingerprint)
    : !row.createdBy && !row.requestFingerprint;
export const review = defineRecord(
  z.strictObject({
    inquiryId: objectId,
    customerId: objectId,
    companyId: objectId,
    businessId: objectId,
    branchId: objectId,
    serviceId: objectId,
    stars: integer(1, 5),
    text: text(3000),
    moderationStatus: z.enum(['VISIBLE', 'HIDDEN', 'REMOVED']),
  }),
  {
    ...scopeFields,
    inquiryId: idField('inquiries'),
    customerId: idField('accounts'),
    stars: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    text: stringField(3000),
    moderationStatus: enumField(['VISIBLE', 'HIDDEN', 'REMOVED'], 'VISIBLE'),
  },
  [
    [{ inquiryId: 1 }, { unique: true, name: 'one_review_per_inquiry' }],
    [{ companyId: 1, moderationStatus: 1, createdAt: -1, _id: -1 }],
    [{ businessId: 1, moderationStatus: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, businessId: 1, moderationStatus: 1, createdAt: -1 }],
    [{ branchId: 1, moderationStatus: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, moderationStatus: 1, stars: 1 }],
    [{ businessId: 1, moderationStatus: 1, companyId: 1, stars: 1 }],
    [
      {
        branchId: 1,
        moderationStatus: 1,
        companyId: 1,
        businessId: 1,
        stars: 1,
      },
    ],
    [
      {
        companyId: 1,
        businessId: 1,
        branchId: 1,
        moderationStatus: 1,
        createdAt: -1,
      },
    ],
  ],
);
export const product = defineRecord(
  z
    .strictObject({
      ...originalRequest,
      active: z.boolean().optional(),
      companyId: objectId,
      businessId: objectId,
      name: text(160),
      description: text(4000),
      image: publicImage,
      price: moneyValue.optional(),
      status: z.enum(contentStates),
    })
    .refine(validPublicationKey),
  {
    ...publicationFields,
    companyId: idField('companies'),
    businessId: idField('businesses'),
    name: stringField(160),
    description: stringField(4000),
    image: { type: mediaSchema, required: true },
    price: moneyMongoSchema,
    status: enumField(contentStates, 'ACTIVE'),
  },
  [
    [{ companyId: 1, businessId: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, businessId: 1, status: 1, createdAt: -1, _id: -1 }],
    [...publicationKey],
  ],
);
export const portfolio = defineRecord(
  z
    .strictObject({
      ...originalRequest,
      active: z.boolean().optional(),
      companyId: objectId,
      scope: z.enum(['COMPANY', 'BUSINESS', 'BRANCH']),
      targetId: objectId,
      caption: text(4000),
      media: z
        .array(publicImage)
        .min(1)
        .max(10)
        .refine(
          items =>
            new Set(items.map(item => item.assetId)).size === items.length,
        ),
      status: z.enum(contentStates),
    })
    .refine(validPublicationKey),
  {
    ...publicationFields,
    companyId: idField('companies'),
    scope: enumField(['COMPANY', 'BUSINESS', 'BRANCH']),
    targetId: { type: Schema.Types.ObjectId, required: true },
    caption: stringField(4000),
    media: { type: [mediaSchema], required: true, default: undefined },
    status: enumField(contentStates, 'ACTIVE'),
  },
  [
    [{ companyId: 1, scope: 1, targetId: 1, createdAt: -1, _id: -1 }],
    [
      {
        companyId: 1,
        scope: 1,
        targetId: 1,
        status: 1,
        createdAt: -1,
        _id: -1,
      },
    ],
    [...publicationKey],
  ],
);
export const viewTypes = [
  'COMPANY_VIEW',
  'BUSINESS_VIEW',
  'BRANCH_VIEW',
  'SERVICE_VIEW',
  'BRANCH_SERVICE_VIEW',
  'PRODUCT_VIEW',
  'PORTFOLIO_VIEW',
] as const;
const sourceTypes = ['INQUIRY_CREATED', 'REVIEW_CREATED'] as const;
const activityTypes = [...viewTypes, ...sourceTypes] as const;

export const activity = defineRecord(
  z
    .strictObject({
      companyId: objectId,
      businessId: objectId.optional(),
      branchId: objectId.optional(),
      subjectId: objectId,
      type: z.enum(activityTypes),
      occurredAt: date,
      sourceEventId: objectId.optional(),
    })
    .refine(
      value =>
        ['INQUIRY_CREATED', 'REVIEW_CREATED'].includes(value.type) ===
        Boolean(value.sourceEventId),
    ),
  {
    companyId: idField('companies'),
    businessId: optionalId('businesses'),
    branchId: optionalId('branches'),
    subjectId: { type: Schema.Types.ObjectId, required: true },
    type: enumField(activityTypes),
    occurredAt: { type: Date, required: true, default: Date.now },
    sourceEventId: optionalId('pendingEvents'),
  },
  [
    [{ companyId: 1, type: 1, occurredAt: -1 }],
    [{ companyId: 1, businessId: 1, type: 1, occurredAt: -1 }],
    [{ companyId: 1, businessId: 1, branchId: 1, type: 1, occurredAt: -1 }],
    [
      { type: 1, subjectId: 1 },
      {
        unique: true,
        name: 'activity_source_subject_unique',
        partialFilterExpression: { sourceEventId: { $type: 'objectId' } },
      },
    ],
    [
      { type: 1, sourceEventId: 1 },
      {
        unique: true,
        name: 'activity_source_unique',
        partialFilterExpression: { sourceEventId: { $type: 'objectId' } },
      },
    ],
  ],
);
export const reportTargets = [
  'COMPANY',
  'BUSINESS',
  'BRANCH',
  'SERVICE',
  'PRODUCT',
  'PORTFOLIO',
  'REVIEW',
  'MESSAGE',
  'ACCOUNT',
] as const;
export const reportStatuses = ['OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED'] as const;
export const report = defineRecord(
  z
    .strictObject({
      reporterId: objectId,
      targetType: z.enum(reportTargets),
      targetId: objectId,
      reason: text(2000),
      status: z.enum(reportStatuses),
      requestKey: z.uuid().optional(),
      requestFingerprint: hash.optional(),
      resultingTargetState: z.enum(['ACTIVE', 'BLOCKED', 'DISABLED', 'VISIBLE', 'HIDDEN', 'REMOVED']).optional(),
      reviewerId: objectId.optional(),
      decision: text(2000).optional(),
      decidedAt: date.optional(),
      evidenceMessageIds: z.array(objectId).max(20),
    })
    .refine(value => Boolean(value.requestKey) === Boolean(value.requestFingerprint))
    .refine(value => !value.resultingTargetState || value.status === 'RESOLVED')
    .refine(value =>
      ['RESOLVED', 'DISMISSED'].includes(value.status)
        ? !!value.reviewerId && !!value.decision && !!value.decidedAt
        : !value.decision && !value.decidedAt,
    ),
  {
    reporterId: idField('accounts'),
    targetType: enumField(reportTargets),
    targetId: { type: Schema.Types.ObjectId, required: true },
    reason: stringField(2000),
    status: enumField(reportStatuses, 'OPEN'),
    requestKey: String,
    requestFingerprint: String,
    resultingTargetState: String,
    reviewerId: optionalId('accounts'),
    decision: { type: String, maxlength: 2000 },
    decidedAt: Date,
    evidenceMessageIds: {
      type: [Schema.Types.ObjectId],
      ref: 'messages',
      required: true,
      default: [],
    },
  },
  [
    [{ status: 1, createdAt: -1, _id: -1 }],
    [{ createdAt: -1, _id: -1 }],
    [
      { reporterId: 1, requestKey: 1 },
      { unique: true, name: 'report_request_unique', partialFilterExpression: { requestKey: { $type: 'string' } } },
    ],
    [{ targetType: 1, targetId: 1 }],
    [{ reporterId: 1, createdAt: -1, _id: -1 }],
  ],
);
