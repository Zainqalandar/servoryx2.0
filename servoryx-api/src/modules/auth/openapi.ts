const schema = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (value: object) => ({ 'application/json': { schema: value } });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const string = (minLength: number, maxLength: number) => ({
  type: 'string',
  minLength,
  maxLength,
});
const installationId = { type: 'string', format: 'uuid' };
const audience = { type: 'string', enum: ['CUSTOMER', 'COMPANY'] };
const email = {
  ...string(3, 254),
  format: 'email',
  description: 'Trimmed and lowercased on the server.',
};
const name = string(2, 120);
const password = { ...string(12, 128), format: 'password', writeOnly: true };
const photoAssetId = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' };
const refreshToken = { type: 'string', pattern: '^[A-Za-z0-9_-]{43}$' };
const responseEnvelope = (data: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: schema(data),
    meta: schema('ResponseMeta'),
  });
export const authSchemas = {
  RegisterInput: object(
    {
      name,
      email,
      password,
      audience,
      installationId,
      role: { type: 'string', enum: ['CUSTOMER', 'OWNER'] },
    },
    ['name', 'email', 'password', 'audience', 'role'],
  ),
  LoginInput: object(
    {
      email,
      password: { ...password, minLength: 1 },
      audience,
      installationId,
    },
    ['email', 'password', 'audience'],
  ),
  RefreshInput: object({
    refreshToken: { ...refreshToken, writeOnly: true },
    installationId,
    audience,
  }),
  ProfileInput: object({ name }),
  AccountPhotoInput: object({ assetId: photoAssetId }),
  AccountPhotoRef: object({
    assetId: photoAssetId,
    resourceType: { type: 'string', enum: ['image'] },
    visibility: { type: 'string', enum: ['RESTRICTED'] },
  }),
  ChangePasswordInput: object({
    currentPassword: { ...password, minLength: 1 },
    newPassword: password,
  }),
  Account: object({
    id: { type: 'string', pattern: '^[a-f0-9]{24}$' },
    name,
    email,
    role: { type: 'string', enum: ['CUSTOMER', 'OWNER', 'MANAGER', 'ADMIN'] },
    createdAt: schema('UtcDate'),
    photo: schema('AccountPhotoRef'),
  }, ['id', 'name', 'email', 'role', 'createdAt']),
  Session: object({
    account: schema('Account'),
    installationId,
    accessToken: string(1, 4096),
    accessExpiresAt: schema('UtcDate'),
    refreshToken,
    refreshExpiresAt: schema('UtcDate'),
  }),
  AccountResponse: responseEnvelope('Account'),
  SessionResponse: responseEnvelope('Session'),
};
const headers = {
  'X-Request-ID': { schema: { type: 'string', format: 'uuid' } },
};
const errors = Object.fromEntries(
  [400, 401, 403, 409, 413, 415, 429, 500, 503].map(code => [
    code,
    { $ref: `#/components/responses/Error${code}` },
  ]),
);
function operation(
  operationId: string,
  summary: string,
  description: string,
  input: string | null,
  output: string | null,
  status = 200,
  protectedRequest = false,
) {
  return {
    tags: ['Accounts'],
    operationId,
    summary,
    description,
    ...(protectedRequest ? { security: [{ bearerAuth: [] }] } : {}),
    ...(input
      ? { requestBody: { required: true, content: json(schema(input)) } }
      : {}),
    responses: {
      ...errors,
      [status]: {
        description: output ? 'Success' : 'Session ended. Empty response.',
        headers,
        ...(output ? { content: json(schema(output)) } : {}),
      },
    },
  };
}
export const authPaths = {
  '/api/v1/auth/register': {
    post: operation(
      'register',
      'Register a Customer or Owner',
      'CUSTOMER belongs to CUSTOMER and OWNER to COMPANY. Email is normalized and unique. Omit installationId to mint a UUID. Duplicate email returns 409 CONFLICT.',
      'RegisterInput',
      'SessionResponse',
      201,
    ),
  },
  '/api/v1/auth/login': {
    post: operation(
      'login',
      'Sign in',
      'COMPANY accepts Owner, Manager and provisioned Admin. Invalid email/password returns 401 INVALID_CREDENTIALS. Blocked accounts return 403 ACCOUNT_BLOCKED.',
      'LoginInput',
      'SessionResponse',
    ),
  },
  '/api/v1/auth/refresh': {
    post: operation(
      'refresh',
      'Rotate a refresh credential',
      'Use the latest token and same installation/audience. Each successful refresh returns a replacement token. Reuse revokes the family and returns 401 REFRESH_REPLAY. Expired or revoked sessions return 401 SESSION_INVALID.',
      'RefreshInput',
      'SessionResponse',
    ),
  },
  '/api/v1/auth/logout': {
    post: operation(
      'logout',
      'End the current session family',
      'Use the installed refresh credential. Idempotent for a previously ended or unknown session. Refresh and existing access for this family become unusable.',
      'RefreshInput',
      null,
      204,
    ),
  },
  '/api/v1/me': {
    get: operation(
      'getAccount',
      'Get the current account',
      'Requires a valid access JWT, active account and current session family. An expired access token returns 401 ACCESS_EXPIRED.',
      null,
      'AccountResponse',
      200,
      true,
    ),
    patch: operation(
      'updateProfile',
      'Update the current account name',
      'Only the authenticated account name can be changed. Role, status, email, tenant and credential fields are excluded.',
      'ProfileInput',
      'AccountResponse',
      200,
      true,
    ),
  },
  '/api/v1/me/photo': {
    put: operation(
      'setAccountPhoto',
      'Set the signed-in Customer’s profile photo',
      'Use the ID of a restricted ACCOUNT_PHOTO image staged by this account. Repeating the current asset is idempotent. Replacing it revokes access to the previous asset.',
      'AccountPhotoInput',
      'AccountResponse',
      200,
      true,
    ),
  },
  '/api/v1/me/password': {
    put: operation(
      'changeAccountPassword',
      'Change the signed-in Customer’s password',
      'An incorrect current password returns 400 CURRENT_PASSWORD_INCORRECT. The new password must be different. Success revokes all sessions and requires sign-in with the new password.',
      'ChangePasswordInput',
      null,
      204,
      true,
    ),
  },
};
