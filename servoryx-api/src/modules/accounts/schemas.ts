import { z } from 'zod';
import { defineRecord } from '../../shared/persistence/definition';
import {
  text,
  email,
  roles,
  stringField,
  enumField,
} from '../../shared/persistence/values';

export const account = defineRecord(
  z.strictObject({
    name: text(120),
    normalizedEmail: email,
    role: z.enum(roles),
    status: z.enum(['ACTIVE', 'BLOCKED']),
    credentialHash: text(255),
    authVersion: z.number().int().nonnegative(),
  }),
  {
    name: stringField(120),
    normalizedEmail: { ...stringField(254), lowercase: true },
    role: enumField(roles),
    status: enumField(['ACTIVE', 'BLOCKED'], 'ACTIVE'),
    authVersion: { type: Number, default: 0, required: true },
    credentialHash: { ...stringField(255), select: false },
  },
  [[{ normalizedEmail: 1 }, { unique: true, name: 'account_email_unique' }]],
);
