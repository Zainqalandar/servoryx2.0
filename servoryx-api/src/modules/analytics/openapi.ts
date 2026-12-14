import { analyticsScopes } from './contracts';

const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const object = (properties: object) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const count = { type: 'integer', minimum: 0 };
const date = { type: 'string', format: 'date' };
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const level = { type: 'string', enum: analyticsScopes };
const envelope = (name: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: ref(name),
    meta: ref('ResponseMeta'),
  });
const errors = Object.fromEntries(
  [400, 401, 403, 429, 500, 503].map(code => [
    code,
    { $ref: '#/components/responses/Error' + code },
  ]),
);
const response = (name: string, description: string) => ({
  description,
  content: { 'application/json': { schema: ref(name) } },
});
const security = [{ bearerAuth: [] }];
const tags = ['Analytics'];

export const analyticsSchemas = {
  AnalyticsScope: object({
    scope: level,
    id,
    name: { type: 'string' },
    companyName: { type: 'string' },
    businessName: {
      type: 'string',
      nullable: true,
      description: 'Parent business name for a branch scope.',
    },
  }),
  AnalyticsScopePage: object({
    items: { type: 'array', maxItems: 100, items: ref('AnalyticsScope') },
    page: ref('Page'),
  }),
  AnalyticsDashboard: object({
    scope: ref('AnalyticsScope'),
    period: object({
      from: date,
      to: date,
      timezone: { type: 'string', enum: ['UTC'] },
    }),
    inquiries: {
      ...count,
      description: 'New accepted inquiries created in the period.',
    },
    enabledServices: {
      ...count,
      description:
        'Current available branch-service offerings at read time. The same service enabled at two branches counts twice.',
    },
    rating: {
      allOf: [ref('PublicRating')],
      description:
        'Rating and count of individually eligible visible reviews created within the period.',
    },
    views: object({
      total: count,
      company: count,
      business: count,
      branch: count,
      service: count,
      product: count,
      portfolio: count,
    }),
    trend: {
      type: 'array',
      minItems: 1,
      maxItems: 90,
      description:
        'One row per UTC date in ascending order, including days with zero activity.',
      items: object({ date, inquiries: count, reviews: count, views: count }),
    },
  }),
  AnalyticsScopePageResponse: envelope('AnalyticsScopePage'),
  AnalyticsDashboardResponse: envelope('AnalyticsDashboard'),
};

export const analyticsPaths = {
  '/api/v1/company/analytics/scopes': {
    get: {
      tags,
      security,
      operationId: 'listAnalyticsScopes',
      summary: 'List analytics scopes available to the current company account',
      description:
        'Owner scopes come from the active owned company. Manager scopes require active membership and ANALYTICS_READ. Exact business access includes child branches. Manager COMPANY pages are empty. The newest-first cursor is bound to account and level.',
      parameters: [
        { name: 'level', in: 'query', required: true, schema: level },
        { $ref: '#/components/parameters/Limit' },
        { $ref: '#/components/parameters/Cursor' },
      ],
      responses: {
        ...errors,
        200: response(
          'AnalyticsScopePageResponse',
          'Page of authorized scopes',
        ),
      },
    },
  },
  '/api/v1/company/analytics/{scope}/{id}': {
    get: {
      tags,
      security,
      operationId: 'getAnalyticsDashboard',
      summary:
        'Read engagement, inquiry and feedback metrics for an authorized scope',
      description:
        'Owners may read their active company and its businesses and branches. Managers need the applicable ANALYTICS_READ grant. Business totals require a business grant. Unauthorized and unknown scopes return 403. Inquiries and reviews come from canonical records. Recorded public detail GETs count as views, including repeats. Parent-level activity stays at its own level.',
      parameters: [
        { name: 'scope', in: 'path', required: true, schema: level },
        { name: 'id', in: 'path', required: true, schema: id },
        {
          name: 'from',
          in: 'query',
          required: true,
          schema: date,
          description: 'Inclusive UTC calendar date.',
        },
        {
          name: 'to',
          in: 'query',
          required: true,
          schema: date,
          description:
            'Exclusive UTC calendar date. The period covers 1 to 90 days and can end at the next UTC midnight.',
        },
      ],
      responses: {
        ...errors,
        200: response(
          'AnalyticsDashboardResponse',
          'Scoped totals and daily UTC activity',
        ),
      },
    },
  },
};
