import { businessTypes, currencies } from '../../shared/persistence/values';

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  additionalProperties: false,
  properties,
  ...(required.length ? { required } : {}),
});
const patch = (properties: object) => ({
  ...object(properties, []),
  minProperties: 1,
});
const nullable = (value: object) => ({
  oneOf: [value, { type: 'object', nullable: true, enum: [null] }],
});
const text = (maxLength: number) => ({
  type: 'string',
  minLength: 1,
  maxLength,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const businessType = { type: 'string', enum: businessTypes };
const currency = { type: 'string', enum: currencies };
const flag = { type: 'boolean' };
const identity = { id, createdAt: ref('UtcDate'), updatedAt: ref('UtcDate') };
const typeProfile = { name: text(160), description: text(4000) };
const country = { type: 'string', pattern: '^[A-Z]{2}$' };
const areas = { type: 'array', minItems: 1, maxItems: 50, items: text(120) };
const clock = { type: 'string', pattern: '^([01]\\d|2[0-3]):[0-5]\\d$' };
const location = object({
  latitude: { type: 'number', minimum: -90, maximum: 90 },
  longitude: { type: 'number', minimum: -180, maximum: 180 },
});
const workingHours = {
  type: 'array',
  minItems: 7,
  maxItems: 7,
  description:
    'One entry per weekday 0 (Sunday) to 6 (Saturday). Empty intervals mean closed. Times are local; overnight intervals end on the next day. Overlaps are rejected, including across the week boundary.',
  items: object({
    weekday: { type: 'integer', minimum: 0, maximum: 6 },
    intervals: {
      type: 'array',
      maxItems: 3,
      items: object({ open: clock, close: clock, overnight: flag }),
    },
  }),
};
const branch = {
  name: text(160),
  address: text(500),
  contactPhone: {
    ...text(40),
    description:
      '7–15 digits and optional leading + after removing common formatting.',
  },
  countryCode: {
    type: 'string',
    description: 'Two letters, normalized to uppercase.',
  },
  city: text(120),
  serviceAreas: areas,
  location,
  timezone: { ...text(100), description: 'IANA timezone or UTC.' },
  priceCurrencyCode: currency,
  workingHours,
};
const service = {
  ...typeProfile,
  categoryId: { ...id, nullable: true },
  imageAssetId: { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' },
  basePrice: ref('Money'),
};
function envelope(name: string) {
  return object({
    success: { type: 'boolean', enum: [true] },
    data: ref(name),
    meta: ref('ResponseMeta'),
  });
}

const entities = [
  'Business',
  'Branch',
  'Service',
  'BranchOffering',
  'ServiceCategory',
  'BranchServiceOption',
] as const;
const pages = Object.fromEntries(
  entities.map(entity => [
    'Owner' + entity + 'Page',
    object({
      items: { type: 'array', maxItems: 100, items: ref('Owner' + entity) },
      page: ref('Page'),
    }),
  ]),
);
const outputs = Object.fromEntries(
  entities.flatMap(entity => [
    ['Owner' + entity + 'Response', envelope('Owner' + entity)],
    ['Owner' + entity + 'PageResponse', envelope('Owner' + entity + 'Page')],
  ]),
);

export const catalogueSchemas = {
  OwnerBusinessInput: object({ ...typeProfile, type: businessType }),
  OwnerBusinessPatch: patch(typeProfile),
  OwnerBusiness: object({
    ...identity,
    ...typeProfile,
    companyId: id,
    type: businessType,
    active: flag,
  }),
  OwnerBranchInput: object(
    {
      ...branch,
      countryCode: { ...branch.countryCode, default: 'PK' },
      priceCurrencyCode: { ...currency, default: 'PKR' },
    },
    Object.keys(branch).filter(key => key !== 'countryCode' && key !== 'priceCurrencyCode'),
  ),
  OwnerBranchPatch: patch(branch),
  OwnerBranch: object({
    ...identity,
    ...branch,
    countryCode: country,
    businessId: id,
    cityKey: text(120),
    serviceAreaKeys: areas,
    active: flag,
  }),
  OwnerServiceInput: object(service, [
    'name',
    'description',
    'imageAssetId',
    'basePrice',
  ]),
  OwnerServicePatch: patch(service),
  OwnerService: object({
    ...identity,
    ...typeProfile,
    businessId: id,
    categoryId: { ...id, nullable: true },
    image: ref('MediaRef'),
    basePrice: ref('Money'),
    active: flag,
  }),
  OwnerServiceCategory: object({ id, name: text(120), businessType }),
  OwnerBranchServiceOption: object({
    serviceId: id,
    serviceName: text(160),
    basePrice: ref('Money'),
    active: flag,
    offering: nullable(ref('OwnerBranchOffering')),
  }),
  BranchOfferingInput: object(
    {
      enabled: flag,
      overridePrice: {
        ...nullable(ref('Money')),
        description:
          'Omit to keep the saved override, send null to reset it, or send a branch-currency price.',
      },
    },
    ['enabled'],
  ),
  OwnerBranchOffering: object({
    ...identity,
    branchId: id,
    serviceId: id,
    serviceName: text(160),
    enabled: flag,
    available: flag,
    priceCurrencyCode: currency,
    basePrice: ref('Money'),
    overridePrice: nullable(ref('Money')),
    effectivePrice: nullable(ref('Money')),
    priceSource: {
      type: 'string',
      nullable: true,
      enum: ['BASE', 'OVERRIDE', null],
    },
  }),
  ...pages,
  ...outputs,
};
const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
type Options = {
  ids?: string[];
  page?: boolean;
  input?: string;
  status?: number;
  canCreate?: boolean;
  description?: string;
};
function operation(
  operationId: string,
  summary: string,
  result: string | null,
  options: Options = {},
) {
  const response = (description: string) => ({
    description,
    headers: { 'X-Request-ID': { schema: { type: 'string', format: 'uuid' } } },
    ...(result
      ? {
          content: {
            'application/json': { schema: ref('Owner' + result + 'Response') },
          },
        }
      : {}),
  });
  return {
    tags: ['Owner catalogue'],
    operationId,
    summary,
    description:
      'Active Owner of an active verified company required. ' +
      (options.description ?? ''),
    security: [{ bearerAuth: [] }],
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
      [options.status ?? 200]: response(result ? 'Success.' : 'Deactivated.'),
      ...(options.canCreate
        ? { 201: response('Branch-service link created.') }
        : {}),
    },
  };
}

const root = '/api/v1/owner/businesses';
const business = root + '/{businessId}';
const branches = business + '/branches';
const branchPath = branches + '/{branchId}';
const services = business + '/services';
const servicePath = services + '/{serviceId}';
const offerings = branchPath + '/services';
const businessId = ['businessId'];
const branchIds = [...businessId, 'branchId'];
const serviceIds = [...businessId, 'serviceId'];
const offeringIds = [...branchIds, 'serviceId'];

export const cataloguePaths = {
  [root]: {
    get: operation(
      'listOwnerBusinesses',
      'List your company’s business profiles',
      'BusinessPage',
      { page: true },
    ),
    post: operation(
      'createOwnerBusiness',
      'Create a Plumbing or Electrical business',
      'Business',
      {
        status: 201,
        input: 'OwnerBusinessInput',
        description: 'Only one business of each type per company.',
      },
    ),
  },
  [business]: {
    get: operation('getOwnerBusiness', 'Read one business', 'Business', {
      ids: businessId,
    }),
    patch: operation(
      'updateOwnerBusiness',
      'Edit an active business profile',
      'Business',
      { ids: businessId, input: 'OwnerBusinessPatch' },
    ),
    delete: operation(
      'deactivateOwnerBusiness',
      'Deactivate a business and retain history',
      null,
      {
        ids: businessId,
        status: 204,
        description:
          'Owner only. Hides the business and its offerings from public discovery and stops new inquiries. Retains existing records and the company’s business type slot. Repeated requests return 204.',
      },
    ),
  },
  [branches]: {
    get: operation(
      'listOwnerBranches',
      'List branches for a business',
      'BranchPage',
      { ids: businessId, page: true },
    ),
    post: operation('createOwnerBranch', 'Create a branch', 'Branch', {
      ids: businessId,
      input: 'OwnerBranchInput',
      status: 201,
    }),
  },
  [branchPath]: {
    get: operation('getOwnerBranch', 'Read a branch', 'Branch', {
      ids: branchIds,
    }),
    patch: operation('updateOwnerBranch', 'Edit an active branch', 'Branch', {
      ids: branchIds,
      input: 'OwnerBranchPatch',
      description:
        'A currency change must preserve the compatible prices of enabled active services.',
    }),
    delete: operation(
      'deactivateOwnerBranch',
      'Deactivate a branch and retain history',
      null,
      { ids: branchIds, status: 204 },
    ),
  },
  [services]: {
    get: operation(
      'listOwnerServices',
      'List the shared business catalogue',
      'ServicePage',
      { ids: businessId, page: true },
    ),
    post: operation(
      'createOwnerService',
      'Create a catalogue service',
      'Service',
      {
        ids: businessId,
        input: 'OwnerServiceInput',
        status: 201,
        description:
          'Attach a staged SERVICE_IMAGE uploaded for this business.',
      },
    ),
  },
  [servicePath]: {
    get: operation('getOwnerService', 'Read a service', 'Service', {
      ids: serviceIds,
    }),
    patch: operation(
      'updateOwnerService',
      'Edit an active catalogue service',
      'Service',
      {
        ids: serviceIds,
        input: 'OwnerServicePatch',
        description:
          'Null clears category. Base price changes must preserve compatible prices of enabled active branches.',
      },
    ),
    delete: operation(
      'deactivateOwnerService',
      'Deactivate a service and retain history',
      null,
      { ids: serviceIds, status: 204 },
    ),
  },
  [business + '/service-categories']: {
    get: operation(
      'listOwnerServiceCategories',
      'List active categories for the business type',
      'ServiceCategoryPage',
      { ids: businessId, page: true },
    ),
  },
  [offerings]: {
    get: operation(
      'listBranchOfferings',
      'List configured services at a branch',
      'BranchOfferingPage',
      { ids: branchIds, page: true },
    ),
  },
  [offerings + '/{serviceId}']: {
    get: operation(
      'getBranchOffering',
      'Read configured availability and pricing',
      'BranchOffering',
      { ids: offeringIds },
    ),
    put: operation(
      'saveBranchOffering',
      'Set service availability and optional branch price',
      'BranchOffering',
      {
        ids: offeringIds,
        input: 'BranchOfferingInput',
        canCreate: true,
        description:
          'Service and branch must share this business. Enabled links require a compatible decimal-string price. Unavailable offerings have null effectivePrice and priceSource.',
      },
    ),
  },
};

const managerScopes = [
  [branches, ['get'], 'BRANCH_READ'],
  [branchPath, ['get'], 'BRANCH_READ'],
  [branchPath, ['patch'], 'BRANCH_UPDATE'],
  [services, ['get', 'post'], 'CATALOGUE_MANAGE'],
  [servicePath, ['get', 'patch', 'delete'], 'CATALOGUE_MANAGE'],
  [business + '/service-categories', ['get'], 'CATALOGUE_MANAGE'],
  [offerings, ['get'], 'BRANCH_READ'],
  [offerings + '/{serviceId}', ['get'], 'BRANCH_READ'],
  [offerings + '/{serviceId}', ['put'], 'BRANCH_SERVICE_MANAGE'],
] as const;
type CatalogueOperation = ReturnType<typeof operation>;
export const managerCataloguePaths: Record<
  string,
  Record<string, CatalogueOperation>
> = {};
const managerOptions =
  branchPath.replace('/owner/', '/manager/') + '/service-options';
const managerOptionOperation = (detail: boolean) => ({
  ...operation(
    detail
      ? 'getManagerBranchServiceOption'
      : 'listManagerBranchServiceOptions',
    detail
      ? 'Read a branch service option'
      : 'List active service options for a branch',
    detail ? 'BranchServiceOption' : 'BranchServiceOptionPage',
    { ids: detail ? offeringIds : branchIds, page: !detail },
  ),
  tags: ['Manager access'],
  description:
    'Requires BRANCH_SERVICE_MANAGE for this branch in an active verified company. Returns basic service names, base prices and this branch’s link only.',
});
managerCataloguePaths[managerOptions] = { get: managerOptionOperation(false) };
managerCataloguePaths[managerOptions + '/{serviceId}'] = {
  get: managerOptionOperation(true),
};
for (const [ownerPath, methods, action] of managerScopes) {
  const path = ownerPath.replace('/owner/', '/manager/');
  const ownerOperations = cataloguePaths[ownerPath] as Record<
    string,
    CatalogueOperation
  >;
  const managerOperations = (managerCataloguePaths[path] ??= {});
  for (const method of methods) {
    const definition = ownerOperations[method]!;
    managerOperations[method] = {
      ...definition,
      tags: ['Manager access'],
      operationId:
        'manager' +
        definition.operationId[0]!.toUpperCase() +
        definition.operationId.slice(1),
      description:
        `Active Manager membership, active verified company and current ${action} grant required. ` +
        (action === 'CATALOGUE_MANAGE'
          ? 'Only a matching business grant authorizes shared catalogue access. '
          : 'A matching branch or its parent business grant authorizes the branch. Lists include only authorized branches. ') +
        definition.description.replace(
          'Active Owner of an active verified company required. ',
          '',
        ),
    };
  }
}
