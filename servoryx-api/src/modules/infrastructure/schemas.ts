import { Schema } from "mongoose";
import { z } from "zod";
import { defineRecord } from "../../shared/persistence/definition";
import {
  objectId,
  text,
  assetIdentifier,
  voiceMetadata,
  voiceSchema,
  hash,
  date,
  integer,
  targetTypes,
  idField,
  optionalId,
  stringField,
  enumField,
} from "../../shared/persistence/values";
export const sessionRetentionMs = 30 * 86400000;
export const authSession = defineRecord(
  z
    .strictObject({
      accountId: objectId,
      familyId: objectId,
      authVersion: integer(0, Number.MAX_SAFE_INTEGER),
      deviceRevision: integer(0, Number.MAX_SAFE_INTEGER).optional(),
      installationId: z.uuid(),
      tokenHash: hash,
      status: z.enum(["ACTIVE", "ROTATED", "REVOKED"]),
      expiresAt: date,
      purgeAt: date,
      replacedBySessionId: objectId.optional(),
      rotatedAt: date.optional(),
      revokedAt: date.optional(),
    })
    .refine(
      (value) =>
        value.purgeAt.getTime() >=
          value.expiresAt.getTime() + sessionRetentionMs &&
        (value.status === "ROTATED"
          ? !!value.replacedBySessionId && !!value.rotatedAt
          : value.status === "ACTIVE"
          ? !value.replacedBySessionId && !value.rotatedAt
          : !!value.replacedBySessionId === !!value.rotatedAt) &&
        (value.status === "REVOKED" ? !!value.revokedAt : !value.revokedAt)
    ),
  {
    accountId: idField("accounts"),
    authVersion: { type: Number, default: 0, required: true },
    deviceRevision: Number,
    familyId: { type: Schema.Types.ObjectId, required: true },
    installationId: stringField(36),
    tokenHash: { ...stringField(64), select: false },
    status: enumField(["ACTIVE", "ROTATED", "REVOKED"], "ACTIVE"),
    expiresAt: { type: Date, required: true },
    purgeAt: { type: Date, required: true },
    replacedBySessionId: optionalId("authSessions"),
    rotatedAt: Date,
    revokedAt: Date,
  },
  [
    [{ tokenHash: 1 }, { unique: true, name: "session_token_unique" }],
    [{ accountId: 1, status: 1 }],
    [{ familyId: 1, status: 1 }],
    [{ purgeAt: 1 }, { expireAfterSeconds: 0, name: "session_retention_ttl" }],
  ]
);
export const device = defineRecord(
  z.strictObject({
    accountId: objectId,
    sessionId: objectId,
    installationId: z.uuid(),
    audience: z.enum(["CUSTOMER", "COMPANY"]),
    platform: z.enum(["ANDROID", "IOS"]),
    pushToken: text(4096),
    lastSeenAt: date,
    revokedAt: date.optional(),
  }),
  {
    accountId: idField("accounts"),
    sessionId: idField("authSessions"),
    installationId: stringField(36),
    audience: enumField(["CUSTOMER", "COMPANY"]),
    platform: enumField(["ANDROID", "IOS"]),
    pushToken: { ...stringField(4096), select: false },
    lastSeenAt: { type: Date, required: true, default: Date.now },
    revokedAt: Date,
  },
  [
    [
      { installationId: 1, audience: 1 },
      { unique: true, name: "device_installation_unique" },
    ],
    [{ pushToken: 1 }, { unique: true, name: "device_push_token_unique" }],
    [{ accountId: 1, revokedAt: 1 }],
    [{ sessionId: 1, revokedAt: 1 }],
  ]
);
export const mediaPurposes = [
  "COMPANY_LOGO",
  "COMPANY_COVER",
  "SERVICE_IMAGE",
  "PRODUCT_IMAGE",
  "VERIFICATION_DOCUMENT",
  "CHAT_IMAGE",
  "CHAT_VOICE",
  "ACCOUNT_PHOTO",
] as const;
export const restrictedMediaPurposes = new Set<string>([
  "VERIFICATION_DOCUMENT",
  "CHAT_IMAGE",
  "CHAT_VOICE",
  "ACCOUNT_PHOTO",
]);
export const mediaAsset = defineRecord(
  z
    .strictObject({
      provider: z.literal("CLOUDINARY"),
      assetId: assetIdentifier,
      resourceType: z.enum(["image", "raw"]),
      visibility: z.enum(["PUBLIC", "RESTRICTED"]),
      uploaderId: objectId,
      companyId: objectId.optional(),
      purpose: z.enum(mediaPurposes),
      mimeType: z.enum([
        "image/jpeg",
        "image/png",
        "image/webp",
        "application/pdf",
        "audio/wav",
      ]),
      bytes: integer(1, 20971520),
      voice: voiceMetadata.optional(),
      providerPublicId: z
        .string()
        .regex(/^servoryx_[a-f0-9]{32}(?:\.(?:pdf|wav))?$/)
        .optional(),
      uploadKey: z.uuid().optional(),
      fingerprint: hash.optional(),
      businessId: objectId.optional(),
      inquiryId: objectId.optional(),
      branchServiceId: objectId.optional(),
      providerDeletedAt: date.optional(),

      status: z.enum(["UPLOADED", "ATTACHED", "REVOKED"]),
      targetType: z.enum(targetTypes).optional(),
      targetId: objectId.optional(),
    })
    .refine(
      (value) =>
        ((!value.providerPublicId && !value.uploadKey && !value.fingerprint) ||
          (!!value.providerPublicId &&
            !!value.uploadKey &&
            !!value.fingerprint)) &&
        (!value.providerDeletedAt || value.status === "REVOKED") &&
        (restrictedMediaPurposes.has(value.purpose)
          ? value.visibility === "RESTRICTED"
          : value.visibility === "PUBLIC") &&
        (value.purpose === "CHAT_VOICE"
          ? value.resourceType === "raw" &&
            value.mimeType === "audio/wav" &&
            !!value.inquiryId &&
            !!value.providerPublicId &&
            !!value.voice &&
            value.voice.durationMs === Math.round((value.bytes - 44) / 32)
          : !value.voice &&
            (value.resourceType === "raw"
              ? value.mimeType === "application/pdf" &&
                value.purpose === "VERIFICATION_DOCUMENT"
              : value.mimeType.startsWith("image/"))) &&
        (value.status === "ATTACHED"
          ? !!value.targetType && !!value.targetId
          : value.status === "REVOKED"
          ? !!value.targetType === !!value.targetId
          : !value.targetType && !value.targetId)
    )
    .refine((value) => {
      if (!value.providerPublicId) return true;
      const catalogue = ["SERVICE_IMAGE", "PRODUCT_IMAGE"].includes(
        value.purpose
      );
      const chat =
        value.purpose === "CHAT_IMAGE" || value.purpose === "CHAT_VOICE";
      return (
        !!value.businessId === catalogue &&
        ((!catalogue && !chat) || !!value.companyId) &&
        (value.purpose !== "ACCOUNT_PHOTO" || !value.companyId) &&
        (chat
          ? !!value.inquiryId !== !!value.branchServiceId
          : !value.inquiryId && !value.branchServiceId) &&
        (value.purpose === "CHAT_VOICE"
          ? value.providerPublicId.endsWith(".wav") && value.bytes <= 3840044
          : value.resourceType === "raw"
          ? value.providerPublicId.endsWith(".pdf") &&
            value.bytes <= 10 * 1024 * 1024
          : !value.providerPublicId.includes(".") &&
            value.mimeType === "image/webp" &&
            value.bytes <= 5 * 1024 * 1024)
      );
    }),
  {
    provider: enumField(["CLOUDINARY"], "CLOUDINARY"),
    assetId: stringField(200),
    resourceType: enumField(["image", "raw"]),
    visibility: enumField(["PUBLIC", "RESTRICTED"]),
    uploaderId: idField("accounts"),
    companyId: optionalId("companies"),
    providerPublicId: String,
    uploadKey: String,
    fingerprint: String,
    businessId: optionalId("businesses"),
    inquiryId: optionalId("inquiries"),
    branchServiceId: optionalId("branchServices"),
    providerDeletedAt: Date,
    purpose: enumField(mediaPurposes),
    mimeType: stringField(80),
    voice: { type: voiceSchema },
    bytes: {
      type: Number,
      required: true,
      min: 1,
      max: 20971520,
      validate: Number.isInteger,
    },
    status: enumField(["UPLOADED", "ATTACHED", "REVOKED"], "UPLOADED"),
    targetType: { type: String, enum: [...targetTypes] },
    targetId: { type: Schema.Types.ObjectId },
  },
  [
    [
      { provider: 1, assetId: 1 },
      { unique: true, name: "media_provider_unique" },
    ],
    [
      { providerPublicId: 1 },
      {
        unique: true,
        name: "media_provider_object",
        partialFilterExpression: { providerPublicId: { $type: "string" } },
      },
    ],
    [
      { uploaderId: 1, uploadKey: 1 },
      {
        unique: true,
        name: "media_upload_request",
        partialFilterExpression: { uploadKey: { $type: "string" } },
      },
    ],
    [{ uploaderId: 1, status: 1, purpose: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, status: 1 }],
  ]
);
export const auditActions = [
  "COMPANY_SUBMITTED",
  "COMPANY_DECIDED",
  "INVITATION_ISSUED",
  "INVITATION_REVOKED",
  "INVITATION_ACCEPTED",
  "GRANT_CHANGED",
  "MEMBERSHIP_REVOKED",
  "ACCOUNT_STATUS_CHANGED",
  "CONTENT_MODERATED",
  "REPORT_REVIEW_STARTED",
  "REPORT_DECIDED",
  "CATEGORY_CREATED",
  "CATEGORY_UPDATED",
  "CATEGORY_DELETED",
  "ADMIN_PROVISIONED",
  "SESSION_REVOKED",
  "MEDIA_REVOKED",
] as const;
const auditStates = [
  "ACTIVE",
  "BLOCKED",
  "DRAFT",
  "PENDING_REVIEW",
  "VERIFIED",
  "CORRECTION_REQUIRED",
  "REJECTED",
  "APPROVED",
  "REVOKED",
  "PENDING",
  "ACCEPTED",
  "EXPIRED",
  "PROCESSING",
  "PROCESSED",
  "FAILED",
  "VISIBLE",
  "HIDDEN",
  "REMOVED",
  "OPEN",
  "UNDER_REVIEW",
  "RESOLVED",
  "DISMISSED",
  "ROTATED",
  "UPLOADED",
  "ATTACHED",
  "ENABLED",
  "DISABLED",
  "REVIEWED",
] as const;
const state = z.enum(auditStates);
export const audit = defineRecord(
  z.strictObject({
    actorId: objectId,
    action: z.enum(auditActions),
    targetType: z.enum(targetTypes),
    targetId: objectId,
    companyId: objectId.optional(),
    businessId: objectId.optional(),
    branchId: objectId.optional(),
    previousState: state.optional(),
    newState: state.optional(),
    requestId: z.uuid(),
    note: text(1000).optional(),
  }),
  {
    actorId: idField("accounts"),
    action: enumField(auditActions),
    targetType: enumField(targetTypes),
    targetId: { type: Schema.Types.ObjectId, required: true },
    companyId: optionalId("companies"),
    businessId: optionalId("businesses"),
    branchId: optionalId("branches"),
    previousState: { type: String, enum: [...auditStates] },
    newState: { type: String, enum: [...auditStates] },
    requestId: stringField(36),
    note: { type: String, maxlength: 1000 },
  },
  [
    [{ actorId: 1, createdAt: -1 }],
    [{ targetType: 1, targetId: 1, createdAt: -1, _id: -1 }],
    [{ companyId: 1, createdAt: -1 }],
  ]
);
