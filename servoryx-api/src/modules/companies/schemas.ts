import { Schema } from 'mongoose';
import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import {
  objectId,
  hash,
  text,
  integer,
  publicImage,
  restrictedMedia,
  businessTypes,
  date,
  idField,
  optionalId,
  stringField,
  enumField,
  boolField,
  countField,
  mediaSchema,
} from '../../shared/persistence/values';

const profileSnapshot = z.strictObject({
  name: text(160),
  description: text(4000),
  contactEmail: z.email().max(254),
  contactPhone: text(40),
  address: text(500),
  employeeCount: integer(),
});
const snapshotSchema = new Schema(
  {
    name: stringField(160),
    description: stringField(4000),
    contactEmail: stringField(254),
    contactPhone: stringField(40),
    address: stringField(500),
    employeeCount: countField,
  },
  { _id: false, strict: 'throw', versionKey: false },
);

export const company = defineRecord(
  z.strictObject({
    ownerId: objectId,
    ...profileSnapshot.shape,
    logo: publicImage.optional(),
    cover: publicImage.optional(),
    verificationStatus: z.enum([
      'DRAFT',
      'PENDING_REVIEW',
      'VERIFIED',
      'CORRECTION_REQUIRED',
      'REJECTED',
    ]),
    active: z.boolean(),
  }),
  {
    ownerId: idField('accounts'),
    name: stringField(160),
    description: stringField(4000),
    contactEmail: stringField(254),
    contactPhone: stringField(40),
    address: stringField(500),
    employeeCount: countField,
    logo: mediaSchema,
    cover: mediaSchema,
    verificationStatus: enumField(
      [
        'DRAFT',
        'PENDING_REVIEW',
        'VERIFIED',
        'CORRECTION_REQUIRED',
        'REJECTED',
      ],
      'DRAFT',
    ),
    active: boolField,
  },
  [
    [{ ownerId: 1 }, { unique: true, name: 'company_owner_unique' }],
    [{ verificationStatus: 1, active: 1 }],
  ],
);
export const verification = defineRecord(
  z
    .strictObject({
      companyId: objectId,
      submittedBy: objectId,
      documents: z
        .array(restrictedMedia)
        .min(1)
        .max(10)
        .refine(
          documents =>
            new Set(documents.map(document => document.assetId)).size ===
            documents.length,
        ),
      profileSnapshot: profileSnapshot.optional(),
      revision: integer(1).optional(),
      previousSubmissionId: objectId.optional(),
      requestKey: z.uuid().optional(),
      requestFingerprint: hash.optional(),
      status: z.enum([
        'PENDING_REVIEW',
        'APPROVED',
        'CORRECTION_REQUIRED',
        'REJECTED',
      ]),
      submittedAt: date,
      reviewedBy: objectId.optional(),
      reviewedAt: date.optional(),
      decisionNote: text(2000).optional(),
    })
    .refine(value =>
      value.status === 'PENDING_REVIEW'
        ? !value.reviewedBy && !value.reviewedAt && !value.decisionNote
        : !!value.reviewedBy &&
          !!value.reviewedAt &&
          !!value.decisionNote &&
          value.reviewedAt >= value.submittedAt,
    )
    .refine(value =>
      value.revision === undefined
        ? !value.profileSnapshot &&
          !value.previousSubmissionId &&
          !value.requestKey &&
          !value.requestFingerprint
        : !!value.profileSnapshot &&
          !!value.requestKey &&
          !!value.requestFingerprint &&
          (value.revision === 1
            ? !value.previousSubmissionId
            : !!value.previousSubmissionId),
    ),
  {
    companyId: idField('companies'),
    submittedBy: idField('accounts'),
    documents: { type: [mediaSchema], required: true, default: undefined },
    profileSnapshot: snapshotSchema,
    revision: Number,
    previousSubmissionId: optionalId('verificationSubmissions'),
    requestKey: String,
    requestFingerprint: String,
    status: enumField(
      ['PENDING_REVIEW', 'APPROVED', 'CORRECTION_REQUIRED', 'REJECTED'],
      'PENDING_REVIEW',
    ),
    submittedAt: { type: Date, required: true, default: Date.now },
    reviewedBy: optionalId('accounts'),
    reviewedAt: Date,
    decisionNote: { type: String, maxlength: 2000 },
  },
  [
    [{ companyId: 1, createdAt: -1, _id: -1 }],
    [{ status: 1, createdAt: -1, _id: -1 }],
    [
      { companyId: 1, revision: -1 },
      {
        unique: true,
        name: 'company_verification_revision',
        partialFilterExpression: { revision: { $exists: true } },
      },
    ],
    [
      { companyId: 1, requestKey: 1 },
      {
        unique: true,
        name: 'company_verification_request',
        partialFilterExpression: { requestKey: { $type: 'string' } },
      },
    ],
    [
      { companyId: 1 },
      {
        unique: true,
        name: 'one_pending_verification',
        partialFilterExpression: { status: 'PENDING_REVIEW' },
      },
    ],
  ],
);
export const business = defineRecord(
  z.strictObject({
    companyId: objectId,
    type: z.enum(businessTypes),
    name: text(160),
    description: text(4000),
    active: z.boolean(),
    catalogueRevision: z.number().int().nonnegative().optional(),
  }),
  {
    companyId: idField('companies'),
    type: enumField(businessTypes),
    name: stringField(160),
    description: stringField(4000),
    active: boolField,
    catalogueRevision: Number,
  },
  [
    [{ companyId: 1, createdAt: -1, _id: -1 }],
    [
      { companyId: 1, type: 1 },
      { unique: true, name: 'company_business_type_unique' },
    ],
  ],
);
