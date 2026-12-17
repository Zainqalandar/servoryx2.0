import { businessTypes, currencies } from '../../shared/persistence/values';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: object) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});
const nullableObject = (name: string) => ({
  oneOf: [ref(name), { type: 'object', nullable: true, enum: [null] }],
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const text = (maxLength: number) => ({
  type: 'string',
  minLength: 1,
  maxLength,
});
const phone = { type: 'string', pattern: '^\\+?\\d{7,15}$', nullable: true };
const businessType = { type: 'string', enum: businessTypes };
const clock = { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' };
const companySummary = {
  id,
  name: text(160),
  verified: { type: 'boolean', enum: [true] },
  logo: nullableObject('PublicImage'),
};
const businessSummary = { id, name: text(160), type: businessType };
const servicePreview = {
  serviceId: id,
  branchServiceId: id,
  name: text(160),
  effectivePrice: ref('Money'),
  priceSource: { type: 'string', enum: ['BASE', 'OVERRIDE'] },
};
const coordinates = object({
  latitude: { type: 'number', minimum: -90, maximum: 90 },
  longitude: { type: 'number', minimum: -180, maximum: 180 },
});
const count = { type: 'integer', minimum: 0 };
const directoryMatch = { type: 'string', enum: ['city', 'text'] };
function envelope(name: string) {
  return object({
    success: { type: 'boolean', enum: [true] },
    data: ref(name),
    meta: ref('ResponseMeta'),
  });
}
function page(name: string) {
  return object({
    items: { type: 'array', maxItems: 100, items: ref(name) },
    page: ref('Page'),
  });
}

export const discoverySchemas = {
  PublicImage: object({
    assetId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' },
    resourceType: { type: 'string', enum: ['image'] },
    visibility: { type: 'string', enum: ['PUBLIC'] },
  }),
  PublicRating: object({
    count: { type: 'integer', minimum: 0 },
    average: {
      type: 'number',
      nullable: true,
      minimum: 1,
      maximum: 5,
      description:
        'Average of visible individual ratings rounded to one decimal. Null and count 0 indicate unrated.',
    },
  }),
  PublicCompanySummary: object(companySummary),
  PublicBusinessSummary: object(businessSummary),
  PublicCompany: object({
    ...companySummary,
    description: text(4000),
    cover: nullableObject('PublicImage'),
    address: text(500),
    contactPhone: phone,
    contactEmail: { type: 'string', format: 'email', nullable: true },
    employeeCount: { type: 'integer', minimum: 0, maximum: 1000000 },
    businesses: {
      type: 'array',
      maxItems: 2,
      items: ref('PublicBusinessSummary'),
    },
    rating: ref('PublicRating'),
  }),
  PublicBusiness: object({
    ...businessSummary,
    description: text(4000),
    company: ref('PublicCompanySummary'),
    rating: ref('PublicRating'),
  }),
  PublicBranch: object({
    id,
    name: text(160),
    address: text(500),
    contactPhone: phone,
    countryCode: { type: 'string', pattern: '^[A-Z]{2}$' },
    city: text(120),
    serviceAreas: {
      type: 'array',
      minItems: 1,
      maxItems: 50,
      items: text(120),
    },
    location: coordinates,
    timezone: text(100),
    priceCurrencyCode: { type: 'string', enum: currencies },
    workingHours: {
      type: 'array',
      minItems: 7,
      maxItems: 7,
      items: object({
        weekday: { type: 'integer', minimum: 0, maximum: 6 },
        intervals: {
          type: 'array',
          maxItems: 3,
          items: object({
            open: clock,
            close: clock,
            overnight: { type: 'boolean' },
          }),
        },
      }),
    },
    company: ref('PublicCompanySummary'),
    business: ref('PublicBusinessSummary'),
    rating: ref('PublicRating'),
    servicePreview: object(servicePreview),
  }),
  PublicService: object({
    ...servicePreview,
    companyId: id,
    businessId: id,
    branchId: id,
    description: text(4000),
    image: nullableObject('PublicImage'),
  }),
  PublicBranchPage: page('PublicBranch'),
  DirectoryCoordinates: coordinates,
  DirectoryBranch: object({
    id,
    name: text(160),
    address: text(500),
    city: text(120),
    location: nullableObject('DirectoryCoordinates'),
    company: ref('PublicCompanySummary'),
    business: ref('PublicBusinessSummary'),
    rating: ref('PublicRating'),
    servicePreview: object(servicePreview),
  }),
  DirectoryMarker: object({
    id,
    name: text(160),
    city: text(120),
    companyId: id,
    companyName: text(160),
    businessType,
    location: coordinates,
  }),
  DirectoryFeedPage: object({
    mode: { type: 'string', enum: ['feed'] },
    ...page('DirectoryBranch').properties,
  }),
  DirectorySearchPage: object({
    mode: { type: 'string', enum: ['search'] },
    ...page('DirectoryBranch').properties,
    match: directoryMatch,
    city: { ...text(120), nullable: true },
  }),
  DirectoryMarkerPage: object({
    mode: { type: 'string', enum: ['markers'] },
    ...page('DirectoryMarker').properties,
  }),
  PublicBranchDirectoryResponse: object({
    success: { type: 'boolean', enum: [true] },
    data: {
      oneOf: [
        'DirectoryFeedPage',
        'DirectorySearchPage',
        'DirectoryMarkerPage',
      ].map(ref),
    },
    meta: ref('ResponseMeta'),
  }),
  PublicCompanyBranch: object({
    id,
    name: text(160),
    city: text(120),
    countryCode: { type: 'string', pattern: '^[A-Z]{2}$' },
    location: coordinates,
    business: ref('PublicBusinessSummary'),
    serviceCount: { type: 'integer', minimum: 1 },
  }),
  PublicCompanyBranchPage: object({
    ...page('PublicCompanyBranch').properties,
    selected: nullableObject('PublicCompanyBranch'),
    summary: object({
      total: count,
      cities: count,
      electrical: count,
      plumbing: count,
    }),
  }),
  PublicCompanyBranchPageResponse: envelope('PublicCompanyBranchPage'),
  PublicServicePage: page('PublicService'),
  PublicBranchPageResponse: envelope('PublicBranchPage'),
  PublicServicePageResponse: envelope('PublicServicePage'),
  PublicCompanyResponse: envelope('PublicCompany'),
  PublicBusinessResponse: envelope('PublicBusiness'),
  PublicBranchResponse: envelope('PublicBranch'),
  PublicServiceResponse: envelope('PublicService'),
};
const errors = Object.fromEntries(
  [400, 404, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
const pagination = ['Limit', 'Cursor'].map(name => ({
  $ref: `#/components/parameters/${name}`,
}));
const location = [
  { name: 'businessType', in: 'query', required: true, schema: businessType },
  {
    name: 'countryCode',
    in: 'query',
    required: true,
    schema: { type: 'string', pattern: '^[A-Za-z]{2}$' },
  },
  {
    name: 'city',
    in: 'query',
    schema: text(120),
    description: 'Exact normalized city name.',
  },
  {
    name: 'serviceArea',
    in: 'query',
    schema: text(120),
    description: 'Exact normalized coverage label. Works with or without city.',
  },
];
function operation(
  operationId: string,
  summary: string,
  description: string,
  schema: string,
  options: {
    ids?: string[];
    page?: boolean;
    location?: boolean;
    query?: object[];
  } = {},
) {
  return {
    tags: ['Public discovery'],
    operationId,
    summary,
    description,
    security: [],
    parameters: [
      { $ref: '#/components/parameters/RequestId' },
      ...(options.ids ?? []).map(name => ({
        name,
        in: 'path',
        required: true,
        schema: id,
      })),
      ...(options.location ? location : []),
      ...(options.page ? pagination : []),
      ...(options.query ?? []),
    ],
    responses: {
      ...errors,
      200: {
        description: 'Success.',
        headers: {
          'X-Request-ID': { schema: { type: 'string', format: 'uuid' } },
        },
        content: { 'application/json': { schema: ref(schema + 'Response') } },
      },
    },
  };
}

const branches = '/api/v1/public/branches';
const businesses = '/api/v1/public/businesses';
const branch = branches + '/{branchId}';
const business = businesses + '/{businessId}';

export const discoveryPaths = {
  '/api/v1/public/branch-directory': {
    get: operation(
      'browsePakistanBranchDirectory',
      'Browse or search publicly available Pakistan branches',
      'Pakistan only. Feed shuffles the eligible directory using a stable seed, optionally for one business type. Search resolves an exact eligible city first, or matches a literal partial city, company or branch name. Markers use the same match and include only valid saved coordinates. Cursors are scoped to the mode and its normalized arguments. Page size defaults to 20 and is capped at 100.',
      'PublicBranchDirectory',
      {
        page: true,
        query: [
          {
            name: 'mode',
            in: 'query',
            required: true,
            schema: { type: 'string', enum: ['feed', 'search', 'markers'] },
          },
          {
            name: 'seed',
            in: 'query',
            schema: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,40}$' },
            description:
              'Required for feed only. Keep it through pagination; change it to reshuffle.',
          },
          {
            name: 'businessType',
            in: 'query',
            schema: businessType,
            description:
              'Optional for feed only. Omit to mix both business types.',
          },
          {
            name: 'q',
            in: 'query',
            schema: text(160),
            example: 'Karachi',
            description:
              'Required for search and markers. Only city, company and branch names are searched.',
          },
          {
            name: 'match',
            in: 'query',
            schema: directoryMatch,
            description:
              'Omit for automatic resolution on the first search page. Use the returned value for subsequent search pages and all marker requests.',
          },
        ],
      },
    ),
  },
  [branches]: {
    get: operation(
      'discoverBranches',
      'Discover branches from saved location and coverage',
      'Filter by business type and country, optionally city and area. Only branches with an available service are listed. No matches return an empty page. Cursor is bound to the normalized filters.',
      'PublicBranchPage',
      { page: true, location: true },
    ),
  },
  '/api/v1/public/companies/{companyId}': {
    get: operation(
      'getPublicCompany',
      'Read a public company profile',
      'Returns safe contacts, employee count and business summaries with available services. An unavailable company returns 404.',
      'PublicCompany',
      { ids: ['companyId'] },
    ),
  },
  '/api/v1/public/companies/{companyId}/branches': {
    get: operation(
      'listPublicCompanyBranches',
      'List available branches within a company',
      'Includes saved locations, service counts and unfiltered totals by business type and city. An optional selected branch is returned only when publicly available in the same company, including when outside the current page or category.',
      'PublicCompanyBranchPage',
      {
        ids: ['companyId'],
        page: true,
        query: [
          { name: 'businessType', in: 'query', schema: businessType },
          { name: 'selectedBranchId', in: 'query', schema: id },
        ],
      },
    ),
  },
  [business]: {
    get: operation(
      'getPublicBusiness',
      'Read a public business profile',
      'The company, business and at least one branch offering must qualify for public visibility.',
      'PublicBusiness',
      { ids: ['businessId'] },
    ),
  },
  [business + '/branches']: {
    get: operation(
      'listPublicBusinessBranches',
      'List available branches within a business',
      'Includes saved marker coordinates, coverage, hours, rating and a service preview.',
      'PublicBranchPage',
      { ids: ['businessId'], page: true },
    ),
  },
  [branch]: {
    get: operation(
      'getPublicBranch',
      'Read a public branch profile',
      'Inactive records and branches without an available service return 404.',
      'PublicBranch',
      { ids: ['branchId'] },
    ),
  },
  [branch + '/services']: {
    get: operation(
      'listPublicBranchServices',
      'List available catalogue services at a branch',
      'Prices use the branch currency and apply a compatible override before the base price. Zero is valid. An optional service name search is applied before pagination; its cursor belongs to that search and branch.',
      'PublicServicePage',
      {
        ids: ['branchId'],
        page: true,
        query: [
          {
            name: 'search',
            in: 'query',
            schema: { type: 'string', maxLength: 120 },
            description:
              'Case-insensitive literal substring of the service name. Surrounding whitespace is ignored.',
            example: 'pipe',
          },
        ],
      },
    ),
  },
  [branch + '/services/{serviceId}']: {
    get: operation(
      'getPublicBranchService',
      'Read an available service at a branch',
      'The service must be active, within the branch business and enabled at this branch with a compatible price.',
      'PublicService',
      { ids: ['branchId', 'serviceId'] },
    ),
  },
};
