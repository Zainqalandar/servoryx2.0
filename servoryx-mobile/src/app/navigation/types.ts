import type { NavigatorScreenParams } from '@react-navigation/native';
import type { OwnerStack } from '../../features/owner/navigation';

export type CustomerTabs = {
  Explore: undefined;
  Inquiries: undefined;
  Account: undefined;
};
export type CompanyTabs = {
  Overview: undefined;
  Workspace: NavigatorScreenParams<OwnerStack> | undefined;
  Assigned: undefined;
  Inquiries: undefined;
  Account: undefined;
  Verification: undefined;
  Reports: undefined;
  More: undefined;
};
export type CompanyRole = 'OWNER' | 'MANAGER' | 'ADMIN';
// Presentation only. This type is not a session, grant, or authorization decision.
export type AudiencePreview =
  | { audience: 'CUSTOMER'; role: 'CUSTOMER' }
  | { audience: 'COMPANY'; role: CompanyRole };
export type AppStack = {
  SignIn: undefined;
  SignUp: undefined;
  Session: undefined;
  Development: undefined;
};
