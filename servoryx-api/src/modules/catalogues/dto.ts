import type { Types } from 'mongoose';
import { toUtcDate } from '../../shared/contracts';
import type { Records } from '../../shared/persistence/models';
import { moneyDto } from '../../shared/persistence/values';

export type Row<K extends keyof Records> = Records[K] & { _id: Types.ObjectId };
type Branch = Row<'branches'>;
type Service = Row<'services'>;

function identity(record: {
  _id: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: String(record._id),
    createdAt: toUtcDate(record.createdAt),
    updatedAt: toUtcDate(record.updatedAt),
  };
}

export function businessDto(business: Row<'businesses'>) {
  return {
    ...identity(business),
    companyId: String(business.companyId),
    type: business.type,
    name: business.name,
    description: business.description,
    active: business.active,
  };
}

export function branchDto(branch: Branch) {
  return {
    ...identity(branch),
    businessId: String(branch.businessId),
    name: branch.name,
    address: branch.address,
    contactPhone: branch.contactPhone,
    countryCode: branch.countryCode,
    city: branch.city,
    cityKey: branch.cityKey,
    serviceAreas: [...branch.serviceAreas],
    serviceAreaKeys: [...branch.serviceAreaKeys],
    location: {
      latitude: branch.location.latitude,
      longitude: branch.location.longitude,
    },
    timezone: branch.timezone,
    priceCurrencyCode: branch.priceCurrencyCode,
    active: branch.active,
    workingHours: branch.workingHours.map(day => ({
      weekday: day.weekday,
      intervals: day.intervals.map(period => ({
        open: period.open,
        close: period.close,
        overnight: period.overnight,
      })),
    })),
  };
}

export function serviceDto(service: Service) {
  return {
    ...identity(service),
    businessId: String(service.businessId),
    name: service.name,
    description: service.description,
    categoryId: service.categoryId ? String(service.categoryId) : null,
    image: {
      assetId: service.image.assetId,
      resourceType: service.image.resourceType,
      visibility: service.image.visibility,
    },
    basePrice: moneyDto(service.basePrice),
    active: service.active,
  };
}

export function offeringDto(
  link: Row<'branchServices'>,
  branch: Branch,
  service: Service,
  businessActive: boolean,
) {
  const preferred = link.overridePrice ?? service.basePrice;
  const compatible = preferred.currencyCode === branch.priceCurrencyCode;
  const available =
    link.enabled &&
    branch.active &&
    service.active &&
    businessActive &&
    compatible;
  return {
    ...identity(link),
    branchId: String(branch._id),
    serviceId: String(service._id),
    serviceName: service.name,
    enabled: link.enabled,
    available,
    priceCurrencyCode: branch.priceCurrencyCode,
    basePrice: moneyDto(service.basePrice),
    overridePrice: link.overridePrice ? moneyDto(link.overridePrice) : null,
    effectivePrice: available ? moneyDto(preferred) : null,
    priceSource: available ? (link.overridePrice ? 'OVERRIDE' : 'BASE') : null,
  };
}

export function categoryDto(category: Row<'serviceCategories'>) {
  return {
    id: String(category._id),
    name: category.name,
    businessType: category.businessType,
  };
}

export function branchServiceOption(
  service: Service,
  branch: Branch,
  businessActive: boolean,
  link?: Row<'branchServices'>,
) {
  return {
    serviceId: String(service._id),
    serviceName: service.name,
    basePrice: moneyDto(service.basePrice),
    active: service.active,
    offering: link ? offeringDto(link, branch, service, businessActive) : null,
  };
}
