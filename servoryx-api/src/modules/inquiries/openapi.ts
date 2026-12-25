const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const parameter = (name: string) => ({
  $ref: `#/components/parameters/${name}`,
});
const object = (properties: object, optional: string[] = []) => ({
  type: 'object',
  additionalProperties: false,
  required: Object.keys(properties).filter(name => !optional.includes(name)),
  properties,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const date = { type: 'string', format: 'date-time' };
const text = (maxLength: number) => ({
  type: 'string',
  minLength: 1,
  maxLength,
});
const body = text(5000);
const assetId = { type: 'string', pattern: '^[A-Za-z0-9_-]{1,200}$' };
const requestKey = {
  type: 'string',
  format: 'uuid',
  description: 'Reuse this key for a retry of the same logical submission.',
};
const attachmentAssetIds = {
  type: 'array',
  maxItems: 5,
  uniqueItems: true,
  items: assetId,
};
const kind = (value: string) => ({ type: 'string', enum: [value] });
const quotation = {
  price: ref('Money'),
  estimateText: text(2000),
  validityNote: text(500),
};
const page = (name: string) =>
  object({
    items: { type: 'array', maxItems: 50, items: ref(name) },
    page: ref('Page'),
  });
const envelope = (name: string) =>
  object({
    success: { type: 'boolean', enum: [true] },
    data: ref(name),
    meta: ref('ResponseMeta'),
  });

const photo = {
  ...object({
    assetId,
    resourceType: kind('image'),
    visibility: kind('PUBLIC'),
  }),
  nullable: true,
};
const businessType = { type: 'string', enum: ['PLUMBING', 'ELECTRICAL'] };
const count = { type: 'integer', minimum: 0 };
const entryPage = page('ConversationEntry');
export const inquirySchemas = {
  ConversationEntry: object(
    {
      inquiry: ref('Inquiry'),
      message: ref('InquiryMessage'),
      unread: count,
      first: { type: 'boolean' },
      identity: object({
        companyName: text(160),
        branchName: text(160),
        city: { type: 'string' },
        verified: { type: 'boolean' },
        businessType: {
          ...businessType,
          nullable: true,
          enum: [...businessType.enum, null],
        },
        logo: photo,
        customerName: { ...text(120), nullable: true },
      }),
      staff: {
        ...object({
          name: text(120),
          role: { type: 'string', enum: ['MANAGER', 'OWNER'] },
        }),
        nullable: true,
      },
      available: { type: 'boolean' },
      image: photo,
      receipt: {
        type: 'string',
        nullable: true,
        enum: ['SENT', 'DELIVERED', 'SEEN', null],
        description:
          'Included in the unfiltered timeline. Applies to messages from the viewer’s side. Null for incoming messages.',
      },
    },
    ['receipt'],
  ),
  ConversationBranch: object({
    id,
    name: text(160),
    city: text(160),
    companyName: text(160),
    businessId: id,
    businessType,
    logo: photo,
  }),
  ConversationBranches: page('ConversationBranch'),
  ConversationBranchesResponse: envelope('ConversationBranches'),
  ConversationTimeline: object({
    ...entryPage.properties,
    syncCursor: { type: 'string', nullable: true, maxLength: 256 },
  }),
  ConversationTimelineResponse: envelope('ConversationTimeline'),
  ConversationInbox: object({
    ...entryPage.properties,
    unreadMessages: count,
    unreadChats: count,
  }),
  ConversationInboxResponse: envelope('ConversationInbox'),
  InquiryReceiptEvent: {
    ...object({
      inquiryId: id,
      messageId: id,
      createdAt: date,
      status: { type: 'string', enum: ['DELIVERED', 'SEEN'] },
    }),
    description:
      'Socket.IO receipt:changed after commit. The position is the saved message timestamp and ID within this inquiry. SEEN implies delivery.',
  },
  InquiryRead: object(
    {
      messageId: id,
      status: {
        type: 'string',
        enum: ['DELIVERED', 'SEEN'],
        default: 'SEEN',
      },
    },
    ['status'],
  ),
  InquiryReadResult: object({ recorded: { type: 'boolean', enum: [true] } }),
  InquiryReadResponse: envelope('InquiryReadResult'),
  InquiryCreate: object(
    {
      requestKey,
      branchServiceId: id,
      body,
      attachmentAssetIds: { ...attachmentAssetIds, default: [] },
    },
    ['attachmentAssetIds'],
  ),
  InquiryTextSend: object({ kind: kind('TEXT'), requestKey, body }),
  InquiryImageSend: object(
    {
      kind: kind('IMAGE'),
      requestKey,
      body,
      attachmentAssetIds: { ...attachmentAssetIds, minItems: 1 },
    },
    ['body'],
  ),
  InquiryVoiceSend: object({
    kind: kind('VOICE'),
    requestKey,
    attachmentAssetIds: { ...attachmentAssetIds, minItems: 1, maxItems: 1 },
  }),
  InquiryQuotationSend: object({
    kind: kind('QUOTATION'),
    requestKey,
    quotation: object(quotation, ['validityNote']),
  }),
  InquiryMessageSend: {
    oneOf: [
      ref('InquiryTextSend'),
      ref('InquiryImageSend'),
      ref('InquiryVoiceSend'),
      ref('InquiryQuotationSend'),
    ],
    discriminator: {
      propertyName: 'kind',
      mapping: {
        TEXT: '#/components/schemas/InquiryTextSend',
        IMAGE: '#/components/schemas/InquiryImageSend',
        VOICE: '#/components/schemas/InquiryVoiceSend',
        QUOTATION: '#/components/schemas/InquiryQuotationSend',
      },
    },
  },
  Inquiry: object({
    id,
    customerId: id,
    companyId: id,
    businessId: id,
    branchId: id,
    serviceId: id,
    branchServiceId: id,
    offering: object({
      companyName: text(160),
      businessName: text(160),
      branchName: text(160),
      serviceName: text(160),
      price: ref('Money'),
    }),
    createdAt: date,
  }),
  InquiryMessage: object(
    {
      id,
      inquiryId: id,
      senderId: id,
      senderSide: { type: 'string', enum: ['CUSTOMER', 'COMPANY'] },
      kind: { type: 'string', enum: ['TEXT', 'IMAGE', 'VOICE', 'QUOTATION'] },
      body: { ...body, nullable: true },
      voice: object({
        durationMs: { type: 'integer', minimum: 500, maximum: 120000 },
        waveform: {
          type: 'array',
          minItems: 32,
          maxItems: 32,
          items: { type: 'integer', minimum: 0, maximum: 100 },
        },
      }),
      attachments: {
        type: 'array',
        maxItems: 5,
        items: object({
          assetId,
          resourceType: { type: 'string', enum: ['image', 'raw'] },
          visibility: kind('RESTRICTED'),
        }),
      },
      quotation: {
        ...object({
          ...quotation,
          validityNote: { ...text(500), nullable: true },
        }),
        nullable: true,
      },
      createdAt: date,
    },
    ['voice'],
  ),
  InquiryAccepted: object({
    inquiry: ref('Inquiry'),
    firstMessage: ref('InquiryMessage'),
  }),
  InquiryPage: page('Inquiry'),
  InquiryMessagePage: object({
    items: { type: 'array', maxItems: 50, items: ref('InquiryMessage') },
    page: ref('Page'),
    syncCursor: {
      type: 'string',
      nullable: true,
      maxLength: 256,
      description:
        'Checkpoint for the newest message returned, or null for an empty page.',
    },
  }),
  InquiryAcceptedResponse: envelope('InquiryAccepted'),
  InquiryResponse: envelope('Inquiry'),
  InquiryPageResponse: envelope('InquiryPage'),
  InquiryMessageResponse: envelope('InquiryMessage'),
  InquiryMessagePageResponse: envelope('InquiryMessagePage'),
};

const root = '/api/v1/inquiries';
const detail = root + '/{inquiryId}';
const messages = detail + '/messages';
const pathId = { name: 'inquiryId', in: 'path', required: true, schema: id };
const pageParams = [
  {
    name: 'limit',
    in: 'query',
    schema: { type: 'integer', minimum: 1, maximum: 50, default: 20 },
  },
  parameter('Cursor'),
];
const errors = Object.fromEntries(
  [400, 401, 403, 404, 413, 415, 429, 500, 503].map(status => [
    status,
    { $ref: `#/components/responses/Error${status}` },
  ]),
);
function operation(
  operationId: string,
  summary: string,
  result: string,
  parameters: object[],
  description: string,
  input?: string,
) {
  const creates = input && input !== 'InquiryRead';
  const response = (meaning: string) => ({
    description: meaning,
    headers: { 'X-Request-ID': { schema: { type: 'string', format: 'uuid' } } },
    content: { 'application/json': { schema: ref(result) } },
  });
  return {
    operationId,
    summary,
    description,
    tags: ['Inquiries'],
    security: [{ bearerAuth: [] }],
    parameters: [parameter('RequestId'), ...parameters],
    ...(input
      ? {
          requestBody: {
            required: true,
            content: { 'application/json': { schema: ref(input) } },
          },
        }
      : {}),
    responses: {
      ...errors,
      200: response(
        creates ? 'Same saved result for a matching retry.' : 'Success.',
      ),
      ...(creates
        ? {
            201: response('Committed and accepted.'),
            409: {
              description:
                'The request key is already associated with different content (IDEMPOTENCY_CONFLICT).',
              content: { 'application/json': { schema: ref('ErrorResponse') } },
            },
          }
        : {}),
    },
  };
}

const scopeParams = ['businessId', 'branchId'].map(name => ({
  name,
  in: 'query',
  schema: id,
}));
export const inquiryPaths = {
  '/api/v1/conversations': {
    get: operation(
      'listConversations',
      'List branch chats',
      'ConversationInboxResponse',
      [
        ...pageParams,
        ...scopeParams,
        { name: 'branchServiceId', in: 'query', schema: id },
        { name: 'q', in: 'query', schema: text(120) },
        {
          name: 'filter',
          in: 'query',
          schema: { type: 'string', enum: ['all', 'unread', 'unanswered'] },
        },
      ],
      'Groups authorized inquiries by customer and branch. Latest committed message first. Managers require businessId. Search names and services. Unread counts are personal across matching chats before filtering. Unanswered is company only. A branchServiceId narrows to that offering.',
    ),
  },
  '/api/v1/conversations/branches': {
    get: operation(
      'listConversationBranches',
      'List branches with accessible messages',
      'ConversationBranchesResponse',
      [...pageParams, ...scopeParams],
      'Company only. Managers require businessId and INQUIRY_READ.',
    ),
  },
  [detail + '/timeline']: {
    get: operation(
      'conversationTimeline',
      'Read a branch conversation',
      'ConversationTimelineResponse',
      [
        pathId,
        ...pageParams,
        {
          name: 'kind',
          in: 'query',
          schema: { type: 'string', enum: ['IMAGE', 'QUOTATION'] },
        },
      ],
      'Anchor determines customer and branch. Messages newest first. Only company members see staff names. The unfiltered timeline includes delivery and read receipts.',
    ),
  },
  [detail + '/discussions']: {
    get: operation(
      'conversationDiscussions',
      'List service discussions in the same branch chat',
      'ConversationTimelineResponse',
      [pathId, ...pageParams],
      'Latest message and unread count per inquiry, newest first.',
    ),
  },
  [detail + '/read']: {
    post: operation(
      'markInquiryRead',
      'Record delivery or advance personal read position',
      'InquiryReadResponse',
      [pathId],
      'Requires current read access and a saved message in the exact inquiry. DELIVERED acknowledges an incoming message without changing unread counts. SEEN advances the viewer’s read position and implies delivery. Older or repeated positions are no-ops. An advance sends InquiryReceiptEvent to authorized opposite-side open chats.',
      'InquiryRead',
    ),
  },
  [root]: {
    get: operation(
      'listInquiries',
      'List authorized inquiries',
      'InquiryPageResponse',
      [
        ...pageParams,
        ...['businessId', 'branchId'].map(name => ({
          name,
          in: 'query',
          schema: id,
          description:
            name === 'businessId'
              ? 'Required for Managers.'
              : 'Filter within the authorized scope.',
        })),
      ],
      'Customers see their own records. Owners see their company. Managers select a business and see branches with a current INQUIRY_READ grant; an optional branch filter can narrow any inbox. Newest createdAt/_id first.',
    ),
    post: operation(
      'createInquiry',
      'Start a branch-service inquiry',
      'InquiryAcceptedResponse',
      [],
      'Customer only. Requires a currently discoverable offering and nonempty first text. Optional CHAT_IMAGE assets must be staged by that Customer against this branch-service. With attachments the first message is IMAGE with required text; otherwise it is TEXT. Matching retries return the original inquiry and first message.',
      'InquiryCreate',
    ),
  },
  [detail]: {
    get: operation(
      'getInquiry',
      'Read an authorized inquiry',
      'InquiryResponse',
      [pathId],
      'Own Customer, Owner of the active company, or current Manager with INQUIRY_READ. Historical offering names and price are snapshots. Missing and inaccessible conversations both return 404.',
    ),
  },
  [messages]: {
    get: operation(
      'listInquiryMessages',
      'Read authorized message history',
      'InquiryMessagePageResponse',
      [
        pathId,
        ...pageParams,
        {
          name: 'after',
          in: 'query',
          required: false,
          description:
            'Fetch saved messages strictly newer than this checkpoint, oldest first. Use page.nextCursor as after for the next catch-up page. Mutually exclusive with cursor.',
          schema: {
            type: 'string',
            maxLength: 256,
            pattern: '^[A-Za-z0-9_-]+$',
          },
        },
      ],
      'Uses the same participant policy as inquiry detail. Default and cursor pages are newest first. After pages use ascending createdAt/_id for reconnect recovery. Request authorized media delivery separately.',
    ),
    post: operation(
      'sendInquiryMessage',
      'Send an inquiry message',
      'InquiryMessageResponse',
      [pathId],
      'Customers can send text, photos and voice notes in their own inquiries. VOICE requires one CHAT_VOICE upload for this inquiry and returns a raw restricted attachment and server-derived voice metadata. Owners and Managers reply for active verified companies; Managers need both INQUIRY_READ and INQUIRY_REPLY. Only these company participants can send a quotation. Images must be staged by the sender against this inquiry. Keys are scoped per inquiry and sender.',
      'InquiryMessageSend',
    ),
  },
};
