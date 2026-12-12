import cors from 'cors';
import express, {
  Router,
  type ErrorRequestHandler,
  type RequestHandler,
} from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import { z } from 'zod';
import type { Logger } from 'pino';
import type { Environment } from './configs/environment';
import type { DatabaseStatus } from './configs/database';
import { openApiDocument } from './configs/openapi';
import { AppError, mapError, type ErrorDetail } from './shared/errors';
import { responseMeta, success, type ErrorDto } from './shared/contracts';
import { requestLogging } from './shared/logger';

export interface AppServices {
  logger: Logger;
  databaseStatus(): Promise<DatabaseStatus>;
  isDraining(): boolean;
}

/** Constructs middleware only. No dotenv, DB connection, process handlers or listener. */
export function createApp(
  config: Environment,
  services: AppServices,
  v1Routes = Router(),
) {
  const app = express();
  app.disable('x-powered-by');
  app.disable('etag');
  app.set('query parser', 'simple');
  app.set(
    'trust proxy',
    config.TRUST_PROXY.length ? config.TRUST_PROXY : false,
  );
  app.use(requestLogging(services.logger));
  app.use(
    helmet({
      strictTransportSecurity:
        config.NODE_ENV === 'production' ? { maxAge: 31536000 } : false,
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: config.NODE_ENV === 'production' ? [] : null,
        },
      },
    }),
  );
  app.use((_request, response, next) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.CORS_ORIGINS.includes(origin))
          callback(null, true);
        else
          callback(
            new AppError(403, 'CORS_ORIGIN_DENIED', 'Origin is not allowed.'),
          );
      },
      credentials: false,
      methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-ID',
        'Idempotency-Key',
      ],
      exposedHeaders: [
        'X-Request-ID',
        'RateLimit',
        'RateLimit-Policy',
        'Retry-After',
      ],
      maxAge: 600,
    }),
  );
  app.use((request, _response, next) => {
    if (Buffer.byteLength(request.originalUrl) > 4096)
      return next(
        new AppError(
          414,
          'URI_TOO_LONG',
          'Request URL exceeds the allowed size.',
        ),
      );
    if (services.isDraining() && request.path !== '/api/v1/health')
      return next(
        new AppError(503, 'SHUTTING_DOWN', 'Server is shutting down.'),
      );
    next();
  });
  // Probes bypass the application budget; auth/write limits belong to their phases.
  app.use(
    '/api',
    rateLimit({
      windowMs: config.RATE_LIMIT_WINDOW_MS,
      limit: config.RATE_LIMIT_MAX,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      skip: request =>
        (request.method === 'GET' || request.method === 'HEAD') &&
        ['/v1/health', '/v1/ready'].includes(request.path),
      handler: (_request, _response, next) =>
        next(
          new AppError(
            429,
            'RATE_LIMITED',
            'Too many requests. Try again later.',
          ),
        ),
      logger: {
        warn: () =>
          services.logger.warn(
            { event: 'rate_limit_configuration' },
            'Rate limiter configuration warning',
          ),
        error: () =>
          services.logger.error(
            { event: 'rate_limit_configuration' },
            'Rate limiter configuration error',
          ),
      },
    }),
  );
  app.use((request, _response, next) => {
    const hasBody =
      request.headers['transfer-encoding'] !== undefined ||
      Number(request.headers['content-length'] ?? 0) > 0;
    const isMediaUpload =
      request.method === 'POST' &&
      request.path.toLowerCase().replace(/\/$/, '') === '/api/v1/media' &&
      request.is('multipart/form-data');
    if (
      hasBody &&
      !isMediaUpload &&
      !request.is(['application/json', 'application/*+json'])
    )
      return next(
        new AppError(
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Request body must use application/json.',
        ),
      );
    next();
  });
  app.use(
    express.json({
      limit: config.JSON_BODY_LIMIT_BYTES,
      strict: true,
      inflate: false,
      type: ['application/json', 'application/*+json'],
    }),
  );

  // Swagger needs inline scripts/styles. Relax CSP only for its UI path.
  app.use('/api-docs', (_request, response, next) => {
    response.removeHeader('Content-Security-Policy');
    next();
  });
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));
  app.get('/api-docs.json', (_request, response) => {
    response.json(openApiDocument);
  });
  app.get('/api/test', (_request, response) => {
    response.json({ success: true, message: 'Servoryx local API is working.' });
  });

  const probes = Router();
  const validateProbe: RequestHandler = (request, _response, next) => {
    z.strictObject({}).parse(request.query);
    if (request.body !== undefined) z.strictObject({}).parse(request.body);
    next();
  };
  probes.get('/health', validateProbe, (request, response) => {
    response.json(success(request, { status: 'alive' }));
  });
  probes.get('/ready', validateProbe, async (request, response) => {
    const status = await services.databaseStatus();
    const details: ErrorDetail[] = [];
    if (!status.connected)
      details.push({ path: 'database', code: 'DATABASE_UNAVAILABLE' });
    else if (!status.transactions)
      details.push({ path: 'transactions', code: 'TRANSACTIONS_REQUIRED' });
    if (details.length)
      throw new AppError(
        503,
        'NOT_READY',
        'Required database capabilities are unavailable.',
        details,
      );
    if (services.isDraining())
      throw new AppError(503, 'SHUTTING_DOWN', 'Server is shutting down.');
    response.json(
      success(request, {
        status: 'ready',
        checks: { database: 'up', transactions: 'supported' },
      }),
    );
  });
  app.use('/api/v1', probes, v1Routes);
  app.use((_request, _response, next) =>
    next(new AppError(404, 'NOT_FOUND', 'Route not found.')),
  );
  const errorHandler: ErrorRequestHandler = (
    error: unknown,
    request,
    response,
    _next,
  ) => {
    const mapped = mapError(error);
    // Give pino-http the public classification, never the original private exception.
    response.err = mapped;
    request.log[mapped.status >= 500 ? 'error' : 'warn'](
      { errorCode: mapped.code, statusCode: mapped.status },
      'Request rejected',
    );
    // Never pass private error text to Express's default handler after a partial response.
    if (response.headersSent) {
      response.destroy();
      return;
    }
    if (mapped.status === 503) response.setHeader('Retry-After', '5');
    if (mapped.status === 429 && !response.hasHeader('Retry-After'))
      response.setHeader('Retry-After', '1');
    response.status(mapped.status).json({
      success: false,
      error: {
        code: mapped.code,
        message: mapped.message,
        ...(mapped.details ? { details: mapped.details } : {}),
      },
      meta: responseMeta(request),
    } satisfies ErrorDto);
  };
  app.use(errorHandler);
  return app;
}
