import type { InquirySelection } from '../inquiries/inquiryApi';

export type ExploreStack = {
  Discovery: undefined;
  BranchSearch: undefined;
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
