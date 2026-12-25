import { z } from 'zod';
import { ApiError, send } from '../../services/http';

const id = z.string().regex(/^[a-f0-9]{24}$/);
export const businessType = z.enum(['PLUMBING', 'ELECTRICAL']);
export type BusinessType = z.infer<typeof businessType>;
const currency = z.enum(['PKR', 'USD', 'GBP', 'EUR', 'AED', 'SAR']);
const money = z.object({
  amount: z.string().regex(/^(0|[1-9]\d{0,11})\.\d{2}$/),
  currencyCode: currency,
});
const image = z.object({
  assetId: z.string().regex(/^[A-Za-z0-9_-]{1,200}$/),
  resourceType: z.literal('image'),
  visibility: z.literal('PUBLIC'),
});
export const rating = z.object({
  average: z.number().min(1).max(5).nullable(),
  count: z.number().int().nonnegative(),
});
const phone = z
  .string()
  .regex(/^\+?\d{7,15}$/)
  .nullable();
const companySummary = z.object({
  id,
  name: z.string(),
  verified: z.literal(true),
  logo: image.nullable(),
});
const businessSummary = z.object({ id, name: z.string(), type: businessType });
const priceSummary = z.object({
  serviceId: id,
  branchServiceId: id,
  name: z.string(),
  effectivePrice: money,
  priceSource: z.enum(['BASE', 'OVERRIDE']),
});
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const branch = z.object({
  id,
  name: z.string(),
  address: z.string(),
  contactPhone: phone,
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  city: z.string(),
  serviceAreas: z.array(z.string()),
  location: coordinates,
  timezone: z.string(),
  priceCurrencyCode: currency,
  workingHours: z
    .array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        intervals: z.array(
          z.object({ open: clock, close: clock, overnight: z.boolean() }),
        ),
      }),
    )
    .length(7),
  company: companySummary,
  business: businessSummary,
  rating,
  servicePreview: priceSummary,
});
const company = companySummary.extend({
  description: z.string(),
  cover: image.nullable(),
  address: z.string(),
  contactPhone: phone,
  contactEmail: z.email().nullable(),
  employeeCount: z.number().int().min(0),
  businesses: z.array(businessSummary),
  rating,
});
const business = businessSummary.extend({
  description: z.string(),
  company: companySummary,
  rating,
});
const service = priceSummary.extend({
  companyId: id,
  businessId: id,
  branchId: id,
  description: z.string(),
  image: image.nullable(),
});

export type PublicBranch = z.infer<typeof branch>;
export type PublicCompany = z.infer<typeof company>;
export type PublicService = z.infer<typeof service>;
export type Money = z.infer<typeof money>;
export type Rating = z.infer<typeof rating>;

export type Page<T> = {
  items: T[];
  page: { nextCursor: string | null; hasMore: boolean; limit: number };
};
function pageSchema<T>(item: z.ZodType<T>) {
  return z.object({
    items: z.array(item).max(100),
    page: z.object({
      nextCursor: z
        .string()
        .regex(/^[A-Za-z0-9_-]{1,256}$/)
        .nullable(),
      limit: z.number().int().min(1).max(100),
      hasMore: z.boolean(),
    }),
  });
}
const branches = pageSchema(branch);
const directoryBranch = branch
  .pick({
    id: true,
    name: true,
    address: true,
    city: true,
    company: true,
    business: true,
    rating: true,
    servicePreview: true,
  })
  .extend({ location: coordinates.nullable() });
const directoryMarker = z.object({
  id,
  name: z.string(),
  city: z.string(),
  companyId: id,
  companyName: z.string(),
  businessType,
  location: coordinates,
});
const searchMatch = z.enum(['city', 'text']);
const directoryCards = pageSchema(directoryBranch);
const directorySearch = directoryCards.extend({
  match: searchMatch,
  city: z.string().nullable(),
});
const directoryMarkers = pageSchema(directoryMarker);
export type DirectoryBranch = z.infer<typeof directoryBranch>;
export type DirectoryMarker = z.infer<typeof directoryMarker>;
export type DirectoryMatch = z.infer<typeof searchMatch>;
const locationOption = z.object({
  key: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
});
const cityOption = locationOption.extend({
  region: z.string().min(1).max(120),
  center: coordinates.nullish(),
});
export const exploreLocation = z.object({
  city: cityOption,
  area: locationOption.optional(),
});
export type ExploreLocation = z.infer<typeof exploreLocation>;
export type CityOption = z.infer<typeof cityOption>;
export type AreaOption = z.infer<typeof locationOption>;
export type ExploreIssue = 'leaks' | 'sockets' | 'drains' | 'lighting';
export type ExploreFeedFilters = {
  seed: string;
  cityKey?: string;
  areaKey?: string;
  businessType?: BusinessType;
};
export type ServiceFilters = ExploreFeedFilters & {
  q?: string;
  issue?: ExploreIssue;
};
const cityBranch = directoryBranch.omit({ location: true, servicePreview: true });
const cityService = service.extend({
  company: companySummary,
  business: businessSummary,
  branchName: z.string(),
  branchRating: rating.optional(),
  city: z.string(),
  createdAt: z.iso.datetime(),
});
const cityResults = z.object({ items: z.array(cityOption).max(20), truncated: z.boolean() });
const areaResults = z.object({ items: z.array(locationOption).max(30), truncated: z.boolean() });
const cityBranchPage = pageSchema(cityBranch);
const cityServicePage = pageSchema(cityService);
export type CityBranch = z.infer<typeof cityBranch>;
export type CityService = z.infer<typeof cityService>;
const services = pageSchema(service);
const companyBranch = branch
  .pick({
    id: true,
    name: true,
    city: true,
    countryCode: true,
    location: true,
    business: true,
  })
  .extend({ serviceCount: z.number().int().positive() });
