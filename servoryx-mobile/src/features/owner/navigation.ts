import type { OwnedMembership, ScopedGrant } from '../manager/accessApi';

export type BusinessScope = { businessId: string };
export type BranchTab = 'Details' | 'Location' | 'Hours';
export type BranchScope = BusinessScope & { branchId: string };
export type ServiceScope = BusinessScope & { serviceId: string };

export type OwnerStack = {
  OwnerHome: undefined;
  Managers: undefined;
  ManagerInvite: undefined;
  ManagerMember: { member: OwnedMembership };
  ManagerGrant: { member: OwnedMembership; grant?: ScopedGrant };
  CompanyEdit: undefined;
  Verification: undefined;
  VerificationHistory: undefined;
  VerificationDetail: { submissionId: string };
  BusinessEdit: { businessId?: string } | undefined;
  Business: BusinessScope;
  BranchEdit: BusinessScope & { branchId?: string; tab?: BranchTab };
  Branch: BranchScope & { view?: 'hours' | 'location' };
  Catalogue: BusinessScope;
  ServiceEdit: BusinessScope & { serviceId?: string };
  Availability: BranchScope & { saved?: boolean };
  OfferingEdit: BranchScope & { serviceId: string };
};
