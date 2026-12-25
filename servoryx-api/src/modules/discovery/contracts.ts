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
import { exploreCity, resolveExploreCity } from './exploreCities';

export const exploreSeed = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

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
        seed: exploreSeed,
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

const exploreCityKey = z
  .string()
  .max(120)
  .transform(value => normalizedKey(value).replaceAll(' ', '-'))
  .refine(value => !!exploreCity(value), 'Choose a supported Pakistani city.');
const exploreTerm = z.string().trim().max(120).transform(normalizedKey);
export const exploreCitiesQuery = z.strictObject({ q: exploreTerm.default('') });
export const exploreAreasQuery = exploreCitiesQuery.extend({
  cityKey: exploreCityKey,
});
export const branchCoverageQuery = exploreCitiesQuery.extend({
  cityKey: z.string().max(120).transform((value, context) => {
    const city = resolveExploreCity(normalizedKey(value).replaceAll(' ', '-'));
    if (city) return city;
    context.addIssue({ code: 'custom', message: 'Choose a supported Pakistani city.' });
    return z.NEVER;
  }),
});
const exploreListingQuery = paginationSchema.extend({
  cityKey: exploreCityKey,
  areaKey: key.optional(),
  businessType: z.enum(businessTypes).optional(),
  limit: z
    .string()
    .regex(/^[1-9]\d?$/)
    .transform(Number)
    .pipe(z.number().max(30))
    .optional(),
});
export const exploreFeedQuery = exploreListingQuery
  .extend({
    cityKey: exploreCityKey.optional(),
    seed: exploreSeed,
    q: directoryTerm.optional(),
    issue: z.enum(['leaks', 'sockets', 'drains', 'lighting']).optional(),
  })
  .refine(input => !input.areaKey || input.cityKey, {
    path: ['areaKey'],
    message: 'Choose a city before choosing an area.',
  });
const anchorLength = 13;

export function parseExploreListing(
  input: unknown,
  stream: 'branches' | 'services',
) {
  const { cityKey, areaKey, businessType, cursor, limit } =
    exploreListingQuery.parse(input);
  const size = limit ?? (stream === 'services' ? 12 : 20);
  const now = Date.now();
  const stamp =
    cursor?.slice(0, anchorLength) ?? now.toString(36).padStart(anchorLength, '0');
  const time = Number.parseInt(stamp, 36);
  if (!/^[0-9a-z]{13}$/.test(stamp) || !Number.isSafeInteger(time) || time > now)
    throw new AppError(400, 'VALIDATION_ERROR', 'Cursor is invalid.');
  return {
    filters: { cityKeys: exploreCity(cityKey)!.branchKeys, areaKey, businessType },
    anchor: new Date(time),
    stamp,
    page: scopedPage(
      { limit: size, cursor: cursor?.slice(anchorLength) },
      ['explore', stream, cityKey, areaKey, businessType, stamp],
    ),
  };
}

export function scopedPage(
  input: z.output<typeof paginationSchema>,
  filters: readonly unknown[],
) {
  // The prefix binds the position to the normalized query or parent, without granting access.
  const prefix = discoveryCursorScope(filters);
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
export function discoveryCursorScope(filters: readonly unknown[]) {
  return createHash('sha256')
    .update(JSON.stringify(filters))
    .digest('base64url')
    .slice(0, 22);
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
