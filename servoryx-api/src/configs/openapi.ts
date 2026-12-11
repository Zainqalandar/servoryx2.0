export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Servoryx API',
    version: '1.0.0',
    description: 'Local development API for Servoryx.',
  },
  servers: [{ url: '/', description: 'Current server' }],
  tags: [{ name: 'Test', description: 'API status check' }],
  paths: {
    '/api/test': {
      get: {
        tags: ['Test'],
        summary: 'Check that the API is running',
        operationId: 'testApi',
        responses: {
          '200': {
            description: 'The API is running.',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TestResponse' },
                example: { success: true, message: 'Servoryx local API is working.' },
              },
            },
          },
        },
      },
    },
  },
  components: {
    schemas: {
      TestResponse: {
        type: 'object',
        required: ['success', 'message'],
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Servoryx local API is working.' },
        },
      },
    },
  },
} as const;
