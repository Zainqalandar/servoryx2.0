import { z } from 'zod';
import {
  assetIdentifier,
  integer,
  text,
} from '../../shared/persistence/values';

import { phoneNumber, recordId } from '../../shared/contracts';

export const submissionParams = z.strictObject({ submissionId: recordId });

const profileFields = {
  name: text(160),
  description: text(4000),
  contactEmail: z.string().trim().toLowerCase().pipe(z.email().max(254)),
  contactPhone: phoneNumber,
  address: text(500),
  employeeCount: integer(),
  logoAssetId: assetIdentifier.nullable().optional(),
  coverAssetId: assetIdentifier.nullable().optional(),
};
export const draftInput = z.strictObject(profileFields);
export const profileInput = draftInput
  .partial()
  .refine(
    value => Object.keys(value).length > 0,
    'Provide at least one profile field.',
  );
export const submitInput = z.strictObject({
  requestKey: z.uuid().transform(value => value.toLowerCase()),
  previousSubmissionId: recordId.optional(),
  documentAssetIds: z
    .array(assetIdentifier)
    .min(1)
    .max(10)
    .refine(
      values => new Set(values).size === values.length,
      'Each document can be listed once.',
    ),
});
export const decisionInput = z.strictObject({
  expectedStatus: z.literal('PENDING_REVIEW'),
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_CORRECTION']),
  note: text(2000),
});
