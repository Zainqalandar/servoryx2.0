import { z } from 'zod';
import { mediaReferenceSchema } from '../media/mediaApi';

export const recordId = z.string().regex(/^[a-f0-9]{24}$/);
const utc = z.iso.datetime({ precision: 3 });
export const verificationStatus = z.enum([
  'DRAFT',
  'PENDING_REVIEW',
  'CORRECTION_REQUIRED',
  'REJECTED',
  'VERIFIED',
]);
const profile = z.object({
  name: z.string(),
  description: z.string(),
  address: z.string(),
  contactPhone: z.string(),
  contactEmail: z.string(),
  employeeCount: z.number().int().min(0).max(1000000),
});
export const company = profile.extend({
  id: recordId,
  logo: mediaReferenceSchema.nullable(),
  cover: mediaReferenceSchema.nullable(),
  active: z.boolean(),
  verificationStatus,
  discoverable: z.boolean(),
  updatedAt: utc,
});
export const revision = z.object({
  id: recordId,
  companyId: recordId,
  companyName: z.string().nullable(),
  revision: z.number().int().positive().nullable(),
  status: z.enum([
    'PENDING_REVIEW',
    'APPROVED',
    'CORRECTION_REQUIRED',
    'REJECTED',
  ]),
  submittedAt: utc,
  documentCount: z.number().int().nonnegative(),
});
export const revisionDetail = revision.extend({
  previousSubmissionId: recordId.nullable(),
  profile: profile.nullable(),
  documents: z.array(mediaReferenceSchema),
  reviewedAt: utc.nullable(),
  decisionNote: z.string().nullable(),
});
const identity = z.object({ id: recordId, createdAt: utc, updatedAt: utc });
export const businessType = z.enum(['PLUMBING', 'ELECTRICAL']);
export const business = identity.extend({
  companyId: recordId,
  name: z.string(),
  description: z.string(),
  type: businessType,
  active: z.boolean(),
});
export const currency = z.enum(['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR']);
export const money = z.object({
  amount: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/),
  currencyCode: currency,
});
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const hours = z
  .array(
    z.object({
      weekday: z.number().int().min(0).max(6),
      intervals: z
        .array(z.object({ open: clock, close: clock, overnight: z.boolean() }))
        .max(3),
    }),
  )
  .length(7);
export const branch = identity.extend({
  businessId: recordId,
  name: z.string(),
  address: z.string(),
  contactPhone: z.string(),
  countryCode: z.string(),
  city: z.string(),
  serviceAreas: z.array(z.string()),
  location: z.object({
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180),
  }),
  timezone: z.string(),
  priceCurrencyCode: currency,
  active: z.boolean(),
  workingHours: hours,
});
export const service = identity.extend({
  businessId: recordId,
  name: z.string(),
  description: z.string(),
  categoryId: recordId.nullable(),
  image: mediaReferenceSchema,
  basePrice: money,
  active: z.boolean(),
});
export const category = z.object({
  id: recordId,
  name: z.string(),
  businessType,
});
export const offering = identity.extend({
  branchId: recordId,
  serviceId: recordId,
  serviceName: z.string(),
  enabled: z.boolean(),
  available: z.boolean(),
  priceCurrencyCode: currency,
  basePrice: money,
  overridePrice: money.nullable(),
  effectivePrice: money.nullable(),
  priceSource: z.enum(['BASE', 'OVERRIDE']).nullable(),
});

export function pageSchema<T>(item: z.ZodType<T>) {
  return z.object({
    items: z.array(item).max(100),
    page: z.object({
      nextCursor: z.string().max(256).nullable(),
      limit: z.number().int().min(1).max(100),
      hasMore: z.boolean(),
    }),
  });
}
export type Company = z.infer<typeof company>;
export type Revision = z.infer<typeof revision>;
export type RevisionDetail = z.infer<typeof revisionDetail>;
export type Business = z.infer<typeof business>;
export type BusinessType = z.infer<typeof businessType>;
export type Branch = z.infer<typeof branch>;
export type Service = z.infer<typeof service>;
export type Category = z.infer<typeof category>;
export type Offering = z.infer<typeof offering>;
export type Currency = z.infer<typeof currency>;
export type Money = z.infer<typeof money>;

export type ProfileInput = z.infer<typeof profile> & {
  logoAssetId?: string | null;
  coverAssetId?: string | null;
};
export type SubmissionInput = {
  requestKey: string;
  previousSubmissionId?: string;
  documentAssetIds: string[];
};
export type BusinessInput = Pick<Business, 'name' | 'description' | 'type'>;
export type BranchInput = Pick<
  Branch,
  | 'name'
  | 'address'
  | 'contactPhone'
  | 'city'
  | 'serviceAreas'
  | 'location'
  | 'timezone'
  | 'workingHours'
>;
export type ServiceInput = Pick<
  Service,
  'name' | 'description' | 'basePrice' | 'categoryId'
> & { imageAssetId?: string };
export type OfferingInput = { enabled: boolean; overridePrice?: Money | null };
