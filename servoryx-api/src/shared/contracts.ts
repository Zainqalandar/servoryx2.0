import { z } from 'zod';
import type { Request } from 'express';
import type { ErrorCode, ErrorDetail } from './errors';

export const recordId = z.string().regex(/^[a-f0-9]{24}$/);

export const phoneNumber = z
  .string()
  .trim()
  .min(7)
  .max(40)
  .regex(/^\+?[0-9() .-]+$/)
  .transform(value => value.replace(/[() .-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{7,15}$/));

export const utcDateSchema = z.iso.datetime({ precision: 3 });
export function toUtcDate(date: Date): string {
  return utcDateSchema.parse(date.toISOString());
}
// Initial currency policy; extend deliberately with currency-specific precision.
export const moneySchema = z.strictObject({
  amount: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/),
  currencyCode: z.enum(['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR']),
});
export type MoneyDto = z.infer<typeof moneySchema>;
export interface ResponseMeta {
  requestId: string;
  timestamp: string;
}
export interface SuccessDto<T> {
  success: true;
  data: T;
  meta: ResponseMeta;
}
export interface ErrorDto {
  success: false;
  error: { code: ErrorCode; message: string; details?: ErrorDetail[] };
  meta: ResponseMeta;
}
export function responseMeta(request: Pick<Request, 'id'>): ResponseMeta {
  return { requestId: String(request.id), timestamp: toUtcDate(new Date()) };
}
export function success<T>(
  request: Pick<Request, 'id'>,
  data: T,
): SuccessDto<T> {
  return { success: true, data, meta: responseMeta(request) };
}
