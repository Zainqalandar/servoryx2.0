import { AppError } from '../errors';

export function integrity(path: string, code: string): never {
  throw new AppError(
    400,
    'VALIDATION_ERROR',
    'Record integrity validation failed.',
    [{ path, code }],
  );
}
export const transitions: Record<
  string,
  { field: string; initial: string; edges: Record<string, readonly string[]> }
> = {
  accounts: {
    field: 'status',
    initial: 'ACTIVE',
    edges: { ACTIVE: ['BLOCKED'], BLOCKED: ['ACTIVE'] },
  },
  companies: {
    field: 'verificationStatus',
    initial: 'DRAFT',
    edges: {
      DRAFT: ['PENDING_REVIEW'],
      PENDING_REVIEW: ['VERIFIED', 'CORRECTION_REQUIRED', 'REJECTED'],
      CORRECTION_REQUIRED: ['PENDING_REVIEW'],
      VERIFIED: [],
      REJECTED: [],
    },
  },
  verificationSubmissions: {
    field: 'status',
    initial: 'PENDING_REVIEW',
    edges: {
      PENDING_REVIEW: ['APPROVED', 'CORRECTION_REQUIRED', 'REJECTED'],
      APPROVED: [],
      CORRECTION_REQUIRED: [],
      REJECTED: [],
    },
  },
  companyMemberships: {
    field: 'status',
    initial: 'ACTIVE',
    edges: { ACTIVE: ['REVOKED'], REVOKED: ['ACTIVE'] },
  },
  managerInvitations: {
    field: 'status',
    initial: 'PENDING',
    edges: {
      PENDING: ['ACCEPTED', 'EXPIRED', 'REVOKED'],
      ACCEPTED: [],
      EXPIRED: [],
      REVOKED: [],
    },
  },
  pendingEvents: {
    field: 'status',
    initial: 'PENDING',
    edges: {
      PENDING: ['PROCESSING'],
      PROCESSING: ['PENDING', 'PROCESSED', 'FAILED'],
      PROCESSED: [],
      FAILED: ['PENDING'],
    },
  },
  reviews: {
    field: 'moderationStatus',
    initial: 'VISIBLE',
    edges: {
      VISIBLE: ['HIDDEN', 'REMOVED'],
      HIDDEN: ['VISIBLE', 'REMOVED'],
      REMOVED: [],
    },
  },
  productListings: {
    field: 'status',
    initial: 'ACTIVE',
    edges: {
      ACTIVE: ['HIDDEN', 'REMOVED'],
      HIDDEN: ['ACTIVE', 'REMOVED'],
      REMOVED: [],
    },
  },
  portfolioPosts: {
    field: 'status',
    initial: 'ACTIVE',
    edges: {
      ACTIVE: ['HIDDEN', 'REMOVED'],
      HIDDEN: ['ACTIVE', 'REMOVED'],
      REMOVED: [],
    },
  },
  reports: {
    field: 'status',
    initial: 'OPEN',
    edges: {
      OPEN: ['UNDER_REVIEW'],
      UNDER_REVIEW: ['RESOLVED', 'DISMISSED'],
      RESOLVED: [],
      DISMISSED: [],
    },
  },
  authSessions: {
    field: 'status',
    initial: 'ACTIVE',
    edges: {
      ACTIVE: ['ROTATED', 'REVOKED'],
      ROTATED: ['REVOKED'],
      REVOKED: [],
    },
  },
  mediaAssets: {
    field: 'status',
    initial: 'UPLOADED',
    edges: {
      UPLOADED: ['ATTACHED', 'REVOKED'],
      ATTACHED: ['REVOKED'],
      REVOKED: [],
    },
  },
};
export const immutableFields: Record<string, readonly string[]> = {
  accounts: ['role'],
  companies: ['ownerId'],
  businesses: ['companyId', 'type'],
  branches: ['companyId', 'businessId'],
  services: ['companyId', 'businessId'],
  branchServices: ['companyId', 'businessId', 'branchId', 'serviceId'],
  companyMemberships: ['companyId', 'accountId'],
  accessGrants: ['membershipId', 'companyId', 'scope', 'targetId'],
  verificationSubmissions: [
    'companyId',
    'submittedBy',
    'documents',
    'submittedAt',
  ],
  managerInvitations: [
    'companyId',
    'invitedBy',
    'invitedEmail',
    'tokenHash',
    'expiresAt',
    'proposedGrants',
  ],
  inquiries: [
    'customerId',
    'companyId',
    'businessId',
    'branchId',
    'serviceId',
    'branchServiceId',
    'requestKey',
    'requestFingerprint',
    'offeringSnapshot',
  ],
  messages: [
    'inquiryId',
    'senderId',
    'requestKey',
    'requestFingerprint',
    'kind',
    'body',
    'attachments',
    'quotation',
  ],
  reviews: [
    'inquiryId',
    'customerId',
    'companyId',
    'businessId',
    'branchId',
    'serviceId',
  ],
  notifications: ['recipientId', 'eventId', 'type', 'targetId'],
  pendingEvents: ['companyId', 'subjectId', 'type'],
  productListings: ['companyId', 'businessId'],
  portfolioPosts: ['companyId', 'scope', 'targetId'],
  reports: [
    'reporterId',
    'targetType',
    'targetId',
    'reason',
    'evidenceMessageIds',
  ],
  authSessions: [
    'accountId',
    'familyId',
    'authVersion',
    'installationId',
    'tokenHash',
    'expiresAt',
    'purgeAt',
  ],
  deviceRegistrations: ['installationId', 'audience'],
  mediaAssets: [
    'provider',
    'providerPublicId',
    'uploadKey',
    'fingerprint',
    'businessId',
    'inquiryId',
    'branchServiceId',
    'assetId',
    'resourceType',
    'visibility',
    'uploaderId',
    'companyId',
    'purpose',
    'mimeType',
    'bytes',
  ],
};
