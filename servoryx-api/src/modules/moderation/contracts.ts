import { z } from "zod";
import { recordId } from "../../shared/contracts";
import { businessTypes, text } from "../../shared/persistence/values";
import { paginationSchema } from "../../shared/pagination";
import { reportStatuses, reportTargets } from "../engagement/schemas";

export const recordKinds = [
  "ACCOUNT",
  "COMPANY",
  "BUSINESS",
  "BRANCH",
  "SERVICE",
  "PRODUCT",
  "CATEGORY",
] as const;
export const recordKind = z.enum(recordKinds);
export const reportTarget = z.enum(reportTargets);
export const reportStatus = z.enum(reportStatuses);
export const state = z.enum([
  "ACTIVE",
  "BLOCKED",
  "DISABLED",
  "VISIBLE",
  "HIDDEN",
  "REMOVED",
]);
export const note = text(1000);
export const idParams = z.strictObject({ id: recordId });
export const recordParams = idParams.extend({ kind: recordKind });
export const kindParams = z.strictObject({ kind: recordKind });
export const reportsQuery = paginationSchema.extend({
  status: reportStatus.optional(),
});
export const recordsQuery = paginationSchema.extend({
  parentId: recordId.optional(),
  q: text(160).transform((value) => value.toLowerCase()).optional(),
});

export const reportInput = z
  .strictObject({
    targetType: reportTarget,
    targetId: recordId,
    contextId: recordId.optional(),
    reason: text(2000),
    requestKey: z.uuid().transform((value) => value.toLowerCase()),
  })
  .refine(
    (value) =>
      value.targetType === "ACCOUNT"
        ? !!value.contextId
        : value.contextId === undefined || value.targetType === "SERVICE",
    {
      path: ["contextId"],
      message:
        "Account complaints require an inquiry. Service complaints can identify a branch.",
    }
  );
export const recordDecision = z.strictObject({
  expectedState: state,
  state,
  note,
});
export const reportDecision = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("START"),
    expectedStatus: z.literal("OPEN"),
    note,
  }),
  z.strictObject({
    action: z.literal("RESOLVE"),
    expectedStatus: z.literal("UNDER_REVIEW"),
    note,
    moderation: recordDecision.omit({ note: true }).optional(),
  }),
  z.strictObject({
    action: z.literal("DISMISS"),
    expectedStatus: z.literal("UNDER_REVIEW"),
    note,
  }),
]);
export const categoryInput = z.strictObject({
  businessType: z.enum(businessTypes),
  name: text(120),
});
export const categoryEdit = z.strictObject({
  name: text(120),
  expectedName: text(120),
  note,
});
