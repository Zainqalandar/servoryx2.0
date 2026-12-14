import { actions, businessTypes } from '../../shared/persistence/values';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const email = { type: 'string', maxLength: 254, format: 'email' };
const token = { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' };
const grant = {
  scope: { type: 'string', enum: ['BUSINESS', 'BRANCH'] },
  targetId: id,
  actions: {
    type: 'array',
    minItems: 1,
    maxItems: actions.length,
    uniqueItems: true,
    items: { type: 'string', enum: actions },
  },
};
const member = {
  id,
  companyId: id,
  accountId: id,
  status: { type: 'string', enum: ['ACTIVE', 'REVOKED'] },
  createdAt: ref('UtcDate'),
};
const grantFields = { id, ...grant, active: { type: 'boolean' } };
function envelope(schema: string) {
  return object({
    success: { type: 'boolean', enum: [true] },
    data: ref(schema),
    meta: ref('ResponseMeta'),
  });
}
function page(schema: string) {
  return object({
    items: { type: 'array', maxItems: 100, items: ref(schema) },
    page: ref('Page'),
  });
}
export const accessSchemas = {
  AccessGrantInput: object(grant),
  AccessGrant: object(grantFields),
  ScopedAccessGrant: object({
    ...grantFields,
    businessId: { ...id, nullable: true },
    businessName: { type: 'string', nullable: true },
    businessType: {
      type: 'string',
      nullable: true,
      enum: [...businessTypes, null],
    },
    targetName: { type: 'string', nullable: true },
    targetAvailable: {
      type: 'boolean',
      description: 'The target and its parent business are active.',
    },
  }),
  ManagerInvitationInput: object(
    {
      email,
      expiresInHours: {
        type: 'integer',
        minimum: 1,
        maximum: 168,
        default: 48,
      },
      grants: {
        type: 'array',
        minItems: 1,
        maxItems: 100,
        items: ref('AccessGrantInput'),
      },
    },
    ['email', 'grants'],
  ),
  ManagerInvitation: object({
    id,
    invitedEmail: email,
    status: {
      type: 'string',
      enum: ['PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED'],
    },
    expiresAt: ref('UtcDate'),
    createdAt: ref('UtcDate'),
    grants: {
      type: 'array',
      minItems: 1,
      maxItems: 100,
      items: ref('AccessGrantInput'),
    },
  }),
  IssuedManagerInvitation: object({
    invitation: ref('ManagerInvitation'),
    inviteToken: token,
    invitationLink: {
      type: 'string',
      format: 'uri',
      description:
        'Uses the configured HTTPS Company app link when available. The one-time credential remains in the URI fragment. Do not log or persist.',
    },
  }),
  ManagerEnrollmentInput: object({
    token: { ...token, writeOnly: true },
    email,
    name: { type: 'string', minLength: 2, maxLength: 120 },
    password: {
      type: 'string',
      format: 'password',
      minLength: 12,
      maxLength: 128,
      writeOnly: true,
    },
  }),
  ManagerAcceptInput: object({ token: { ...token, writeOnly: true } }),
  CompanyMembership: object(member),
  OwnerMembership: object({
    ...member,
    name: { type: 'string', nullable: true },
    email: { ...email, nullable: true },
  }),
  ManagerMembership: object({ ...member, companyName: { type: 'string' } }),
  ManagerAcceptance: object({
    membership: ref('CompanyMembership'),
    grants: { type: 'array', maxItems: 100, items: ref('AccessGrant') },
  }),
  AccessGrantPage: page('ScopedAccessGrant'),
  OwnerMembershipPage: page('OwnerMembership'),
  ManagerMembershipPage: page('ManagerMembership'),
  ManagerInvitationPage: page('ManagerInvitation'),
  AccessGrantResponse: envelope('AccessGrant'),
  AccessGrantPageResponse: envelope('AccessGrantPage'),
  OwnerMembershipPageResponse: envelope('OwnerMembershipPage'),
  ManagerMembershipPageResponse: envelope('ManagerMembershipPage'),
  ManagerAcceptanceResponse: envelope('ManagerAcceptance'),
  IssuedManagerInvitationResponse: envelope('IssuedManagerInvitation'),
  ManagerInvitationPageResponse: envelope('ManagerInvitationPage'),
};
const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
function operation(
  operationId: string,
  summary: string,
  result: string | null,
  options: {
    description: string;
    ids?: string[];
    page?: boolean;
    status?: number;
    input?: string;
    public?: boolean;
  },
) {
  return {
    tags: ['Manager access'],
    operationId,
    summary,
    description: options.description,
    security: options.public ? [] : [{ bearerAuth: [] }],
    parameters: [
      { $ref: '#/components/parameters/RequestId' },
      ...(options.ids ?? []).map(name => ({
        name,
        in: 'path',
        required: true,
        schema: id,
      })),
      ...(options.page
        ? ['Limit', 'Cursor'].map(name => ({
            $ref: `#/components/parameters/${name}`,
          }))
        : []),
    ],
    ...(options.input
      ? {
          requestBody: {
            required: true,
            content: { 'application/json': { schema: ref(options.input) } },
          },
        }
      : {}),
    responses: {
      ...errors,
      [options.status ?? 200]: {
        description: result ? 'Success.' : 'Revoked.',
        ...(result
          ? {
              content: {
                'application/json': { schema: ref(result + 'Response') },
              },
            }
          : {}),
      },
    },
  };
}

const invites = '/api/v1/owner/invitations';
const memberships = '/api/v1/owner/memberships';
const grants = memberships + '/{membershipId}/grants';
const mine = '/api/v1/manager/memberships';

export const managerAccessPaths = {
  [invites]: {
    get: operation(
      'listManagerInvitations',
      'List company invitations',
      'ManagerInvitationPage',
      {
        description:
          'Verified Owner only. Elapsed pending invitations are shown as expired. Credentials are omitted.',
        page: true,
      },
    ),
    post: operation(
      'issueManagerInvitation',
      'Issue a one-time Manager invitation',
      'IssuedManagerInvitation',
      {
        description:
          'Verified Owner only. Existing active memberships and incompatible account roles conflict. Returns the invite token and link only once.',
        input: 'ManagerInvitationInput',
        status: 201,
      },
    ),
  },
  [invites + '/{invitationId}']: {
    delete: operation(
      'revokeManagerInvitation',
      'Revoke an unused invitation',
      null,
      {
        description:
          'Verified Owner only. A consumed invitation cannot be revoked. Revoke the membership to remove acceptance privileges.',
        ids: ['invitationId'],
        status: 204,
      },
    ),
  },
  '/api/v1/invitations/enroll': {
    post: operation(
      'enrollInvitedManager',
      'Enroll a new Manager with an invitation',
      'ManagerAcceptance',
      {
        description:
          'Match the invited email and create a Manager account, membership and grants atomically. Sign in through the Company audience after enrollment.',
        input: 'ManagerEnrollmentInput',
        status: 201,
        public: true,
      },
    ),
  },
  '/api/v1/invitations/accept': {
    post: operation(
      'acceptManagerInvitation',
      'Accept an invitation as an existing Manager',
      'ManagerAcceptance',
      {
        description:
          'Manager session required. Uses the account email and returns 404 for invalid, expired, revoked, consumed or wrong-email tokens.',
        input: 'ManagerAcceptInput',
      },
    ),
  },
  [memberships]: {
    get: operation(
      'listCompanyMemberships',
      'List company Manager memberships',
      'OwnerMembershipPage',
      {
        description:
          'Verified Owner only. Includes current and revoked company memberships.',
        page: true,
      },
    ),
  },
  [memberships + '/{membershipId}']: {
    delete: operation(
      'revokeCompanyMembership',
      'Revoke a Manager membership and its grants',
      null,
      {
        description:
          'Verified Owner only. Other company memberships remain independent.',
        ids: ['membershipId'],
        status: 204,
      },
    ),
  },
  [grants]: {
    get: operation(
      'listMembershipGrants',
      'List grants for a company membership',
      'AccessGrantPage',
      {
        description: 'Verified Owner only. Includes revoked grants.',
        ids: ['membershipId'],
        page: true,
      },
    ),
    put: operation(
      'setMembershipGrant',
      'Create or replace actions at a grant target',
      'AccessGrant',
      {
        description:
          'Verified Owner only. Scope and target form the grant identity. Catalogue and product writes require business scope.',
        ids: ['membershipId'],
        input: 'AccessGrantInput',
      },
    ),
  },
  [grants + '/{grantId}']: {
    delete: operation(
      'revokeMembershipGrant',
      'Revoke a single scoped grant',
      null,
      {
        description:
          'Verified Owner only. A separate applicable grant can still authorize an operation.',
        ids: ['membershipId', 'grantId'],
        status: 204,
      },
    ),
  },
  [mine]: {
    get: operation(
      'listMyManagerMemberships',
      'List my active memberships',
      'ManagerMembershipPage',
      {
        description:
          'Manager only. Includes the company name for each active membership at an active company.',
        page: true,
      },
    ),
  },
  [mine + '/{membershipId}/grants']: {
    get: operation(
      'listMyManagerGrants',
      'List my active grant records',
      'AccessGrantPage',
      {
        description:
          'Manager only. The server rechecks target and grant state when an action is attempted.',
        ids: ['membershipId'],
        page: true,
      },
    ),
  },
};
