import { z } from 'zod';
import { authorized } from '../../services/session';
import {
  businessType,
  pageSchema,
  recordId,
  revision,
  revisionDetail,
} from '../owner/contracts';
import { mediaReferenceSchema, mediaTicketSchema } from '../media/mediaApi';
import { money } from '../owner/contracts';

export const recordKind = z.enum([
  'ACCOUNT',
  'COMPANY',
  'BUSINESS',
  'BRANCH',
  'SERVICE',
  'PRODUCT',
  'CATEGORY',
]);
export const reportKind = z.enum([
  'ACCOUNT',
  'COMPANY',
  'BUSINESS',
  'BRANCH',
  'SERVICE',
  'PRODUCT',
  'REVIEW',
  'MESSAGE',
]);
export const reportStatus = z.enum([
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED',
  'DISMISSED',
]);
export const moderationState = z.enum([
  'ACTIVE',
  'BLOCKED',
  'DISABLED',
  'VISIBLE',
  'HIDDEN',
  'REMOVED',
]);
export type RecordKind = z.infer<typeof recordKind>;
export type ReportKind = z.infer<typeof reportKind>;
export type ReportStatus = z.infer<typeof reportStatus>;
export type ModerationState = z.infer<typeof moderationState>;
export type ReportTarget = {
  targetType: ReportKind;
  targetId: string;
  contextId?: string;
  contextLabel?: string;
  feedbackBranchId?: string;
  title: string;
};
export type RecordTarget = { kind: RecordKind; id: string };
export type RecordListTarget = {
  kind?: RecordKind;
  parentId?: string;
  title?: string;
};
const utc = z.iso.datetime({ precision: 3 });
const note = z.string().trim().min(1, 'Enter a decision note.').max(1000);
export const reportForm = z
  .string()
  .trim()
  .min(1, 'Enter a reason for reporting.')
  .max(2000);
const summary = z.object({
  id: recordId,
  targetType: reportKind,
  targetId: recordId,
  status: reportStatus,
  reason: z.string(),
  createdAt: utc,
  decidedAt: utc.nullable(),
  resultingTargetState: moderationState.nullable(),
});
const audit = z.array(
  z.object({
    id: recordId,
    actorId: recordId,
    actorName: z.string().nullish(),
    action: z.string(),
    createdAt: utc,
    previousState: z.string().nullable(),
    newState: z.string().nullable(),
    note: z.string().nullable(),
  }),
);
const adminReport = summary.extend({ reporterId: recordId });
const caseDetail = adminReport.extend({
  reporterName: z.string().nullable(),
  reporterRole: z.string().nullable(),
  decision: z.string().nullable(),
  target: z
    .object({
      kind: reportKind,
      name: z.string(),
      state: moderationState,
      description: z.string().nullable(),
      stars: z.number().nullable(),
    })
    .nullable(),
  evidence: z
    .object({
      id: recordId,
      kind: z.enum(['TEXT', 'IMAGE', 'VOICE', 'QUOTATION']),
      body: z.string().nullable(),
      createdAt: utc,
      quotation: z
        .object({
          summary: z.string(),
          price: money,
          validityNote: z.string().nullable(),
        })
        .nullable(),
      attachments: z.array(mediaReferenceSchema),
    })
    .nullable(),
  audit,
});
const publicPhoto = mediaReferenceSchema
  .extend({
    visibility: z.literal('PUBLIC'),
    resourceType: z.literal('image'),
  })
  .nullish();
const coordinates = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});
const count = z.number().int().nonnegative();
const record = z.object({
  coordinates: coordinates.nullish(),
  id: recordId,
  kind: recordKind,
  name: z.string(),
  state: moderationState,
  createdAt: utc,
  companyId: recordId.nullable(),
  businessId: recordId.nullable(),
  ownerId: recordId.nullable(),
  email: z.string().nullable(),
  role: z.string().nullable(),
  businessType: businessType.nullable(),
  verificationStatus: z.string().nullable(),
  published: z.boolean().nullable(),
  city: z.string().nullable(),
  countryCode: z.string().nullable(),
  categoryId: recordId.nullable(),
});
const recordDetail = record.extend({
  details: z.object({
    ownerName: z.string().nullish(),
    companyName: z.string().nullish(),
    businessName: z.string().nullish(),
    trade: businessType.nullish(),
    categoryName: z.string().nullish(),
    logo: publicPhoto,
    cover: publicPhoto,
    image: publicPhoto,
    businesses: z
      .array(
        z.object({
          id: recordId,
          name: z.string(),
          type: businessType,
          active: z.boolean(),
        }),
      )
      .max(2)
      .optional(),
    catalogue: z.object({ services: count, products: count }).nullish(),
    description: z.string().nullable(),
    address: z.string().nullable(),
    contactPhone: z.string().nullable(),
    contactEmail: z.string().nullable(),
    employeeCount: z.number().nullable(),
    timezone: z.string().nullable(),
    currency: z.string().nullable(),
    serviceAreas: z.array(z.string()),
    price: money.nullable(),
    location: coordinates.nullable(),
    hours: z.array(
      z.object({
        weekday: z.number().int().min(0).max(6),
        intervals: z.array(
          z.object({
            open: z.string(),
            close: z.string(),
            overnight: z.boolean(),
          }),
        ),
      }),
    ),
  }),
  audit,
});
const recordPage = pageSchema(record).extend({
  total: z.number().int().nonnegative().optional(),
});
const overview = z.object({
  pendingVerification: z.number().int().nonnegative(),
  openReports: z.number().int().nonnegative(),
  supportedTypes: z.array(businessType),
});
export type Revision = z.infer<typeof revision>;
export type Report = z.infer<typeof summary>;
export type CaseDetail = z.infer<typeof caseDetail>;
export type AdminRecord = z.infer<typeof recordDetail>;
export type Audit = z.infer<typeof audit>;

