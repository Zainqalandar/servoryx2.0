import pino, { type DestinationStream } from 'pino';
import pinoHttp from 'pino-http';
import { randomUUID } from 'node:crypto';
import type { Environment } from '../configs/environment';
import { mapError } from './errors';

export function createLogger(
  config: Pick<Environment, 'LOG_LEVEL' | 'NODE_ENV'>,
  destination?: DestinationStream,
) {
  const options: pino.LoggerOptions = {
    level: config.LOG_LEVEL,
    base: { service: 'servoryx-api', environment: config.NODE_ENV },
    timestamp: pino.stdTimeFunctions.isoTime,
    // Defense in depth: callers must still log approved metadata only.
    redact: {
      paths: [
        'password',
        'currentPassword',
        'newPassword',
        'credentialHash',
        'passwordHash',
        'token',
        'accessToken',
        'refreshToken',
        'inviteToken',
        'invitationLink',
        'authorization',
        'cookie',
        'body',
        'headers',
        '*.password',
        '*.currentPassword',
        '*.newPassword',
        '*.credentialHash',
        '*.passwordHash',
        '*.token',
        '*.accessToken',
        '*.refreshToken',
        '*.inviteToken',
        '*.invitationLink',
        '*.authorization',
        '*.cookie',
        '*.body',
        '*.headers',
      ],
      remove: true,
    },
    serializers: { err: error => ({ code: mapError(error).code }) },
  };
  return destination ? pino(options, destination) : pino(options);
}
export function requestLogging(logger: pino.Logger) {
  return pinoHttp({
    logger,
    genReqId(request, response) {
      const candidate = request.headers['x-request-id'];
      const id =
        typeof candidate === 'string' &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          candidate,
        )
          ? candidate
          : randomUUID();
      response.setHeader('X-Request-ID', id);
      return id;
    },
    wrapSerializers: false,
    // URL/path/query, headers, IP, bodies and Error.message/stack may contain private data.
    serializers: {
      req: request => ({ id: request.id, method: request.method }),
      res: response => ({ statusCode: response.statusCode }),
      err: error => ({ code: mapError(error).code }),
    },
    quietReqLogger: true,
    customLogLevel: (_request, response, error) =>
      response.statusCode >= 500
        ? 'error'
        : response.statusCode >= 400
        ? 'warn'
        : error
        ? 'error'
        : 'info',
    customSuccessMessage: () => 'HTTP request completed',
    customErrorMessage: () => 'HTTP request failed',
  });
}
