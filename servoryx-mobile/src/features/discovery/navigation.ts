import type { InquirySelection } from '../inquiries/inquiryApi';
import type { AreaOption, ExploreFeedFilters, ExploreLocation, ServiceFilters } from './discoveryApi';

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
  BranchServiceViewer: {
    companyId: string;
    businessId: string;
    branchId: string;
    branchServiceId: string;
    search: string;
  };
  ServiceDetail: {
    branchId: string;
    serviceId: string;
    coverage?: AreaOption;
    fromCityExplore?: boolean;
  };
  InquiryBranches: { companyId: string };
  InquiryServices: {
    companyId: string;
    businessId: string;
    branchId: string;
    browse?: boolean;
    forceNew?: boolean;
  };
  NewInquiry: InquirySelection & { fromCityExplore?: boolean; forceNew?: boolean };
  InquiryConversation: { inquiryId: string };
};
