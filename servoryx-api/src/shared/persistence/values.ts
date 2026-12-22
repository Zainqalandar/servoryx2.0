import { Schema, Types } from "mongoose";
import { z } from "zod";
import { moneySchema, type MoneyDto } from "../contracts";

export const roles = ["CUSTOMER", "OWNER", "MANAGER", "ADMIN"] as const;
export const businessTypes = ["PLUMBING", "ELECTRICAL"] as const;
export const currencies = moneySchema.shape.currencyCode.options;
export const actions = [
  "BRANCH_READ",
  "BRANCH_UPDATE",
  "BRANCH_SERVICE_MANAGE",
  "CATALOGUE_MANAGE",
  "PRODUCT_MANAGE",
  "INQUIRY_READ",
  "INQUIRY_REPLY",
  "REVIEW_READ",
  "ANALYTICS_READ",
] as const;
export const contentStates = ["ACTIVE", "HIDDEN", "REMOVED"] as const;
export const targetTypes = [
  "ACCOUNT",
  "COMPANY",
  "BUSINESS",
  "BRANCH",
  "SERVICE",
  "BRANCH_SERVICE",
  "INQUIRY",
  "MESSAGE",
  "REVIEW",
  "PRODUCT",
  "VERIFICATION",
  "MEMBERSHIP",
  "INVITATION",
  "GRANT",
  "MEDIA",
  "SESSION",
  "REPORT",
  "CATEGORY",
] as const;
export const objectId = z
  .union([z.instanceof(Types.ObjectId), z.string().regex(/^[a-f0-9]{24}$/)])
  .transform((value) => new Types.ObjectId(value));
export const text = (max = 200) => z.string().trim().min(1).max(max);
export const hash = z.string().regex(/^[a-f0-9]{64}$/);
export const email = z
  .email()
  .max(254)
  .refine((value) => value === value.trim().toLowerCase());
export const integer = (min = 0, max = 1000000) =>
  z.number().int().min(min).max(max);
export const date = z.date();
export const normalizedKey = (value: string) =>
  value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
export const moneyValue = z.strictObject({
  amount: z
    .union([moneySchema.shape.amount, z.instanceof(Types.Decimal128)])
    .transform((value) =>
      typeof value === "string" ? Types.Decimal128.fromString(value) : value
    )
    .refine(
      (value) => moneySchema.shape.amount.safeParse(value.toString()).success
    ),
  currencyCode: moneySchema.shape.currencyCode,
});
export type Money = z.output<typeof moneyValue>;
export function moneyDto(value: Money): MoneyDto {
  return moneySchema.parse({
    amount: value.amount.toString(),
    currencyCode: value.currencyCode,
  });
}
export const assetIdentifier = z.string().regex(/^[A-Za-z0-9_-]{1,200}$/);
export const mediaRef = z.strictObject({
  assetId: assetIdentifier,
  resourceType: z.enum(["image", "raw"]),
  visibility: z.enum(["PUBLIC", "RESTRICTED"]),
});
export const publicImage = mediaRef.refine(
  (value) => value.visibility === "PUBLIC" && value.resourceType === "image"
);
export const restrictedMedia = mediaRef.refine(
  (value) => value.visibility === "RESTRICTED"
);
export const voiceMetadata = z.strictObject({
  durationMs: z.number().int().min(500).max(120000),
  waveform: z.array(z.number().int().min(0).max(100)).length(32),
});
export const voiceSchema = new Schema(
  {
    durationMs: { type: Number, required: true },
    waveform: { type: [Number], required: true },
  },
  { _id: false, versionKey: false, strict: "throw" }
);
export const restrictedImage = restrictedMedia.refine(
  (value) => value.resourceType === "image"
);
export type MediaRef = z.output<typeof mediaRef>;
export const grantValue = z
  .strictObject({
    scope: z.enum(["BUSINESS", "BRANCH"]),
    targetId: objectId,
    actions: z.array(z.enum(actions)).min(1).max(actions.length),
  })
  .superRefine((value, context) => {
    const selected = new Set(value.actions);
    if (selected.size !== value.actions.length)
      context.addIssue({
        code: "custom",
        path: ["actions"],
        message: "Duplicate actions.",
      });
    if (
      value.scope === "BRANCH" &&
      (selected.has("CATALOGUE_MANAGE") || selected.has("PRODUCT_MANAGE"))
    )
      context.addIssue({
        code: "custom",
        path: ["actions"],
        message: "Business scope required.",
      });
    if (
      [
        "BRANCH_UPDATE",
        "BRANCH_SERVICE_MANAGE",
        "CATALOGUE_MANAGE",
        "PRODUCT_MANAGE",
      ].some((action) => selected.has(action as (typeof actions)[number])) &&
      !selected.has("BRANCH_READ")
    )
      context.addIssue({
        code: "custom",
        path: ["actions"],
        message: "Branch read required.",
      });
    if (selected.has("INQUIRY_REPLY") && !selected.has("INQUIRY_READ"))
      context.addIssue({
        code: "custom",
        path: ["actions"],
        message: "Inquiry read required.",
      });
  });
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const interval = z
  .strictObject({ open: clock, close: clock, overnight: z.boolean() })
  .refine((value) =>
    value.overnight ? value.close < value.open : value.close > value.open
  );
