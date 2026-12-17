import { mediaPurposes } from '../infrastructure/schemas';

const schema = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  required,
});
const envelope = (name: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: schema(name),
    meta: schema('ResponseMeta'),
  });
const mimeType = { type: 'string', enum: ['image/webp', 'application/pdf'] };
const targetId = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const purpose = { type: 'string', enum: mediaPurposes };
const security = [{ bearerAuth: [] }];
const headers = {
  'X-Request-ID': { schema: { type: 'string', format: 'uuid' } },
};
const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
const parameters = [
  {
    in: 'path',
    required: true,
    name: 'assetId',
    schema: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' },
  },
];
const result = (description: string, name: string) => ({
  description,
  headers,
  content: { 'application/json': { schema: schema(name) } },
});

export const mediaSchemas = {
  MediaUploadInput: object(
    {
      file: {
        type: 'string',
        format: 'binary',
        description:
          'One JPEG, PNG or WebP image up to 5 MiB, or one verification PDF up to 10 MiB.',
      },
      purpose,
      requestKey: {
        type: 'string',
        format: 'uuid',
        description: 'Use the same key and bytes when retrying this transfer.',
      },
      businessId: {
        ...targetId,
        description:
          'Required for service and product images. Legacy business-only portfolio uploads can also use this field.',
      },
      portfolioScope: {
        type: 'string',
        enum: ['COMPANY', 'BUSINESS', 'BRANCH'],
        description: 'Exact scope for PORTFOLIO_MEDIA.',
      },
      portfolioTargetId: {
        ...targetId,
        description: 'Required with portfolioScope.',
      },
      inquiryId: {
        ...targetId,
        description: 'Use for chat in an existing inquiry.',
      },
      branchServiceId: {
        ...targetId,
        description: 'Use for a Customer staging a file for a new inquiry.',
      },
    },
    ['file', 'purpose', 'requestKey'],
  ),
  MediaUpload: object({
    ref: schema('MediaRef'),
    purpose,
    mimeType,
    bytes: { type: 'integer', minimum: 1, maximum: 10485760 },
    status: { type: 'string', enum: ['UPLOADED', 'ATTACHED'] },
  }),
  MediaTicket: object({
    url: {
      type: 'string',
      description: 'Short-lived Cloudinary bearer URL, or a same-origin WebP path for public images on the configured local demo. Do not persist or log bearer URLs.',
      oneOf: [
        { type: 'string', format: 'uri', pattern: '^https://api\\.cloudinary\\.com/' },
        { type: 'string', pattern: '^/api/v1/media/demo_(meridian|marketplace)_[a-z0-9_]+/demo-image$' },
      ],
    },
    expiresAt: schema('UtcDate'),
    mimeType,
  }),
  StagedMediaResponse: {
    ...envelope('StagedMediaPage'),
  },
  StagedMediaPage: object({
    items: { type: 'array', maxItems: 100, items: schema('StagedMedia') },
    page: schema('Page'),
  }),
  StagedMedia: object({
    ref: schema('MediaRef'),
    purpose,
    mimeType,
    bytes: { type: 'integer', minimum: 1, maximum: 10485760 },
    status: { type: 'string', enum: ['UPLOADED'] },
    createdAt: schema('UtcDate'),
  }),
  MediaUploadResponse: envelope('MediaUpload'),
  MediaTicketResponse: envelope('MediaTicket'),
};

export const mediaPaths = {
  '/api/v1/media': {
    get: {
      tags: ['Media'],
      operationId: 'listStagedMedia',
      summary: 'List your staged uploads for one purpose and scope',
      description:
        'Includes provisional Owner uploads after company creation. Reuse the same purpose and scope with each page.',
      security,
      parameters: [
        { name: 'purpose', in: 'query', required: true, schema: purpose },
        ...[
          'businessId',
          'inquiryId',
          'branchServiceId',
          'portfolioTargetId',
        ].map(name => ({
          name,
          in: 'query',
          schema: targetId,
        })),
        {
          name: 'portfolioScope',
          in: 'query',
          schema: { type: 'string', enum: ['COMPANY', 'BUSINESS', 'BRANCH'] },
        },
        { $ref: '#/components/parameters/Limit' },
        { $ref: '#/components/parameters/Cursor' },
      ],
      responses: {
        ...errors,
        200: result(
          'Page of the current uploader’s staged media.',
          'StagedMediaResponse',
        ),
      },
    },
    post: {
      tags: ['Media'],
      operationId: 'uploadMedia',
      summary: 'Stage one upload',
      description:
        'Content is inspected and images are normalized to WebP. PDF is limited to 1–30 static pages for verification. Owner may upload before company creation. Catalogue uploads require business scope. Chat requires exactly one of inquiryId or branchServiceId. ACCOUNT_PHOTO takes no scope IDs and is restricted to the signed-in Customer. Server derives tenant and uploader.',
      security,
      requestBody: {
        required: true,
        content: {
          'multipart/form-data': { schema: schema('MediaUploadInput') },
        },
      },
      responses: {
        ...errors,
        201: result('Upload staged.', 'MediaUploadResponse'),
        200: result(
          'Same uploader, request key, scope and bytes replayed.',
          'MediaUploadResponse',
        ),
      },
    },
  },
  '/api/v1/media/{assetId}/access': {
    post: {
      tags: ['Media'],
      operationId: 'getMediaAccess',
      summary: 'Authorize a 60-second download',
      description:
        'Published public media is accessible without a session. Staged and restricted media require the authorized account. An attached ACCOUNT_PHOTO must be the signed-in Customer’s current photo. Missing or inaccessible media returns 404. A supplied bearer token must be valid.',
      security: [{}, ...security],
      parameters,
      responses: {
        ...errors,
        200: result(
          'No-store, signed download URL and UTC expiry.',
          'MediaTicketResponse',
        ),
      },
    },
  },
  '/api/v1/media/{assetId}/demo-image': {
    get: {
      tags: ['Media'],
      operationId: 'getLocalDemoImage',
      summary: 'Read a published image on the local demo',
      description: 'Available on the configured servoryx_demo development server. Each download rechecks publication and the current public logo, service or portfolio attachment.',
      security: [],
      parameters,
      responses: {
        200: {
          description: 'Public demo WebP image.',
          headers,
          content: { 'image/webp': { schema: { type: 'string', format: 'binary' } } },
        },
        400: errors[400],
        404: errors[404],
        429: errors[429],
        500: errors[500],
      },
    },
  },
  '/api/v1/media/{assetId}': {
    delete: {
      tags: ['Media'],
      operationId: 'discardMedia',
      summary: 'Revoke and delete a staged upload',
      description:
        'Only its uploader may discard it. Retrying a provider failure is safe. Attached files are managed through their parent record.',
      security,
      parameters,
      responses: {
        ...errors,
        204: { description: 'Revoked and cleared from storage.', headers },
      },
    },
  },
};
