import { isIP } from 'node:net';
import { z } from 'zod';
import mongoose from 'mongoose';

export const localMongoUri = 'mongodb://127.0.0.1:27017/servoryx_local';
const integer = (fallback: number, min: number, max: number) =>
  z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max))
    .default(fallback);
function isOrigin(value: string): boolean {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
}
function isNetwork(value: string): boolean {
  const [address = '', prefix, ...extra] = value.split('/');
  const family = isIP(address);
  return (
    family !== 0 &&
    extra.length === 0 &&
    (prefix === undefined ||
      (/^\d+$/.test(prefix) &&
        Number(prefix) > 0 &&
        Number(prefix) <= (family === 4 ? 32 : 128)))
  );
}
const list = (validate: (value: string) => boolean) =>
  z
    .string()
    .default('')
    .transform(value =>
      value === '' ? [] : value.split(',').map(item => item.trim()),
    )
    .refine(values => values.every(validate));
function isMongoUri(value: string): boolean {
  try {
    new mongoose.mongo.MongoClient(value);
    return true;
  } catch {
    return false;
  }
}
const environmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    PORT: integer(3000, 1, 65535),
    HOST: z
      .string()
      .refine(value => isIP(value) !== 0)
      .default('0.0.0.0'),
    MONGODB_URI: z
      .string()
      .min(1)
      .max(4096)
      .regex(/^mongodb(?:\+srv)?:\/\/\S+$/)
      .refine(isMongoUri)
      .default(localMongoUri),
    CORS_ORIGINS: list(isOrigin),
    APP_LINK_ORIGIN: z
      .string()
      .regex(/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)+$/)
      .optional(),
    NOTIFICATION_WORKER_MODE: z
      .enum(['embedded', 'external'])
      .default('embedded'),
    TRUST_PROXY: list(isNetwork),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    JSON_BODY_LIMIT_BYTES: integer(65536, 1024, 1048576),
    RATE_LIMIT_WINDOW_MS: integer(60000, 1000, 3600000),
    RATE_LIMIT_MAX: integer(120, 1, 100000),
    AUTH_JWT_SECRET: z
      .string()
      .regex(/^[a-f0-9]{64}$/i)
      .optional(),
    AUTH_JWT_ISSUER: z.string().min(1).max(120).default('servoryx-api'),
    AUTH_JWT_AUDIENCE: z.string().min(1).max(120).default('servoryx-mobile'),
    AUTH_ACCESS_TTL_SECONDS: integer(300, 1, 900),
    AUTH_REFRESH_TTL_SECONDS: integer(2592000, 1, 7776000),
    CLOUDINARY_CLOUD_NAME: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,80}$/)
      .optional(),
    CLOUDINARY_API_KEY: z
      .string()
      .regex(/^\d{6,30}$/)
      .optional(),
    CLOUDINARY_API_SECRET: z.string().min(12).max(256).optional(),
    DEMO_MEDIA_DIRECTORY: z.string().min(1).max(4096).optional(),
    FCM_PROJECT_ID: z.preprocess(
      value => (value === '' ? undefined : value),
      z
        .string()
        .regex(/^[a-z][a-z0-9-]{4,62}$/)
        .optional(),
    ),
    SHUTDOWN_TIMEOUT_MS: integer(10000, 100, 60000),
  })
  .superRefine((value, context) => {
    const providerFields = [
      'CLOUDINARY_CLOUD_NAME',
      'CLOUDINARY_API_KEY',
      'CLOUDINARY_API_SECRET',
    ] as const;
    if (providerFields.some(field => value[field]))
      for (const field of providerFields) {
        if (!value[field])
          context.addIssue({
            code: 'custom',
            path: [field],
            message: 'Complete Cloudinary configuration required.',
          });
      }
    if (value.NODE_ENV === 'production' && !value.AUTH_JWT_SECRET)
      context.addIssue({
        code: 'custom',
        path: ['AUTH_JWT_SECRET'],
        message: 'Production signing secret required.',
      });
    if (value.NODE_ENV === 'production' && value.MONGODB_URI === localMongoUri)
      context.addIssue({
        code: 'custom',
        path: ['MONGODB_URI'],
        message: 'Explicit production URI required.',
      });
  });
export type Environment = z.infer<typeof environmentSchema>;
export class ConfigurationError extends Error {
  constructor(readonly fields: string[]) {
    // Never retain Zod input/issues: a failed value may contain credentials.
    super(`Invalid configuration fields: ${fields.join(', ')}`);
    this.name = 'ConfigurationError';
  }
}
/** Pure: server.ts alone loads dotenv and supplies process.env. */
export function parseEnvironment(
  input: Record<string, string | undefined>,
): Environment {
  const result = environmentSchema.safeParse(input);
  if (!result.success)
    throw new ConfigurationError([
      ...new Set(result.error.issues.map(issue => String(issue.path[0]))),
    ]);
  return result.data;
}
