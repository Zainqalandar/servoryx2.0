import type { InquirySelection } from '../inquiries/inquiryApi';
import type { AreaOption, ExploreFeedFilters, ExploreLocation, PublicService, ServiceFilters } from './discoveryApi';

type ServiceTarget = Pick<PublicService,
  'companyId' | 'businessId' | 'branchId' | 'serviceId' | 'branchServiceId'
>;

export function serviceTarget({
  companyId, businessId, branchId, serviceId, branchServiceId,
}: ServiceTarget): ServiceTarget {
  return { companyId, businessId, branchId, serviceId, branchServiceId };
}

export function matchesOffering(
  service: PublicService,
  scope: Pick<ServiceTarget, 'companyId' | 'businessId' | 'branchId'>,
  serviceId: string,
  offeringId: string,
) {
  return (
    service.branchServiceId === offeringId &&
    service.serviceId === serviceId &&
    service.companyId === scope.companyId &&
    service.businessId === scope.businessId &&
    service.branchId === scope.branchId
  );
}

export type ExploreStack = {
  Discovery: undefined;
  BranchSearch: { filters: ServiceFilters };
  ExploreLocation: undefined;
  CityBranches: { location?: ExploreLocation; filters: ExploreFeedFilters };
  CompanyProfile: {
    companyId: string;
    selectedBranchId?: string;
    fromExplore?: boolean;
    openMapAtBranch?: boolean;
  };
  BusinessProfile: { businessId: string };
  BranchProfile: { branchId: string };
  BranchServiceViewer: Pick<ServiceTarget, 'companyId' | 'businessId' | 'branchId'>;
  ServiceDetail: ServiceTarget & {
    coverage?: AreaOption;
    fromCityExplore?: boolean;
  };
  InquiryBranches: { companyId: string };
  InquiryServices: {
    companyId: string;
    businessId: string;
    branchId: string;
    forceNew?: boolean;
  };
  NewInquiry: (InquirySelection | ServiceTarget) & { fromCityExplore?: boolean; forceNew?: boolean };
  InquiryConversation: { inquiryId: string };
};
