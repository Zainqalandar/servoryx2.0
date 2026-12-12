import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import {
  objectId,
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

export const company = defineRecord(
  z.strictObject({
    ownerId: objectId,
    name: text(160),
    description: text(4000),
    contactEmail: z.email().max(254),
    contactPhone: text(40),
    address: text(500),
    employeeCount: integer(),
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
      documents: z.array(restrictedMedia).min(1).max(10),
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
    ),
  {
    companyId: idField('companies'),
    submittedBy: idField('accounts'),
    documents: { type: [mediaSchema], required: true, default: undefined },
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
    [{ companyId: 1, submittedAt: -1 }],
    [{ status: 1, submittedAt: 1 }],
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
  }),
  {
    companyId: idField('companies'),
    type: enumField(businessTypes),
    name: stringField(160),
    description: stringField(4000),
    active: boolField,
  },
  [
    [
      { companyId: 1, type: 1 },
      { unique: true, name: 'company_business_type_unique' },
    ],
  ],
);