const minute = (clockValue: string) =>
  Number(clockValue.slice(0, 2)) * 60 + Number(clockValue.slice(3));
export const workingHours = z
  .array(
    z.strictObject({
      weekday: integer(0, 6),
      intervals: z.array(interval).max(3),
    })
  )
  .length(7)
  .superRefine((days, context) => {
    if (new Set(days.map((day) => day.weekday)).size !== 7)
      context.addIssue({
        code: "custom",
        message: "Each weekday required once.",
      });
    const periods = days.flatMap((day) =>
      day.intervals.map((period) => ({
        start: day.weekday * 1440 + minute(period.open),
        end:
          day.weekday * 1440 +
          minute(period.close) +
          (period.overnight ? 1440 : 0),
      }))
    );
    const expanded = [
      ...periods,
      ...periods.map((period) => ({
        start: period.start + 10080,
        end: period.end + 10080,
      })),
    ].sort((a, b) => a.start - b.start);
    if (
      expanded.some(
        (period, index) => index > 0 && period.start < expanded[index - 1]!.end
      )
    )
      context.addIssue({
        code: "custom",
        message: "Working intervals overlap.",
      });
  });
export const timezone = text(100).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
});

export const idField = (ref: string) => ({
  type: Schema.Types.ObjectId,
  ref,
  required: true,
});
export const optionalId = (ref: string) => ({
  type: Schema.Types.ObjectId,
  ref,
});
export const stringField = (max = 200) => ({
  type: String,
  required: true,
  trim: true,
  minlength: 1,
  maxlength: max,
});
export const enumField = (values: readonly string[], fallback?: string) => ({
  type: String,
  enum: [...values],
  required: true,
  ...(fallback ? { default: fallback } : {}),
});
export const boolField = { type: Boolean, required: true, default: true };
export const countField = {
  type: Number,
  required: true,
  min: 0,
  max: 1000000,
  validate: Number.isInteger,
  default: 0,
};
export const mediaFields = {
  assetId: stringField(200),
  resourceType: enumField(["image", "raw"]),
  visibility: enumField(["PUBLIC", "RESTRICTED"]),
};
// Embedded values use the parent record's optimistic version.
export const mediaSchema = new Schema(mediaFields, {
  _id: false,
  versionKey: false,
  strict: "throw",
});
export const moneyMongoSchema: Schema<Money> = new Schema<Money>(
  {
    amount: {
      type: Schema.Types.Decimal128,
      required: true,
      set(value: unknown) {
        if (typeof value !== "string" && !(value instanceof Types.Decimal128))
          throw new TypeError("Decimal string required.");
        return moneyValue.shape.amount.parse(value);
      },
    },
    currencyCode: { type: String, enum: [...currencies], required: true },
  },
  { _id: false, versionKey: false, strict: "throw" }
);
export const grantMongoSchema = new Schema(
  {
    scope: enumField(["BUSINESS", "BRANCH"]),
    targetId: { type: Schema.Types.ObjectId, required: true },
    actions: {
      type: [String],
      enum: [...actions],
      required: true,
      default: undefined,
    },
  },
  { _id: false, strict: "throw", versionKey: false }
);
