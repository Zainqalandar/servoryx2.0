import { scopeName, showcaseKind } from './scope';

const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const object = (properties: object, required = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});
const refNullable = (value: object) => ({
  type: 'object',
  nullable: true,
  properties: value,
  required: Object.keys(value),
  additionalProperties: false,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const asset = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' };
const written = (maxLength: number) => ({
  type: 'string',
  minLength: 1,
  maxLength,
});
const array = (item: object, minItems: number, maxItems: number) => ({
  type: 'array',
  items: item,
  minItems,
  maxItems,
});
const date = ref('UtcDate');
const price = refNullable({
  amount: { type: 'string', pattern: '^(0|[1-9]\\d{0,11})\\.\\d{2}$' },
  currencyCode: {
    type: 'string',
    enum: ['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR'],
  },
});
const product = {
  id,
  createdAt: date,
  name: written(160),
  description: written(4000),
  image: ref('PublicImage'),
  price,
};
const portfolio = {
  id,
  createdAt: date,
  caption: written(4000),
  media: array(ref('PublicImage'), 1, 10),
};
const status = {
  active: { type: 'boolean' },
  status: { type: 'string', enum: ['ACTIVE', 'HIDDEN'] },
};
const productInput = {
  name: written(160),
  description: written(4000),
  imageAssetId: asset,
  price,
};
const postInput = {
  caption: written(4000),
  mediaAssetIds: { ...array(asset, 1, 10), uniqueItems: true },
};
const key = { requestKey: { type: 'string', format: 'uuid' } };
const choice = (...names: string[]) => ({ oneOf: names.map(ref) });
const scope = { scopeName: { type: 'string' } };
const listing = (item: object) =>
  object({ ...scope, items: array(item, 0, 100), page: ref('Page') });
const envelope = (data: object) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data,
    meta: ref('ResponseMeta'),
  });
const publicItem = choice('PublishedProduct', 'PublishedPortfolioPost');
const privateItem = choice('ManagedProduct', 'ManagedPortfolioPost');
export const showcaseSchemas = {
  PublishedProduct: object(product),
  PublishedPortfolioPost: object(portfolio),
  ManagedProduct: object({ ...product, ...status }),
  ManagedPortfolioPost: object({ ...portfolio, ...status }),
  ShowcaseProductInput: object(productInput, [
    'name',
    'description',
    'imageAssetId',
  ]),
  ShowcasePostInput: object(postInput),
  ShowcaseNewProduct: object({ ...productInput, ...key }, [
    'name',
    'description',
    'imageAssetId',
    'requestKey',
  ]),
  ShowcaseNewPost: object({ ...postInput, ...key }),
  ShowcasePublicPageResponse: envelope(listing(publicItem)),
  ShowcasePrivatePageResponse: envelope(listing(privateItem)),
  ShowcasePublicDetailResponse: envelope(
    object({ ...scope, item: publicItem }),
  ),
  ShowcasePrivateDetailResponse: envelope(
    object({ ...scope, item: privateItem }),
  ),
  ShowcaseSaveResponse: envelope(privateItem),
};
const param = (name: string, schema: object) => ({
  name,
  in: 'path',
  required: true,
  schema,
});
const parent = [
  param('kind', { type: 'string', enum: showcaseKind.options }),
  param('scope', { type: 'string', enum: scopeName.options }),
  param('targetId', id),
];
const row = [...parent, param('id', id)];
const paging = [
  ...parent,
  { $ref: '#/components/parameters/Limit' },
  { $ref: '#/components/parameters/Cursor' },
];
const errors = Object.fromEntries(
  [400, 401, 403, 404, 409, 413, 415, 429, 500, 503].map(code => [
    code,
    { $ref: '#/components/responses/Error' + code },
  ]),
);
const json = (schema: object) => ({ 'application/json': { schema } });
const response = (name: string, description: string) => ({
  description,
  content: json(ref(name)),
});
const success = (name: string, description: string) => ({
  ...errors,
  200: response(name, description),
});
const body = (schema: object) => ({ required: true, content: json(schema) });
const read = (
  operationId: string,
  summary: string,
  visibility: 'Public' | 'Private',
  detail = false,
) => ({
  operationId,
  summary,
  tags: ['Showcase'],
  parameters: detail ? row : paging,
  description:
    visibility === 'Public'
      ? 'Requires a discoverable parent profile and published, unmoderated content. Products use BUSINESS scope.'
      : 'Requires ownership or the exact scoped PRODUCT_MANAGE / POST_MANAGE grant. Company portfolio is Owner-only.',
  ...(visibility === 'Private' ? { security: [{ bearerAuth: [] }] } : {}),
  responses: success(
    'Showcase' + visibility + (detail ? 'Detail' : 'Page') + 'Response',
    'Scoped content',
  ),
});
const write = (
  operationId: string,
  summary: string,
  parameters: object[],
  requestBody?: object,
  responses: object = { ...errors, 204: { description: 'Saved' } },
) => ({
  operationId,
  summary,
  tags: ['Showcase'],
  parameters,
  security: [{ bearerAuth: [] }],
  ...(requestBody ? { requestBody } : {}),
  responses,
});
const path = '/showcase/{kind}/{scope}/{targetId}';
export const showcasePaths = {
  ['/api/v1/public' + path]: {
    get: read(
      'listPublishedShowcase',
      'List public products or portfolio',
      'Public',
    ),
  },
  ['/api/v1/public' + path + '/{id}']: {
    get: read(
      'viewPublishedShowcase',
      'View one published item',
      'Public',
      true,
    ),
  },
  ['/api/v1/company' + path]: {
    get: read(
      'listManagedShowcase',
      'List products or posts for an authorized scope',
      'Private',
    ),
    post: write(
      'createShowcase',
      'Create content with staged scoped photos',
      parent,
      body(choice('ShowcaseNewProduct', 'ShowcaseNewPost')),
      {
        ...success(
          'ShowcaseSaveResponse',
          'Saved content returned for a matching retry',
        ),
        201: response(
          'ShowcaseSaveResponse',
          'Content created and photos attached',
        ),
      },
    ),
  },
  ['/api/v1/company' + path + '/{id}']: {
    get: read(
      'viewManagedShowcase',
      'Read an item in a managed scope',
      'Private',
      true,
    ),
    put: write(
      'updateShowcase',
      'Update product or post presentation',
      row,
      body(choice('ShowcaseProductInput', 'ShowcasePostInput')),
      success('ShowcaseSaveResponse', 'Content saved'),
    ),
    delete: write(
      'removeShowcase',
      'Remove the listing and retain its record',
      row,
    ),
  },
  ['/api/v1/company' + path + '/{id}/visibility']: {
    patch: write(
      'changeShowcaseVisibility',
      'Publish or unpublish content',
      row,
      body(object({ active: { type: 'boolean' } })),
    ),
  },
};
