import { createContext, useContext } from 'react';
import type { SearchFilters } from './discoveryApi';
import type { InquirySelection } from '../inquiries/inquiryApi';

export type ExploreStack = {
  Discovery: undefined;
  Filters: { editingResults: boolean };
  Results: { filters: SearchFilters };
  CompanyProfile: {
    companyId: string;
    selectedBranchId?: string;
    fromExplore?: boolean;
    openMapAtBranch?: boolean;
  };
  BusinessProfile: { businessId: string };
  BranchProfile: { branchId: string };
  ServiceDetail: { branchId: string; serviceId: string };
  InquiryBranches: { companyId: string };
  InquiryServices: {
    companyId: string;
    businessId: string;
    branchId: string;
    browse?: boolean;
  };
  NewInquiry: InquirySelection;
  InquiryConversation: { inquiryId: string };
};

export const initialFilters: SearchFilters = {
  businessType: 'PLUMBING',
  countryCode: 'PK',
  city: '',
  serviceArea: '',
};

export const FiltersContext = createContext({
  filters: initialFilters,
  selectFilters: (_next: SearchFilters) => {},
});
export const useDiscoveryFilters = () => useContext(FiltersContext);