export type CompanyBranch = z.infer<typeof companyBranch>;
const count = z.number().int().nonnegative();
const companyBranches = pageSchema(companyBranch).extend({
  selected: companyBranch.nullable(),
  summary: z.object({
    total: count,
    cities: count,
    electrical: count,
    plumbing: count,
  }),
});
const publicPath = '/public/';
const directoryPath = publicPath + 'branch-directory';
const branchPath = (branchId: string) =>
  publicPath + 'branches/' + id.parse(branchId);
const businessPath = (businessId: string) =>
  publicPath + 'businesses/' + id.parse(businessId);
const companyPath = (companyId: string) =>
  publicPath + 'companies/' + id.parse(companyId);
const exploreAreas = (cityKey: string, q: string, signal: AbortSignal) =>
  send(areaResults, { url: '/public/explore/areas', params: { cityKey, q }, signal });

export const discoveryApi = {
  cities: (q: string, signal: AbortSignal) =>
    send(cityResults, { url: '/public/explore/cities', params: { q }, signal }),
  areas: exploreAreas,
  async branchCoverageAreas(cityKey: string, q: string, signal: AbortSignal) {
    try {
      const results = await send(areaResults, {
        url: '/public/branch-coverage-areas', params: { cityKey, q }, signal,
      });
      return { ...results, source: 'directory' as const };
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 404 || error.code !== 'NOT_FOUND' || signal.aborted) {
        throw error;
      }
      const results = await exploreAreas(cityKey, q, signal);
      return { ...results, source: 'published' as const };
    }
  },
  exploreBranches: ({ seed, ...filters }: ExploreFeedFilters, limit: number, cursor: string | null, signal: AbortSignal) =>
    send(cityBranchPage, {
      url: filters.cityKey ? '/public/explore/branches' : '/public/explore/feed/branches',
      params: { ...filters, seed: filters.cityKey ? undefined : seed, limit, cursor },
      signal,
    }),
  exploreServices: (filters: ServiceFilters, cursor: string | null, signal: AbortSignal) =>
    send(cityServicePage, {
      url: '/public/explore/feed/services',
      params: { ...filters, cursor },
      signal,
    }),
  directorySearch: (
    q: string,
    next: { cursor: string; match: DirectoryMatch } | null,
    signal: AbortSignal,
  ) =>
    send(directorySearch, {
      url: directoryPath,
      signal,
      params: { mode: 'search', q, ...next },
    }),
  directoryMarkers: (
    q: string,
    match: DirectoryMatch,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    send(directoryMarkers, {
      url: directoryPath,
      signal,
      params: { mode: 'markers', q, match, cursor, limit: 100 },
    }),
  company: (companyId: string, signal: AbortSignal) =>
    send(company, {
      url: companyPath(companyId),
      signal,
    }),
  companyBranches: (
    companyId: string,
    filters: { businessType?: BusinessType; selectedBranchId?: string },
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    send(companyBranches, {
      url: companyPath(companyId) + '/branches',
      signal,
      params: { ...filters, ...(cursor ? { cursor } : {}) },
    }),
  business: (businessId: string, signal: AbortSignal) =>
    send(business, { url: businessPath(businessId), signal }),
  businessBranches: (
    businessId: string,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    send(branches, {
      url: businessPath(businessId) + '/branches',
      signal,
      params: { cursor },
    }),
  branch: (branchId: string, signal: AbortSignal) =>
    send(branch, { url: branchPath(branchId), signal }),
  branchServices: (
    branchId: string,
    cursor: string | null,
    signal: AbortSignal,
    search?: string,
  ) =>
    send(services, {
      url: branchPath(branchId) + '/services',
      signal,
      params: { cursor, ...(search ? { search } : {}) },
    }),
  service: (branchId: string, serviceId: string, signal: AbortSignal) =>
    send(service, {
      url: branchPath(branchId) + '/services/' + id.parse(serviceId),
      signal,
    }),
};
