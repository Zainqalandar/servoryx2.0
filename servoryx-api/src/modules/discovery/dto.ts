import type { Types } from 'mongoose';
import { z } from 'zod';
import type { Records } from '../../shared/persistence/models';
import { phoneNumber } from '../../shared/contracts';
import { email } from '../auth/contracts';
import {
  moneyDto,
  publicImage,
  type MediaRef,
  type Money,
} from '../../shared/persistence/values';

type Identified = { _id: Types.ObjectId };
export type CompanySummary = Identified &
  Pick<Records['companies'], 'name' | 'logo'>;
export type BusinessSummary = Identified &
  Pick<Records['businesses'], 'name' | 'type'>;
type Rating = { count: number; average: number }[];
type Rated = { rating: Rating };
export type CompanyProfile = CompanySummary &
  Rated &
  Pick<
    Records['companies'],
    | 'description'
    | 'cover'
    | 'address'
    | 'contactPhone'
    | 'contactEmail'
    | 'employeeCount'
  > & { businesses: BusinessSummary[] };
export type BusinessProfile = BusinessSummary &
  Rated &
  Pick<Records['businesses'], 'description'> & { company: CompanySummary };
export type PublicOffering = Identified & {
  createdAt: Date;
  serviceId: Types.ObjectId;
  effectivePrice: Money;
  priceSource: 'BASE' | 'OVERRIDE';
  service: Pick<Records['services'], 'name' | 'description' | 'image'>;
};
export type BranchContext = Identified &
  Pick<Records['branches'], 'companyId' | 'businessId'>;
export type CompanyBranch = Identified &
  Pick<
    Records['branches'],
    'createdAt' | 'name' | 'city' | 'countryCode' | 'location'
  > & {
    business: BusinessSummary;
    serviceCount: number;
  };
export type BranchProfile = BranchContext &
  Rated &
  Pick<
    Records['branches'],
    | 'createdAt'
    | 'name'
    | 'address'
    | 'contactPhone'
    | 'countryCode'
    | 'city'
    | 'serviceAreas'
    | 'location'
    | 'timezone'
    | 'workingHours'
    | 'priceCurrencyCode'
  > & {
    company: CompanySummary;
    business: BusinessSummary;
    preview: PublicOffering[];
  };

export function publicMedia(value: MediaRef | undefined) {
  if (!value) return null;
  return (
    publicImage.safeParse({
      assetId: value.assetId,
      resourceType: value.resourceType,
      visibility: value.visibility,
    }).data ?? null
  );
}
export function publicRating(row: Rated) {
  const rating = row.rating[0];
  return rating
    ? { average: Math.round(rating.average * 10) / 10, count: rating.count }
    : { average: null, count: 0 };
}
function companySummary(row: CompanySummary) {
  return {
    id: String(row._id),
    name: row.name,
    verified: true as const,
    logo: publicMedia(row.logo),
  };
}
function businessSummary(row: BusinessSummary) {
  return { id: String(row._id), name: row.name, type: row.type };
}
export function companyBranchDto(row: CompanyBranch) {
  return {
    id: String(row._id),
    name: row.name,
    city: row.city,
    countryCode: row.countryCode,
    location: {
      latitude: row.location.latitude,
      longitude: row.location.longitude,
    },
    business: businessSummary(row.business),
    serviceCount: row.serviceCount,
  };
}
export function companyDto(row: CompanyProfile) {
  return {
    ...companySummary(row),
    description: row.description,
    cover: publicMedia(row.cover),
    address: row.address,
    contactPhone: phoneNumber.safeParse(row.contactPhone).data ?? null,
    contactEmail: email.safeParse(row.contactEmail).data ?? null,
    employeeCount: row.employeeCount,
    businesses: row.businesses.map(businessSummary),
    rating: publicRating(row),
  };
}
export function businessDto(row: BusinessProfile) {
  return {
    ...businessSummary(row),
    company: companySummary(row.company),
    description: row.description,
    rating: publicRating(row),
  };
}
function priceSummary(link: PublicOffering) {
  return {
    serviceId: String(link.serviceId),
    branchServiceId: String(link._id),
    name: link.service.name,
    effectivePrice: moneyDto(link.effectivePrice),
    priceSource: link.priceSource,
  };
}

const directoryLocation = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export type DirectoryRow = Pick<
  BranchProfile,
  | '_id'
  | 'createdAt'
  | 'name'
  | 'city'
  | 'address'
  | 'company'
  | 'business'
  | 'preview'
  | 'rating'
> & { location?: unknown };

export function directoryBranchDto(row: DirectoryRow) {
  return {
    id: String(row._id),
    name: row.name,
    city: row.city,
    address: row.address,
    location: directoryLocation.safeParse(row.location).data ?? null,
    company: companySummary(row.company),
    business: businessSummary(row.business),
    rating: publicRating(row),
    servicePreview: priceSummary(row.preview[0]!),
  };
}

export type CityBranchRow = Omit<DirectoryRow, 'preview' | 'location'>;

export function cityBranchDto(row: CityBranchRow) {
  return {
    id: String(row._id),
    name: row.name,
    address: row.address,
    city: row.city,
    company: companySummary(row.company),
    business: businessSummary(row.business),
    rating: publicRating(row),
  };
}

export type CityServiceRow = Pick<PublicOffering, '_id' | 'createdAt'> & Rated & {
  company: CompanySummary;
  business: BusinessSummary;
  branch: BranchContext & Pick<BranchProfile, 'name' | 'city'>;
  offering: PublicOffering;
};

export function cityServiceDto(row: CityServiceRow) {
  const service = serviceDto(row.branch, row.offering);
  return {
    ...service,
    description: service.description.slice(0, 240),
    company: companySummary(row.company),
    business: businessSummary(row.business),
    branchName: row.branch.name,
    branchRating: publicRating(row),
    city: row.branch.city,
    createdAt: row.createdAt.toISOString(),
  };
}

export type DirectoryMarkerRow = Pick<
  BranchProfile,
  '_id' | 'createdAt' | 'name' | 'city' | 'location' | 'company' | 'business'
>;

export function directoryMarkerDto(row: DirectoryMarkerRow) {
  return {
    id: String(row._id),
    name: row.name,
    city: row.city,
    companyId: String(row.company._id),
    companyName: row.company.name,
    businessType: row.business.type,
    location: {
      latitude: row.location.latitude,
      longitude: row.location.longitude,
    },
  };
}
export function branchDto(
  row: BranchProfile,
  parents: { company: CompanySummary; business: BusinessSummary } = row,
) {
  return {
    id: String(row._id),
    name: row.name,
    address: row.address,
    contactPhone: phoneNumber.safeParse(row.contactPhone).data ?? null,
    countryCode: row.countryCode,
    city: row.city,
    serviceAreas: row.serviceAreas,
    location: {
      latitude: row.location.latitude,
      longitude: row.location.longitude,
    },
    timezone: row.timezone,
    priceCurrencyCode: row.priceCurrencyCode,
    workingHours: row.workingHours.map(day => ({
      weekday: day.weekday,
      intervals: day.intervals.map(period => ({
        open: period.open,
        close: period.close,
        overnight: period.overnight,
      })),
    })),
    company: companySummary(parents.company),
    business: businessSummary(parents.business),
    rating: publicRating(row),
    servicePreview: priceSummary(row.preview[0]!),
  };
}
export function serviceDto(branch: BranchContext, link: PublicOffering) {
  return {
    ...priceSummary(link),
    companyId: String(branch.companyId),
    businessId: String(branch.businessId),
    branchId: String(branch._id),
    description: link.service.description,
    image: publicMedia(link.service.image),
  };
}
