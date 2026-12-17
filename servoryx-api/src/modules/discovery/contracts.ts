import { createHash } from 'node:crypto';
import { z } from 'zod';
import { recordId } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import {
  cursorPage,
  decodeCursor,
  paginationSchema,
  type Cursor,
} from '../../shared/pagination';
import {
  businessTypes,
  normalizedKey,
  text,
} from '../../shared/persistence/values';
import type { Types } from 'mongoose';

export const companyParams = z.strictObject({ companyId: recordId });
export const businessParams = z.strictObject({ businessId: recordId });
export const branchParams = z.strictObject({ branchId: recordId });
export const serviceParams = branchParams.extend({ serviceId: recordId });
export const companyBranchQuery = paginationSchema.extend({
  businessType: z.enum(businessTypes).optional(),
  selectedBranchId: recordId.optional(),
});
export const branchServiceQuery = paginationSchema.extend({
  search: z.string().max(120).trim().toLowerCase().optional(),
});

const key = text(120).transform(normalizedKey).pipe(text(120));
const searchQuery = z.strictObject({
  businessType: z.enum(businessTypes),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .pipe(z.string().regex(/^[A-Z]{2}$/)),
  city: key.optional(),
  serviceArea: key.optional(),
  ...paginationSchema.shape,
});
export type LocationFilters = Pick<
  z.output<typeof searchQuery>,
  'businessType' | 'countryCode' | 'city' | 'serviceArea'
>;

const directoryTerm = text(160).transform(normalizedKey).pipe(text(160));
const directoryMatch = z.enum(['city', 'text']);
const directoryQuery = z
  .discriminatedUnion('mode', [
    paginationSchema
      .extend({
        mode: z.literal('feed'),
        seed: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/),
        businessType: z.enum(businessTypes).optional(),
      })
      .strict(),
    paginationSchema
      .extend({
        mode: z.literal('search'),
        q: directoryTerm,
        match: directoryMatch.optional(),
      })
      .strict(),
    paginationSchema
      .extend({
        mode: z.literal('markers'),
        q: directoryTerm,
        match: directoryMatch,
      })
      .strict(),
  ])
  .refine(input => input.mode !== 'search' || !input.cursor || input.match, {
    path: ['match'],
    message: 'Use the search match mode returned with the cursor.',
  });

export type DirectoryMatch = z.infer<typeof directoryMatch>;
export const parseDirectory = (input: unknown) => directoryQuery.parse(input);

export function scopedPage(
  input: z.output<typeof paginationSchema>,
  filters: readonly unknown[],
) {
  // The prefix binds the position to the normalized query or parent, without granting access.
  const prefix = createHash('sha256')
    .update(JSON.stringify(filters))
    .digest('base64url')
    .slice(0, 22);
  const { limit, cursor } = input;
  if (cursor && !cursor.startsWith(prefix))
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Use the cursor with the same filters and resource.',
    );
  return {
    prefix,
    limit,
    cursor:
      cursor === undefined
        ? undefined
        : decodeCursor(cursor.slice(prefix.length)),
  };
}
export type PublicPage = ReturnType<typeof scopedPage>;

export function parseSearch(input: unknown) {
  const { limit, cursor, ...filters } = searchQuery.parse(input);
  return {
    filters,
    page: scopedPage({ limit, cursor }, [
      'discovery',
      filters.businessType,
      filters.countryCode,
      filters.city,
      filters.serviceArea,
    ]),
  };
}

export function publicPageResult<
  T extends { _id: Types.ObjectId; createdAt: Date },
  D,
>(rows: T[], page: PublicPage, dto: (row: T) => D) {
  const result = cursorPage(
    rows,
    page.limit,
    row =>
      ({
        v: 1,
        id: String(row._id),
        createdAt: row.createdAt.toISOString(),
      } satisfies Cursor),
  );
  const next = result.page.nextCursor;
  return {
    items: result.items.map(dto),
    page: { ...result.page, nextCursor: next ? page.prefix + next : null },
  };
}
