import { managerToken } from '../../config/audienceLinks';
import { publicConfig } from '../../config/publicConfig';
import { z } from 'zod';
import { authorized } from '../../services/session';
import { send } from '../../services/http';
import {
  businessType,
  offering,
  pageSchema,
  recordId,
} from '../owner/contracts';

export const actionLabel = {
  BRANCH_READ: 'Read branch details',
  BRANCH_UPDATE: 'Edit branch details',
  BRANCH_SERVICE_MANAGE: 'Manage branch availability and pricing',
  CATALOGUE_MANAGE: 'Manage the shared catalogue',
  PRODUCT_MANAGE: 'Manage products',
  POST_MANAGE: 'Manage portfolio posts',
  INQUIRY_READ: 'Read inquiries',
  INQUIRY_REPLY: 'Reply to inquiries',
  REVIEW_READ: 'Read reviews',
  ANALYTICS_READ: 'Read analytics at this scope',
} as const;
export type Action = keyof typeof actionLabel;
const action = z.enum(Object.keys(actionLabel) as [Action, ...Action[]]);
const utc = z.iso.datetime({ precision: 3 });
const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const targetFields = {
  scope: z.enum(['BUSINESS', 'BRANCH']),
  targetId: recordId,
  actions: z.array(action).min(1).max(10),
};
const grantInput = z.object(targetFields);
const grant = grantInput.extend({ id: recordId, active: z.boolean() });
const scopedGrant = grant.extend({
  businessId: recordId.nullable(),
  businessType: businessType.nullable(),
  businessName: z.string().nullable(),
  targetName: z.string().nullable(),
  targetAvailable: z.boolean(),
});
const membership = z.object({
  id: recordId,
  companyId: recordId,
  accountId: recordId,
  status: z.enum(['ACTIVE', 'REVOKED']),
  createdAt: utc,
});
const ownedMembership = membership.extend({
  name: z.string().nullable(),
  email: z.email().nullable(),
});
const myMembership = membership.extend({
  companyName: z.string(),
  status: z.literal('ACTIVE'),
});
const invitation = z.object({
  id: recordId,
  invitedEmail: z.email(),
  status: z.enum(['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED']),
  expiresAt: utc,
  createdAt: utc,
  grants: z.array(grantInput).max(100),
});
const issued = z
  .object({ invitation, inviteToken: tokenSchema, invitationLink: z.string() })
  .refine(
    result => parseInviteLink(result.invitationLink) === result.inviteToken,
  );
const acceptance = z.object({ membership, grants: z.array(grant).max(100) });
const option = z.object({
  serviceId: recordId,
  serviceName: z.string(),
  active: z.boolean(),
  basePrice: offering.shape.basePrice,
  offering: offering.nullable(),
});
export type GrantInput = z.infer<typeof grantInput>;
export type ScopedGrant = z.infer<typeof scopedGrant>;
export type OwnedMembership = z.infer<typeof ownedMembership>;
export type ManagerMembership = z.infer<typeof myMembership>;
export type Invitation = z.infer<typeof invitation>;
export type IssuedInvitation = z.infer<typeof issued>;
export type ServiceOption = z.infer<typeof option>;

const invites = '/owner/invitations';
const ownerMembers = '/owner/memberships';
const managerMembers = '/manager/memberships';
const memberPath = (root: string, id: string) =>
  root + '/' + recordId.parse(id);
const optionsPath = (businessId: string, branchId: string) =>
  '/manager/businesses/' +
  recordId.parse(businessId) +
  '/branches/' +
  recordId.parse(branchId) +
  '/service-options';

export function parseInviteLink(url: string | null | undefined) {
  return managerToken(url, publicConfig.linkOrigin);
}

function list<T>(
  schema: z.ZodType<T>,
  url: string,
  cursor: string | null,
  signal: AbortSignal,
) {
  return authorized(pageSchema(schema), {
    url,
    signal,
    params: cursor ? { cursor } : undefined,
  });
}

export const accessApi = {
  invitations: (cursor: string | null, signal: AbortSignal) =>
    list(invitation, invites, cursor, signal),
  issue: async (
    input: { email: string; expiresInHours: number; grants: GrantInput[] },
    signal: AbortSignal,
  ) => {
    const { invitation: record, invitationLink } = await authorized(issued, {
      url: invites,
      method: 'POST',
      data: input,
      signal,
    });
    return { invitation: record, invitationLink };
  },
  revokeInvitation: (id: string) =>
    authorized(z.undefined(), {
      url: invites + '/' + recordId.parse(id),
      method: 'DELETE',
    }),
  enroll: (
    input: { email: string; name: string; password: string; token: string },
    signal: AbortSignal,
  ) =>
    send(acceptance, {
      url: '/invitations/enroll',
      method: 'POST',
      data: input,
      signal,
    }),
  accept: (token: string, signal: AbortSignal) =>
    authorized(acceptance, {
      url: '/invitations/accept',
      method: 'POST',
      data: { token },
      signal,
    }),
  members: (cursor: string | null, signal: AbortSignal) =>
    list(ownedMembership, ownerMembers, cursor, signal),
  grants: (id: string, cursor: string | null, signal: AbortSignal) =>
    list(scopedGrant, memberPath(ownerMembers, id) + '/grants', cursor, signal),
  setGrant: (id: string, input: GrantInput) =>
    authorized(grant, {
      url: memberPath(ownerMembers, id) + '/grants',
      method: 'PUT',
      data: input,
    }),
  revokeGrant: (id: string, grantId: string) =>
    authorized(z.undefined(), {
      url: memberPath(ownerMembers, id) + '/grants/' + recordId.parse(grantId),
      method: 'DELETE',
    }),
  revokeMember: (id: string) =>
    authorized(z.undefined(), {
      url: memberPath(ownerMembers, id),
      method: 'DELETE',
    }),
  mine: (cursor: string | null, signal: AbortSignal) =>
    list(myMembership, managerMembers, cursor, signal),
  myGrants: (id: string, cursor: string | null, signal: AbortSignal) =>
    list(
      scopedGrant,
      memberPath(managerMembers, id) + '/grants',
      cursor,
      signal,
    ),
  serviceOptions: (
    businessId: string,
    branchId: string,
    cursor: string | null,
    signal: AbortSignal,
  ) => list(option, optionsPath(businessId, branchId), cursor, signal),
  serviceOption: (
    businessId: string,
    branchId: string,
    serviceId: string,
    signal: AbortSignal,
  ) =>
    authorized(option, {
      url: optionsPath(businessId, branchId) + '/' + recordId.parse(serviceId),
      signal,
    }),
};
