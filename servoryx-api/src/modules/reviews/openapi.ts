import { reviewScopes, type ReviewScope } from './pipelines';

const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const object = (properties: object) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const text = { type: 'string', minLength: 1, maxLength: 3000 };
const stars = { type: 'integer', minimum: 1, maximum: 5 };
const review = {
  id,
  stars,
  text,
  createdAt: { type: 'string', format: 'date-time' },
};
const ratingPage = (item: string) =>
  object({
    scopeName: { type: 'string' },
    rating: ref('PublicRating'),
    items: { type: 'array', maxItems: 100, items: ref(item) },
    page: ref('Page'),
  });
const envelope = (name: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: ref(name),
    meta: ref('ResponseMeta'),
  });
export const reviewSchemas = {
  ReviewInput: object({ stars, text }),
  PublishedReview: object(review),
  CompanyFeedbackReview: object({
    ...review,
    offering: {
      ...object({
        branchName: { type: 'string' },
        serviceName: { type: 'string' },
      }),
      nullable: true,
    },
  }),
  InquiryReviewState: object({
    submitted: { type: 'boolean' },
    review: { ...object(review), nullable: true },
  }),
  PublishedReviewPage: ratingPage('PublishedReview'),
  CompanyFeedbackPage: ratingPage('CompanyFeedbackReview'),
  InquiryReviewResponse: envelope('InquiryReviewState'),
  PublishedReviewPageResponse: envelope('PublishedReviewPage'),
  CompanyFeedbackPageResponse: envelope('CompanyFeedbackPage'),
};

const param = (name: string, schema = id as object) => ({
  name,
  in: 'path',
  required: true,
  schema,
});
const paging = [
  { $ref: '#/components/parameters/Limit' },
  { $ref: '#/components/parameters/Cursor' },
];
const response = (name: string, description: string) => ({
  description,
  content: { 'application/json': { schema: ref(name) } },
});
const signedIn = [{ bearerAuth: [] }];
const errors = (...status: number[]) =>
  Object.fromEntries(
    status.map(code => [code, { $ref: '#/components/responses/Error' + code }]),
  );
const securedErrors = errors(400, 401, 403, 404, 429, 500, 503);
const publicErrors = errors(400, 404, 429, 500, 503);
const inquiry = [param('inquiryId')];
const published = (scope: ReviewScope) => ({
  tags: ['Reviews'],
  operationId: 'list' + scope[0] + scope.slice(1).toLowerCase() + 'Reviews',
  summary: 'List public reviews for a ' + scope.toLowerCase(),
  description:
    'Uses the public profile visibility rules. The rating covers all visible source reviews in this scope. Reviews are sorted by newest UTC creation time, then descending ID.',
  parameters: [param('id'), ...paging],
  responses: {
    ...publicErrors,
    200: response(
      'PublishedReviewPageResponse',
      'Published reviews and source rating',
    ),
  },
});
export const reviewPaths = {
  '/api/v1/inquiries/{inquiryId}/review': {
    get: {
      tags: ['Reviews'],
      operationId: 'getOwnInquiryReview',
      summary: 'Read own inquiry review state',
      description:
        'Customer only. A hidden or removed review remains submitted and its content is unavailable.',
      security: signedIn,
      parameters: inquiry,
      responses: {
        ...securedErrors,
        200: response('InquiryReviewResponse', 'Review state'),
      },
    },
    post: {
      tags: ['Reviews'],
      operationId: 'submitInquiryReview',
      summary: 'Submit one review for an owned inquiry',
      description:
        'The inquiry determines the scope. Identical trimmed text and stars return the saved result. Changed feedback on an already-reviewed inquiry returns 409. No completion state is required.',
      security: signedIn,
      parameters: inquiry,
      requestBody: {
        required: true,
        content: {
          'application/json': {
            schema: ref('ReviewInput'),
            example: {
              stars: 4,
              text: 'The team explained the options clearly.',
            },
          },
        },
      },
      responses: {
        ...securedErrors,
        ...errors(409, 413, 415),
        201: response('InquiryReviewResponse', 'Review saved'),
        200: response(
          'InquiryReviewResponse',
          'Existing review returned on retry',
        ),
      },
    },
  },
  '/api/v1/public/companies/{id}/reviews': { get: published('COMPANY') },
  '/api/v1/public/businesses/{id}/reviews': { get: published('BUSINESS') },
  '/api/v1/public/branches/{id}/reviews': { get: published('BRANCH') },
  '/api/v1/company/feedback/{scope}/{id}': {
    get: {
      tags: ['Reviews'],
      operationId: 'listCompanyFeedback',
      summary: 'List feedback in a permitted company scope',
      description:
        'Owners can read their company scopes. Managers need REVIEW_READ on the requested business or branch. A business grant includes its child branches.',
      security: signedIn,
      parameters: [
        param('scope', { type: 'string', enum: reviewScopes }),
        param('id'),
        ...paging,
      ],
      responses: {
        ...securedErrors,
        200: response(
          'CompanyFeedbackPageResponse',
          'Visible feedback with historical offering labels',
        ),
      },
    },
  },
};
