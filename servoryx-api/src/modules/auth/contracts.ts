import { z } from 'zod';
import {
  assetIdentifier,
  roles,
  type MediaRef,
} from '../../shared/persistence/values';

export const audience = z.enum(['CUSTOMER', 'COMPANY']);
export type Audience = z.infer<typeof audience>;
export const name = z.string().trim().min(2).max(120);
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
export const password = z.string().min(12).max(128);
const device = { audience, installationId: z.uuid() };
export const registerInput = z.strictObject({
  ...device,
  installationId: device.installationId.optional(),
  name,
  email,
  password,
  role: z.enum(['CUSTOMER', 'OWNER']),
});
export const loginInput = z.strictObject({
  ...device,
  installationId: device.installationId.optional(),
  email,
  password: z.string().min(1).max(128),
});
export const refreshInput = z.strictObject({
  ...device,
  refreshToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export const profileInput = z.strictObject({ name });
export const accountPhotoInput = z.strictObject({ assetId: assetIdentifier });
export const changePasswordInput = z
  .strictObject({
    currentPassword: loginInput.shape.password,
    newPassword: password,
  })
  .refine(input => input.currentPassword !== input.newPassword, {
    path: ['newPassword'],
  });
export type AccountDto = {
  id: string;
  name: string;
  email: string;
  role: (typeof roles)[number];
  createdAt: string;
  photo?: MediaRef;
};
export function roleAudience(role: AccountDto['role']): Audience {
  return role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY';
}
