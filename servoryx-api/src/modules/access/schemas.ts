import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import {
  objectId,
  email,
  hash,
  date,
  grantValue,
  grantMongoSchema,
  idField,
  optionalId,
  enumField,
  stringField,
  boolField,
} from '../../shared/persistence/values';
export const membership = defineRecord(
  z.strictObject({
    companyId: objectId,
    accountId: objectId,
    status: z.enum(['ACTIVE', 'REVOKED']),
    accessRevision: z.number().int().nonnegative().optional(),
  }),
  {
    companyId: idField('companies'),
    accountId: idField('accounts'),
    status: enumField(['ACTIVE', 'REVOKED'], 'ACTIVE'),
    accessRevision: Number,
  },
  [
    [
      { companyId: 1, accountId: 1 },
      { unique: true, name: 'membership_unique' },
    ],
    [{ accountId: 1, status: 1 }],
    [{ companyId: 1, createdAt: -1, _id: -1 }],
    [{ accountId: 1, status: 1, createdAt: -1, _id: -1 }],
  ],
);
export const grant = defineRecord(
  z
    .strictObject({
      membershipId: objectId,
      companyId: objectId,
      scope: grantValue.shape.scope,
      targetId: objectId,
      actions: grantValue.shape.actions,
      active: z.boolean(),
    })
    .superRefine((value, context) => {
      const result = grantValue.safeParse({
        scope: value.scope,
        targetId: value.targetId,
        actions: value.actions,
      });
      if (!result.success)
        for (const issue of result.error.issues)
          context.addIssue({
            code: 'custom',
            path: issue.path,
            message: 'Invalid grant actions.',
          });
    }),
  {
    membershipId: idField('companyMemberships'),
    companyId: idField('companies'),
    ...grantMongoSchema.obj,
    active: boolField,
  },
  [
    [
      { membershipId: 1, scope: 1, targetId: 1 },
      { unique: true, name: 'grant_target_unique' },
    ],
    [{ companyId: 1, active: 1 }],
    [{ membershipId: 1, createdAt: -1, _id: -1 }],
  ],
);
export const invitation = defineRecord(
  z
    .strictObject({
      companyId: objectId,
      invitedBy: objectId,
      invitedEmail: email,
      tokenHash: hash,
      proposedGrants: z
        .array(grantValue)
        .min(1)
        .max(100)
        .refine(
          values =>
            new Set(values.map(value => `${value.scope}:${value.targetId}`))
              .size === values.length,
        ),
      expiresAt: date,
      status: z.enum(['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED']),
      acceptedAt: date.optional(),
      acceptedBy: objectId.optional(),
    })
    .refine(value =>
      value.status === 'ACCEPTED'
        ? !!value.acceptedAt &&
          !!value.acceptedBy &&
          value.acceptedAt < value.expiresAt
        : !value.acceptedAt && !value.acceptedBy,
    ),
  {
    companyId: idField('companies'),
    invitedBy: idField('accounts'),
    invitedEmail: { ...stringField(254), lowercase: true },
    tokenHash: { ...stringField(64), select: false },
    proposedGrants: {
      type: [grantMongoSchema],
      required: true,
      default: undefined,
    },
    expiresAt: { type: Date, required: true },
    status: enumField(['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'], 'PENDING'),
    acceptedAt: Date,
    acceptedBy: optionalId('accounts'),
  },
  [
    [{ tokenHash: 1 }, { unique: true, name: 'invitation_token_unique' }],
    [
      { companyId: 1, invitedEmail: 1 },
      {
        unique: true,
        name: 'one_pending_invitation',
        partialFilterExpression: { status: 'PENDING' },
      },
    ],
    [{ status: 1, expiresAt: 1 }],
    [{ companyId: 1, createdAt: -1, _id: -1 }],
  ],
);
