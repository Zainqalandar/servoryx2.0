import { z } from 'zod';
import { recordId } from '../../shared/contracts';
import { email, name, password } from '../auth/contracts';
import { grantValue } from '../../shared/persistence/values';

export const invitationParams = z.strictObject({ invitationId: recordId });
export const memberParams = z.strictObject({ membershipId: recordId });
export const grantParams = memberParams.extend({ grantId: recordId });
export const issueInput = z.strictObject({
  email,
  expiresInHours: z.number().int().min(1).max(168).default(48),
  grants: z
    .array(grantValue)
    .min(1)
    .max(100)
    .refine(
      values =>
        new Set(values.map(item => item.scope + ':' + item.targetId)).size ===
        values.length,
      'A target may be granted once.',
    ),
});
export const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const enrollInput = z.strictObject({ token, email, name, password });
export const acceptInput = z.strictObject({ token });
