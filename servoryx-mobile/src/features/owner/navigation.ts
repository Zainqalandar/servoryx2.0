export type BusinessScope = { businessId: string };
export type BranchScope = BusinessScope & { branchId: string };
export type ServiceScope = BusinessScope & { serviceId: string };

export type OwnerStack = {
  OwnerHome: undefined;
  CompanyEdit: undefined;
  Verification: undefined;
  VerificationHistory: undefined;
  VerificationDetail: { submissionId: string };
  BusinessEdit: { businessId?: string } | undefined;
  Business: BusinessScope;
  BranchEdit: BusinessScope & { branchId?: string };
  Branch: BranchScope;
  Catalogue: BusinessScope;
  ServiceEdit: BusinessScope & { serviceId?: string };
  Availability: BranchScope;
  OfferingEdit: BranchScope & { serviceId: string };
};
