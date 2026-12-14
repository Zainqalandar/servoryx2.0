const ref = (name: string) => ({ $ref: '#/components/schemas/' + name });
const object = (properties: object) => ({
  type: 'object',
  required: Object.keys(properties),
  properties,
  additionalProperties: false,
});
const id = { type: 'string', pattern: '^[a-f0-9]{24}$' };
const date = { type: 'string', format: 'date-time' };
const meta = ref('ResponseMeta');
const envelope = (name: string) =>
  object({ success: { type: 'boolean', enum: [true] }, data: ref(name), meta });
export const notificationSchemas = {
  Notification: object({
    id,
    title: { type: 'string' },
    createdAt: date,
    readAt: { ...date, nullable: true },
    destination: {
      oneOf: [
        object({ kind: { type: 'string', enum: ['ACCOUNT'] } }),
        object({
          kind: { type: 'string', enum: ['INQUIRY'] },
          inquiryId: id,
          canReply: { type: 'boolean' },
        }),
      ],
    },
  }),
  NotificationPage: object({
    items: { type: 'array', items: ref('Notification'), maxItems: 100 },
    page: ref('Page'),
  }),
  NotificationResponse: envelope('Notification'),
  NotificationPageResponse: envelope('NotificationPage'),
  DeviceRegistrationInput: object({
    audience: { type: 'string', enum: ['CUSTOMER', 'COMPANY'] },
    platform: { type: 'string', enum: ['ANDROID', 'IOS'] },
    pushToken: {
      type: 'string',
      writeOnly: true,
      minLength: 10,
      maxLength: 4096,
    },
  }),
};

const endpoint = (
  operationId: string,
  summary: string,
  schema?: string,
  parameters: object[] = [],
  input?: string,
) => ({
  operationId,
  summary,
  tags: ['Notifications'],
  security: [{ bearerAuth: [] }],
  parameters,
  ...(input
    ? {
        requestBody: {
          required: true,
          content: { 'application/json': { schema: ref(input) } },
        },
      }
    : {}),
  responses: {
    ...Object.fromEntries(
      [400, 401, 403, 404, 409, 429, 500, 503].map(code => [
        code,
        { $ref: '#/components/responses/Error' + code },
      ]),
    ),
    ...(schema
      ? {
          200: {
            description: 'Authorized response',
            content: { 'application/json': { schema: ref(schema) } },
          },
        }
      : { 204: { description: 'Device preference saved' } }),
  },
});
const target = [{ name: 'id', in: 'path', required: true, schema: id }];
export const notificationPaths = {
  '/api/v1/notifications': {
    get: endpoint(
      'listNotifications',
      'List currently accessible notifications',
      'NotificationPageResponse',
      [
        { $ref: '#/components/parameters/Limit' },
        { $ref: '#/components/parameters/Cursor' },
        {
          name: 'unread',
          in: 'query',
          schema: { type: 'string', enum: ['true', 'false'] },
        },
      ],
    ),
  },
  '/api/v1/notifications/{id}': {
    get: endpoint(
      'getNotification',
      'Resolve the protected notification destination',
      'NotificationResponse',
      target,
    ),
  },
  '/api/v1/notifications/{id}/read': {
    patch: endpoint(
      'readNotification',
      'Mark a visible notification as read',
      'NotificationResponse',
      target,
    ),
  },
  '/api/v1/notification-devices/current': {
    put: endpoint(
      'bindNotificationDevice',
      'Bind a push token to the current installation session',
      undefined,
      [],
      'DeviceRegistrationInput',
    ),
    delete: endpoint(
      'revokeNotificationDevice',
      'Turn off push for the current installation session',
    ),
  },
};
