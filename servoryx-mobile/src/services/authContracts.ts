import { z } from 'zod';
import type { Audience } from '../config/publicConfig';

export const account = z.strictObject({
  id: z.string().regex(/^[a-f0-9]{24}$/),
  name: z.string(),
  email: z.email(),
  role: z.enum(['CUSTOMER', 'OWNER', 'MANAGER', 'ADMIN']),
  createdAt: z.iso.datetime({ precision: 3 }),
  photo: z
    .strictObject({
      assetId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
      resourceType: z.literal('image'),
      visibility: z.literal('RESTRICTED'),
    })
    .optional(),
});
export type Account = z.infer<typeof account>;
export const credentials = z.strictObject({
  refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  installationId: z.uuid(),
});
export type Credentials = z.infer<typeof credentials>;
export const sessionResponse = credentials.extend({
  account,
  accessToken: z.string().min(1),
  accessExpiresAt: z.iso.datetime({ precision: 3 }),
  refreshExpiresAt: z.iso.datetime({ precision: 3 }),
});
export type SessionResponse = z.infer<typeof sessionResponse>;
export function roleAudience(role: Account['role']): Audience {
  return role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY';
}
