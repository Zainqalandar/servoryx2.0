const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  ...(required.length ? { required } : {}),
});
const nullable = (schema: object) => ({
  oneOf: [schema, { type: 'object', nullable: true, enum: [null] }],
});
const string = (maxLength: number) => ({
  type: 'string',
  minLength: 1,
  maxLength,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const assetId = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' };
const profile = {
  name: string(160),
  description: string(4000),
  contactEmail: { ...string(254), format: 'email' },
  contactPhone: { type: 'string', pattern: '^\\+?[0-9]{7,15}$' },
  address: string(500),
  employeeCount: { type: 'integer', minimum: 0, maximum: 1000000 },
};
const profileInput = {
  ...profile,
  contactPhone: {
    ...string(40),
    description:
      '7–15 digits after removing spaces, parentheses, dots and hyphens. Leading + is accepted.',
  },
  logoAssetId: { ...assetId, nullable: true },
  coverAssetId: { ...assetId, nullable: true },
};
const companyStates = [
  'DRAFT',
  'PENDING_REVIEW',
  'VERIFIED',
  'CORRECTION_REQUIRED',
  'REJECTED',
];
const submissionStates = [
  'PENDING_REVIEW',
  'APPROVED',
  'CORRECTION_REQUIRED',
  'REJECTED',
];
const summary = {
  id,
  companyId: id,
  companyName: { ...string(160), nullable: true },
  revision: { type: 'integer', minimum: 1, nullable: true },
  status: { type: 'string', enum: submissionStates },
  submittedAt: ref('UtcDate'),
  documentCount: { type: 'integer', minimum: 1, maximum: 10 },
};
const envelope = (schema: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: ref(schema),
    meta: ref('ResponseMeta'),
  });
export const companySchemas = {
  CompanyDraftInput: object(profileInput, Object.keys(profile)),
  CompanyProfileInput: { ...object(profileInput, []), minProperties: 1 },
  OwnerCompany: object({
    id,
    ...profile,
    logo: nullable(ref('MediaRef')),
    cover: nullable(ref('MediaRef')),
    active: { type: 'boolean' },
    discoverable: { type: 'boolean' },
    verificationStatus: { type: 'string', enum: companyStates },
    updatedAt: ref('UtcDate'),
  }),
  VerificationSubmitInput: object(
    {
      requestKey: { type: 'string', format: 'uuid' },
      previousSubmissionId: {
        ...id,
        description:
          'Required on a correction resubmission. Use the latest correction request ID.',
      },
      documentAssetIds: {
        type: 'array',
        minItems: 1,
        maxItems: 10,
        uniqueItems: true,
        items: assetId,
      },
    },
    ['requestKey', 'documentAssetIds'],
  ),
  VerificationDecisionInput: object({
    expectedStatus: { type: 'string', enum: ['PENDING_REVIEW'] },
    action: {
      type: 'string',
      enum: ['APPROVE', 'REJECT', 'REQUEST_CORRECTION'],
    },
    note: string(2000),
  }),
  VerificationSubmissionSummary: object(summary),
  VerificationSubmission: object({
    ...summary,
    previousSubmissionId: { ...id, nullable: true },
    profile: nullable(object(profile)),
    documents: {
      type: 'array',
      minItems: 1,
      maxItems: 10,
      items: ref('MediaRef'),
    },
    reviewedAt: nullable(ref('UtcDate')),
    decisionNote: { ...string(2000), nullable: true },
  }),
  VerificationPage: object({
    items: {
      type: 'array',
      maxItems: 100,
      items: ref('VerificationSubmissionSummary'),
    },
    page: ref('Page'),
  }),
  VerificationDecision: object({
    company: ref('OwnerCompany'),
    submission: ref('VerificationSubmission'),
  }),
  OwnerCompanyResponse: envelope('OwnerCompany'),
  VerificationSubmissionResponse: envelope('VerificationSubmission'),
  VerificationPageResponse: envelope('VerificationPage'),
  VerificationDecisionResponse: envelope('VerificationDecision'),
};

const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
const parameter = {
  name: 'submissionId',
  in: 'path',
  required: true,
  schema: id,
};
const pagination = ['Limit', 'Cursor'].map(name => ({
  $ref: `#/components/parameters/${name}`,
}));
function operation(
  role: 'Owner' | 'Admin',
  operationId: string,
  summaryText: string,
  description: string,
  output: string,
  options: {
    input?: string;
    status?: number;
    replay?: boolean;
    parameters?: object[];
  } = {},
) {
  const response = (message: string) => ({
    description: message,
    headers: { 'X-Request-ID': { schema: { type: 'string', format: 'uuid' } } },
    content: { 'application/json': { schema: ref(output) } },
  });
  return {
    tags: ['Company verification'],
    operationId,
    summary: summaryText,
    description: `${role} session required. ${description}`,
    security: [{ bearerAuth: [] }],
    parameters: [
      { $ref: '#/components/parameters/RequestId' },
      ...(options.parameters ?? []),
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
      [options.status ?? 200]: response('Success'),
      ...(options.replay
        ? {
            200: response(
              'Matching request key replay. Returns the existing revision with its current review status.',
            ),
          }
        : {}),
    },
  };
}

const owner = '/api/v1/owner/company';
const history = owner + '/verification-submissions';
const admin = '/api/v1/admin/verification-submissions';
export const companyPaths = {
  [owner]: {
    post: operation(
      'Owner',
      'createCompanyDraft',
      'Create your company draft',
      'One company per Owner. Optional staged company logo and cover are attached in the creation transaction.',
      'OwnerCompanyResponse',
      { input: 'CompanyDraftInput', status: 201 },
    ),
    get: operation(
      'Owner',
      'getOwnCompany',
      'Read your company profile and verification state',
      'Only the authenticated Owner’s company is returned.',
      'OwnerCompanyResponse',
    ),
    patch: operation(
      'Owner',
      'updateOwnCompany',
      'Edit your company profile',
      'An active draft, correction-required or verified company can be edited. A pending profile is frozen during review. Use null to clear a logo or cover.',
      'OwnerCompanyResponse',
      { input: 'CompanyProfileInput' },
    ),
  },
  [history]: {
    post: operation(
      'Owner',
      'submitCompanyVerification',
      'Submit verification evidence or a corrected revision',
      'Send 1–10 owned staged verification assets. A correction can retain valid evidence from the immediately preceding correction. Reuse the same UUID and payload on retries.',
      'VerificationSubmissionResponse',
      { input: 'VerificationSubmitInput', status: 201, replay: true },
    ),
    get: operation(
      'Owner',
      'listOwnVerificationHistory',
      'List your company’s verification history',
      'Newest first. Document references and decision notes are returned by the detail route.',
      'VerificationPageResponse',
      { parameters: pagination },
    ),
  },
  [history + '/{submissionId}']: {
    get: operation(
      'Owner',
      'getOwnVerificationSubmission',
      'Read your verification revision',
      'Use the media access endpoint for each restricted document. Another company’s submission returns 404.',
      'VerificationSubmissionResponse',
      { parameters: [parameter] },
    ),
  },
  [admin]: {
    get: operation(
      'Admin',
      'listPendingCompanyVerifications',
      'List pending verification submissions',
      'Newest first. The queue includes submitted revisions that use the verification workflow.',
      'VerificationPageResponse',
      { parameters: pagination },
    ),
  },
  [admin + '/{submissionId}']: {
    get: operation(
      'Admin',
      'getVerificationSubmission',
      'Read submitted profile and evidence',
      'Current and historical revisions are available to active Admins. Use the media access endpoint to view a document.',
      'VerificationSubmissionResponse',
      { parameters: [parameter] },
    ),
  },
  [admin + '/{submissionId}/decision']: {
    post: operation(
      'Admin',
      'decideCompanyVerification',
      'Approve, reject, or request correction',
      'Requires expectedStatus PENDING_REVIEW and a note. A competing decision or a mismatched current state returns 409. The company and submission change atomically with the audit record.',
      'VerificationDecisionResponse',
      { input: 'VerificationDecisionInput', parameters: [parameter] },
    ),
  },
};
