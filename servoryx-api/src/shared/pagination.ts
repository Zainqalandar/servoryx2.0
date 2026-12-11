import { z } from 'zod';
import { AppError } from './errors';
import { utcDateSchema } from './contracts';

const cursorSchema = z.strictObject({
  v: z.literal(1),
  createdAt: utcDateSchema,
  id: z.string().regex(/^[a-f0-9]{24}$/),
});
export type Cursor = z.infer<typeof cursorSchema>;
const cursorToken = z
  .string()
  .max(256)
  .regex(/^[A-Za-z0-9_-]+$/);
export const paginationSchema = z.strictObject({
  limit: z
    .string()
    .regex(/^[1-9]\d{0,2}$/)
    .transform(Number)
    .pipe(z.number().max(100))
    .default(20),
  cursor: cursorToken.optional(),
});
/** Cursor is a position, never authorization. Always reapply tenant/filter predicates. */
export function encodeCursor(position: Cursor): string {
  return Buffer.from(JSON.stringify(cursorSchema.parse(position))).toString(
    'base64url',
  );
}
export function decodeCursor(token: string): Cursor {
  try {
    cursorToken.parse(token);
    const decoded = cursorSchema.parse(
      JSON.parse(Buffer.from(token, 'base64url').toString('utf8')),
    );
    if (encodeCursor(decoded) !== token) throw new Error('Noncanonical cursor');
    return decoded;
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Cursor is invalid.', [
      { path: 'cursor', code: 'invalid_cursor' },
    ]);
  }
}
export function parsePagination(input: unknown) {
  const { limit, cursor } = paginationSchema.parse(input);
  return {
    limit,
    cursor: cursor === undefined ? undefined : decodeCursor(cursor),
  };
}
export interface PageDto<T> {
  items: T[];
  page: { limit: number; hasMore: boolean; nextCursor: string | null };
}
/** Repository fetches limit + 1, ordered createdAt DESC, _id DESC. */
export function cursorPage<T>(
  rows: readonly T[],
  limit: number,
  position: (row: T) => Cursor,
): PageDto<T> {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100)
    throw new RangeError('Invalid page limit');
  const items = rows.slice(0, limit);
  const hasMore = rows.length > limit;
  const last = items.at(-1);
  return {
    items,
    page: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last !== undefined ? encodeCursor(position(last)) : null,
    },
  };
}