type StateChange = { expectedState: ModerationState; state: ModerationState };
export type RecordDecision = StateChange & { note: string };
export type CaseDecision =
  | { action: 'START'; expectedStatus: 'OPEN'; note: string }
  | { action: 'DISMISS'; expectedStatus: 'UNDER_REVIEW'; note: string }
  | {
      action: 'RESOLVE';
      expectedStatus: 'UNDER_REVIEW';
      note: string;
      moderation?: StateChange;
    };
export const decisionNote = note;
export const categoryName = z
  .string()
  .trim()
  .min(1, 'Enter a category name.')
  .max(120);

const verifiedPath = '/admin/verification-submissions';
const casePath = (id: string) => '/admin/reports/' + recordId.parse(id);
const resourcePath = (target: RecordTarget) =>
  '/admin/records/' +
  recordKind.parse(target.kind) +
  '/' +
  recordId.parse(target.id);
const evidencePath = (path: string, assetId: string) =>
  path + '/evidence/' + encodeURIComponent(assetId) + '/access';

export const adminApi = {
  overview: (signal: AbortSignal) =>
    authorized(overview, { url: '/admin/overview', signal }),
  verification: (cursor: string | null, signal: AbortSignal) =>
    authorized(pageSchema(revision), {
      url: verifiedPath,
      params: { cursor },
      signal,
    }),
  submission: (id: string, signal: AbortSignal) =>
    authorized(revisionDetail, {
      url: verifiedPath + '/' + recordId.parse(id),
      signal,
    }),
  verify: (
    id: string,
    action: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION',
    value: string,
    signal: AbortSignal,
  ) =>
    authorized(revisionDetail, {
      method: 'POST',
      url: verifiedPath + '/' + recordId.parse(id) + '/decision',
      signal,
      data: {
        expectedStatus: 'PENDING_REVIEW',
        action,
        note: z.string().trim().min(1).max(2000).parse(value),
      },
    }),
  verificationTicket: (id: string, assetId: string, signal: AbortSignal) =>
    authorized(mediaTicketSchema, {
      method: 'POST',
      url: evidencePath(verifiedPath + '/' + recordId.parse(id), assetId),
      signal,
    }),
  submit: (
    { targetType, targetId, contextId }: ReportTarget,
    reason: string,
    requestKey: string,
    signal: AbortSignal,
  ) =>
    authorized(summary, {
      method: 'POST',
      url: '/reports',
      signal,
      data: {
        targetType,
        targetId: recordId.parse(targetId),
        contextId,
        reason: reportForm.parse(reason),
        requestKey,
      },
    }),
  mine: (cursor: string | null, signal: AbortSignal) =>
    authorized(pageSchema(summary), {
      url: '/reports',
      params: { cursor },
      signal,
    }),
  cases: (status: ReportStatus, cursor: string | null, signal: AbortSignal) =>
    authorized(pageSchema(adminReport), {
      url: '/admin/reports',
      params: { status, cursor },
      signal,
    }),
  report: (id: string, signal: AbortSignal) =>
    authorized(caseDetail, { url: casePath(id), signal }),
  caseAction: (id: string, data: CaseDecision, signal: AbortSignal) =>
    authorized(caseDetail, {
      method: 'POST',
      url: casePath(id) + '/decision',
      data,
      signal,
    }),
  reportTicket: (id: string, assetId: string, signal: AbortSignal) =>
    authorized(mediaTicketSchema, {
      method: 'POST',
      url: evidencePath(casePath(id), assetId),
      signal,
    }),
  records: (
    kind: RecordKind,
    parentId: string | undefined,
    q: string,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(recordPage, {
      url: '/admin/records/' + kind,
      params: { parentId, cursor, q: q || undefined },
      signal,
    }),
  record: (target: RecordTarget, signal: AbortSignal) =>
    authorized(recordDetail, { url: resourcePath(target), signal }),
  recordAction: (
    target: RecordTarget,
    data: RecordDecision,
    signal: AbortSignal,
  ) =>
    authorized(recordDetail, {
      method: 'POST',
      url: resourcePath(target) + '/decision',
      data,
      signal,
    }),
  deleteCategory: (id: string, signal: AbortSignal) =>
    authorized(z.undefined(), {
      method: 'DELETE',
      url: '/admin/service-categories/' + recordId.parse(id),
      signal,
    }),
  category: (
    value:
      | { name: string; businessType: z.infer<typeof businessType> }
      | { name: string; expectedName: string; note: string; id: string },
    signal: AbortSignal,
  ) =>
    'id' in value
      ? authorized(recordDetail, {
          method: 'PATCH',
          url: '/admin/service-categories/' + recordId.parse(value.id),
          data: {
            name: value.name,
            expectedName: value.expectedName,
            note: value.note,
          },
          signal,
        })
      : authorized(recordDetail, {
          method: 'POST',
          url: '/admin/service-categories',
          data: value,
          signal,
        }),
};
