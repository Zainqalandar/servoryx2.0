import { moderationPaths, moderationSchemas } from '../modules/moderation/openapi';
import { analyticsPaths, analyticsSchemas } from '../modules/analytics/openapi';
import { discoveryPaths, discoverySchemas } from '../modules/discovery/openapi';
import { accessSchemas, managerAccessPaths } from '../modules/access/openapi';
import {
  cataloguePaths,
  catalogueSchemas,
  managerCataloguePaths,
} from '../modules/catalogues/openapi';
import { companyPaths, companySchemas } from '../modules/companies/openapi';
import { mediaPaths, mediaSchemas } from '../modules/media/openapi';
import { authPaths, authSchemas } from '../modules/auth/openapi';
import { inquiryPaths, inquirySchemas } from '../modules/inquiries/openapi';
import { notificationPaths, notificationSchemas } from '../modules/notifications/openapi';
import { reviewPaths, reviewSchemas } from '../modules/reviews/openapi';
import { showcasePaths, showcaseSchemas } from '../modules/showcase/openapi';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, example?: object) => ({
  'application/json': { schema, ...(example ? { example } : {}) },
});
const requestIdHeader = {
  description:
    'Validated client UUID or server-generated UUID; also present in meta.',
  schema: { type: 'string', format: 'uuid' },
};
const metaExample = {
  requestId: '4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d',
  timestamp: '2026-12-11T10:00:00.000Z',
};
const errors = Object.fromEntries(
  [400, 403, 404, 413, 414, 415, 429, 500, 503].map(status => [
    String(status),
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
const response = (description: string, schema: object, example: object) => ({
  description,
  headers: { 'X-Request-ID': requestIdHeader },
  content: json(schema, example),
});

export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Servoryx API',
    version: '1.0.0',
    description:
      'Servoryx API. Application routes use /api/v1. Success: {success,data,meta}; errors: {success:false,error,meta}. Dates are UTC ISO 8601 with milliseconds. Native clients may omit Origin; browsers need an exact configured origin. JSON by default with a 64 KiB limit and no compressed bodies. Media uploads use bounded multipart. See the API foundation guide for bounded pagination, money, proxy and shutdown conventions.',
  },
  servers: [{ url: '/', description: 'Current server' }],
  tags: [
    { name: 'Operations' },
    { name: 'Accounts' },
    { name: 'Media' },
    { name: 'Company verification' },
    { name: 'Owner catalogue' },
    { name: 'Manager access' },
    { name: 'Public discovery' },
    { name: 'Inquiries' },
    { name: 'Notifications' },
    { name: 'Reviews' },
    { name: 'Showcase' },
    { name: 'Analytics' },
    { name: 'Moderation' },
    { name: 'Test', description: 'Preserved legacy smoke contract' },
    { name: 'Documentation' },
  ],
  paths: {
    ...authPaths,
    ...mediaPaths,
    ...companyPaths,
    ...cataloguePaths,
    ...managerCataloguePaths,
    ...managerAccessPaths,
    ...discoveryPaths,
    ...inquiryPaths,
    ...notificationPaths,
    ...reviewPaths,
    ...showcasePaths,
    ...analyticsPaths,
    ...moderationPaths,
    '/api/test': {
      get: {
        tags: ['Test'],
        summary: 'Legacy HTTP smoke (independent of database)',
        operationId: 'testApi',
        responses: {
          ...errors,
          '200': response(
            'The API is running. Legacy DTO is preserved.',
            ref('TestResponse'),
            { success: true, message: 'Servoryx local API is working.' },
          ),
        },
      },
    },
    '/api/v1/health': {
      get: {
        tags: ['Operations'],
        summary: 'Liveness; does not depend on the database',
        operationId: 'getHealth',
        description:
          'Unknown query/body fields fail validation. HEAD is supported by Express. Excluded from the application rate budget.',
        parameters: [{ $ref: '#/components/parameters/RequestId' }],
        responses: {
          ...errors,
          '200': response(
            'Process is alive, including while draining.',
            ref('HealthResponse'),
            { success: true, data: { status: 'alive' }, meta: metaExample },
          ),
        },
      },
    },
    '/api/v1/ready': {
      get: {
        tags: ['Operations'],
        summary:
          'Readiness: writable DB, sessions and transaction-capable topology',
        operationId: 'getReadiness',
        description:
          '503 NOT_READY identifies DATABASE_UNAVAILABLE or TRANSACTIONS_REQUIRED in error.details. A connected standalone server is not ready. Draining yields 503 SHUTTING_DOWN. This capability probe is not a transaction/rollback test; P04 provides that evidence. Excluded from application rate budget.',
        parameters: [{ $ref: '#/components/parameters/RequestId' }],
        responses: {
          ...errors,
          '200': response(
            'Required database capabilities detected.',
            ref('ReadinessResponse'),
            {
              success: true,
              data: {
                status: 'ready',
                checks: { database: 'up', transactions: 'supported' },
              },
              meta: metaExample,
            },
          ),
        },
      },
    },
    '/api-docs.json': {
      get: {
        tags: ['Documentation'],
        summary: 'OpenAPI document',
        operationId: 'getOpenApi',
        responses: {
          ...errors,
          '200': {
            description: 'OpenAPI 3.0.3 document (no success envelope).',
            content: json({
              type: 'object',
              required: ['openapi', 'info', 'paths'],
            }),
          },
        },
      },
    },
    '/api-docs/': {
      get: {
        tags: ['Documentation'],
        summary: 'Swagger UI',
        operationId: 'getSwaggerUi',
        responses: {
          ...errors,
          '200': {
            description:
              'Swagger UI HTML; CSP relaxation is confined to this UI.',
            content: { 'text/html': { schema: { type: 'string' } } },
          },
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    parameters: {
      RequestId: {
        name: 'X-Request-ID',
        in: 'header',
        required: false,
        description:
          'UUID; invalid or duplicate values are replaced. Correlation only, never an idempotency or authorization key.',
        schema: { type: 'string', format: 'uuid' },
      },
      Limit: {
        name: 'limit',
        in: 'query',
        required: false,
        description:
          'Canonical positive decimal integer; reject invalid/out-of-range values rather than silently clamp.',
        schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
      },
      Cursor: {
        name: 'cursor',
        in: 'query',
        required: false,
        description:
          'Opaque position. Use unchanged with the same filters and parent resource. Sort createdAt DESC, _id DESC.',
        schema: { type: 'string', maxLength: 256, pattern: '^[A-Za-z0-9_-]+$' },
      },
    },
    responses: Object.fromEntries(
      Object.entries({
        400: 'Invalid request/JSON, aborted body or validation error.',
        401: 'Invalid credentials, expired access, invalid session or refresh replay.',
        403: 'Origin denied, blocked account or mismatched app audience.',
        404: 'Route or resource not found.',
        409: 'Unique constraint or stale document version conflict.',
        413: 'Body exceeds configured limit.',
        414: 'URL exceeds 4096 bytes.',
        415: 'Body encoding, file format or file content is unsupported.',
        429: 'Per-process/IP application budget exhausted; Retry-After is in seconds.',
        500: 'Unexpected internal error; no implementation details disclosed.',
        503: 'Database or media provider unavailable, readiness failed, or server draining; Retry-After: 5.',
      }).map(([status, description]) => [
        `Error${status}`,
        {
          description,
          headers: {
            'X-Request-ID': requestIdHeader,
            ...(['429', '503'].includes(status)
              ? {
                  'Retry-After': {
                    schema: { type: 'integer', minimum: 1 },
                    description: 'Seconds before retry.',
                  },
                }
              : {}),
          },
          content: json(ref('ErrorResponse')),
        },
      ]),
    ),
    schemas: {
      ...authSchemas,
      ...mediaSchemas,
      ...companySchemas,
      ...catalogueSchemas,
      ...accessSchemas,
      ...discoverySchemas,
      ...inquirySchemas,
      ...notificationSchemas,
      ...reviewSchemas,
      ...showcaseSchemas,
      ...analyticsSchemas,
      ...moderationSchemas,
      MediaRef: {
        type: 'object',
        additionalProperties: false,
        required: ['assetId', 'resourceType', 'visibility'],
        description:
          'Registered provider asset_id, never a delivery URL or arbitrary client URL. Resolve a download through the authorized media endpoint.',
        properties: {
          assetId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' },
          resourceType: { type: 'string', enum: ['image', 'raw'] },
          visibility: { type: 'string', enum: ['PUBLIC', 'RESTRICTED'] },
        },
      },
      UtcDate: {
        type: 'string',
        format: 'date-time',
        pattern: '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\.\\d{3}Z$',
        example: metaExample.timestamp,
      },
      ResponseMeta: {
        type: 'object',
        additionalProperties: false,
        required: ['requestId', 'timestamp'],
        properties: {
          requestId: { type: 'string', format: 'uuid' },
          timestamp: ref('UtcDate'),
        },
      },
      SuccessResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['success', 'data', 'meta'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          data: { type: 'object' },
          meta: ref('ResponseMeta'),
        },
      },
      HealthResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['success', 'data', 'meta'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          meta: ref('ResponseMeta'),
          data: {
            type: 'object',
            additionalProperties: false,
            required: ['status'],
            properties: { status: { type: 'string', enum: ['alive'] } },
          },
        },
      },
      ReadinessResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['success', 'data', 'meta'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          meta: ref('ResponseMeta'),
          data: {
            type: 'object',
            additionalProperties: false,
            required: ['status', 'checks'],
            properties: {
              status: { type: 'string', enum: ['ready'] },
              checks: {
                type: 'object',
                additionalProperties: false,
                required: ['database', 'transactions'],
                properties: {
                  database: { type: 'string', enum: ['up'] },
                  transactions: { type: 'string', enum: ['supported'] },
                },
              },
            },
          },
        },
      },
      ErrorResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['success', 'error', 'meta'],
        properties: {
          success: { type: 'boolean', enum: [false] },
          meta: ref('ResponseMeta'),
          error: {
            type: 'object',
            additionalProperties: false,
            required: ['code', 'message'],
            properties: {
              code: {
                type: 'string',
                enum: [
                  'VALIDATION_ERROR',
                  'INVALID_JSON',
                  'PAYLOAD_TOO_LARGE',
                  'UNSUPPORTED_MEDIA_TYPE',
                  'REQUEST_ABORTED',
                  'URI_TOO_LONG',
                  'CORS_ORIGIN_DENIED',
                  'NOT_FOUND',
                  'CONFLICT',
                  'IDEMPOTENCY_CONFLICT',
                  'UNAUTHENTICATED',
                  'FORBIDDEN',
                  'RATE_LIMITED',
                  'DATABASE_UNAVAILABLE',
                  'INVALID_MEDIA',
                  'MEDIA_UNAVAILABLE',
                  'NOT_READY',
                  'SHUTTING_DOWN',
                  'INVALID_CREDENTIALS',
                  'CURRENT_PASSWORD_INCORRECT',
                  'ACCESS_EXPIRED',
                  'SESSION_INVALID',
                  'REFRESH_REPLAY',
                  'ACCOUNT_BLOCKED',
                  'AUDIENCE_MISMATCH',
                  'INTERNAL_ERROR',
                ],
              },
              message: { type: 'string' },
              details: {
                type: 'array',
                maxItems: 20,
                items: {
                  type: 'object',
                  additionalProperties: false,
                  required: ['path', 'code'],
                  properties: {
                    path: { type: 'string' },
                    code: { type: 'string' },
                  },
                },
              },
            },
          },
        },
        example: {
          success: false,
          error: {
            code: 'NOT_READY',
            message: 'Required database capabilities are unavailable.',
            details: [{ path: 'transactions', code: 'TRANSACTIONS_REQUIRED' }],
          },
          meta: metaExample,
        },
      },
      Money: {
        type: 'object',
        additionalProperties: false,
        required: ['amount', 'currencyCode'],
        properties: {
          amount: {
            type: 'string',
            pattern: '^(0|[1-9]\\d{0,11})\\.\\d{2}$',
            example: '1200.00',
            description:
              'Nonnegative canonical decimal, max 12 integer digits, exactly 2 fraction digits; never a JSON number.',
          },
          currencyCode: {
            type: 'string',
            enum: ['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR'],
          },
        },
      },
      Page: {
        type: 'object',
        additionalProperties: false,
        required: ['limit', 'hasMore', 'nextCursor'],
        properties: {
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          hasMore: { type: 'boolean' },
          nextCursor: {
            type: 'string',
            nullable: true,
            maxLength: 256,
            pattern: '^[A-Za-z0-9_-]+$',
          },
        },
      },
      CursorPage: {
        type: 'object',
        additionalProperties: false,
        required: ['items', 'page'],
        properties: {
          items: {
            type: 'array',
            maxItems: 100,
            items: {
              type: 'object',
              description: 'Replace with the endpoint-specific public DTO.',
            },
          },
          page: ref('Page'),
        },
      },
      TestResponse: {
        type: 'object',
        additionalProperties: false,
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', enum: [true] },
          message: { type: 'string', enum: ['Servoryx local API is working.'] },
        },
      },
    },
  },
} as const;
