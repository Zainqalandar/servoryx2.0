import mongoose from 'mongoose';
import { ZodError } from 'zod';

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_JSON'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'REQUEST_ABORTED'
  | 'URI_TOO_LONG'
  | 'CORS_ORIGIN_DENIED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'IDEMPOTENCY_CONFLICT'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'RATE_LIMITED'
  | 'DATABASE_UNAVAILABLE'
  | 'INVALID_MEDIA'
  | 'MEDIA_UNAVAILABLE'
  | 'NOT_READY'
  | 'SHUTTING_DOWN'
  | 'INVALID_CREDENTIALS'
  | 'CURRENT_PASSWORD_INCORRECT'
  | 'ACCESS_EXPIRED'
  | 'SESSION_INVALID'
  | 'REFRESH_REPLAY'
  | 'ACCOUNT_BLOCKED'
  | 'AUDIENCE_MISMATCH'
  | 'INTERNAL_ERROR';
export interface ErrorDetail {
  path: string;
  code: string;
}
export type ErrorStatus =
  | 400
  | 401
  | 403
  | 404
  | 409
  | 413
  | 414
  | 415
  | 429
  | 500
  | 503;
export class AppError extends Error {
  constructor(
    readonly status: ErrorStatus,
    readonly code: ErrorCode,
    message: string,
    readonly details?: ErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
  }
}
export function mapError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    // Do not echo unknown keys, input values or custom messages to the client.
    return new AppError(
      400,
      'VALIDATION_ERROR',
      'Request validation failed.',
      error.issues.slice(0, 20).map(issue => ({
        path:
          issue.code === 'unrecognized_keys'
            ? ''
            : issue.path
                .map(segment =>
                  typeof segment === 'number'
                    ? segment
                    : /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(String(segment))
                    ? segment
                    : '?',
                )
                .join('.'),
        code: issue.code,
      })),
    );
  }
  if (
    error instanceof mongoose.Error.ValidationError ||
    error instanceof mongoose.Error.CastError ||
    error instanceof mongoose.Error.StrictModeError
  )
    return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed.');
  if (error instanceof mongoose.Error.VersionError)
    return new AppError(
      409,
      'CONFLICT',
      'The record changed; reload before retrying.',
    );
  if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000)
    return new AppError(
      409,
      'CONFLICT',
      'A record with these unique fields already exists.',
    );
  if (
    error instanceof mongoose.Error.MongooseServerSelectionError ||
    error instanceof mongoose.mongo.MongoNetworkError ||
    error instanceof mongoose.mongo.MongoServerSelectionError ||
    error instanceof mongoose.mongo.MongoOperationTimeoutError
  )
    return new AppError(
      503,
      'DATABASE_UNAVAILABLE',
      'Database is temporarily unavailable.',
    );
  // body-parser errors can retain the raw body. Only inspect the type tag.
  const type =
    error && typeof error === 'object' && 'type' in error
      ? error.type
      : undefined;
  if (type === 'entity.too.large')
    return new AppError(
      413,
      'PAYLOAD_TOO_LARGE',
      'Request body exceeds the allowed size.',
    );
  if (type === 'entity.parse.failed')
    return new AppError(
      400,
      'INVALID_JSON',
      'Request body must be valid JSON.',
    );
  if (type === 'encoding.unsupported' || type === 'charset.unsupported')
    return new AppError(
      415,
      'UNSUPPORTED_MEDIA_TYPE',
      'Unsupported body encoding.',
    );
  if (type === 'request.aborted' || type === 'request.size.invalid')
    return new AppError(400, 'REQUEST_ABORTED', 'Request body was incomplete.');
  return new AppError(500, 'INTERNAL_ERROR', 'Internal server error.');
}
