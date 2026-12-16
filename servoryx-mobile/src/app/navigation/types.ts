import type { RecordListTarget, RecordTarget, ReportTarget } from '../../features/admin/api';
import type { NavigatorScreenParams } from '@react-navigation/native';
import type { OwnerStack } from '../../features/owner/navigation';
import type { ExploreStack } from '../../features/discovery/navigation';
import type { InquiryStack } from '../../features/inquiries/navigation';
import type {
  ShowcaseDraft,
  ShowcaseRecord,
  ShowcaseTarget,
} from '../../features/showcase/api';
import type { AnalyticsTarget } from '../../features/analytics/api';
import type { ReviewTarget } from '../../features/reviews/reviewApi';

export type CustomerTabs = {
  Explore: NavigatorScreenParams<ExploreStack> | undefined;
  Inquiries: NavigatorScreenParams<InquiryStack> | undefined;
  Account: undefined;
};
export type CompanyTabs = {
  Overview: undefined;
  Workspace: NavigatorScreenParams<OwnerStack> | undefined;
  Assigned: undefined;
  Inquiries: NavigatorScreenParams<InquiryStack> | undefined;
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
  Session: NavigatorScreenParams<CustomerTabs> | undefined;
  CustomerEditProfile: undefined;
  CompanyEditProfile: undefined;
  CompanyVerificationDocuments: undefined;
  CustomerChangePhoto: undefined;
  CustomerChangePassword: undefined;
  Notifications: { notificationId?: string } | undefined;
  NotificationDetail: { notificationId: string };
  InquiryReview: { inquiryId: string };
  PublicReviews: ReviewTarget;
  CompanyFeedback: ReviewTarget;
  Analytics: AnalyticsTarget | undefined;
  PublicShowcase: ShowcaseTarget;
  ShowcaseDetail: ShowcaseRecord;
  ManageShowcase: ShowcaseTarget;
  EditShowcase: ShowcaseDraft;
  SubmitReport: ReportTarget;
  YourReports: undefined;
  AdminVerificationDetail: { id: string };
  AdminReportDetail: { id: string };
  AdminRecords: RecordListTarget | undefined;
  AdminRecordDetail: RecordTarget;
  AdminCategory: { id?: string } | undefined;
  Development: undefined;
};
