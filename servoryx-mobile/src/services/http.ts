import axios, { type AxiosRequestConfig } from 'axios';
import { z } from 'zod';
import { publicConfig } from '../config/publicConfig';

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
    readonly details: ReadonlyArray<{ path: string; code: string }> = [],
    readonly retryAfterMs?: number,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

const http = axios.create({
  baseURL: publicConfig.apiOrigin + '/api/v1',
  timeout: 12000,
  adapter: 'xhr',
});
const meta = z.object({
  requestId: z.uuid(),
  timestamp: z.iso.datetime({ precision: 3 }),
});
const errorEnvelope = z.object({
  error: z.object({
    code: z.string(),
    details: z
      .array(
        z.object({
          path: z.string().max(256),
          code: z.string().max(80),
        }),
      )
      .max(20)
      .optional()
      .catch(undefined),
  }),
});
export async function send<T>(
  schema: z.ZodType<T>,
  config: AxiosRequestConfig,
  token?: string,
): Promise<T> {
  if (publicConfig.error) throw new ApiError('CONFIGURATION');
  try {
    const response = await http.request<unknown>({
      ...config,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    if (response.status === 204) return schema.parse(undefined);
    return z
      .object({ success: z.literal(true), data: schema, meta })
      .parse(response.data).data as T;
  } catch (error) {
    if (axios.isCancel(error)) throw new ApiError('CANCELLED');
    if (axios.isAxiosError(error)) {
      if (!error.response) throw new ApiError('NETWORK');
      const result = errorEnvelope.safeParse(error.response.data);
      const seconds = Number(error.response.headers?.['retry-after']);
      throw new ApiError(
        result.success ? result.data.error.code : 'UNAVAILABLE',
        error.response.status,
        result.success ? result.data.error.details : undefined,
        Number.isFinite(seconds) && seconds > 0
          ? Math.min(seconds * 1000, 3600000)
          : undefined,
      );
    }
    throw new ApiError('INVALID_RESPONSE');
  }
}
