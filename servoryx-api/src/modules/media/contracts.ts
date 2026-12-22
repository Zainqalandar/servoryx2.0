import { z } from "zod";
import { assetIdentifier } from "../../shared/persistence/values";
import { paginationSchema, parsePagination } from "../../shared/pagination";
import { mediaPurposes } from "../infrastructure/schemas";

const id = z.string().regex(/^[a-f0-9]{24}$/);
const scopes = {
  purpose: z.enum(mediaPurposes),
  businessId: id.optional(),
  inquiryId: id.optional(),
  branchServiceId: id.optional(),
};
function validateScope(
  input: z.infer<z.ZodObject<typeof scopes>>,
  ctx: z.RefinementCtx
) {
  const catalogue = ["SERVICE_IMAGE", "PRODUCT_IMAGE"].includes(input.purpose);
  const chat = input.purpose === "CHAT_IMAGE" || input.purpose === "CHAT_VOICE";
  if (input.purpose === "CHAT_VOICE" && !input.inquiryId)
    ctx.addIssue({
      code: "custom",
      path: ["inquiryId"],
      message: "Voice notes require an existing inquiry.",
    });
  if (catalogue ? !input.businessId : Boolean(input.businessId))
    ctx.addIssue({
      code: "custom",
      path: ["businessId"],
      message: "Invalid business scope.",
    });
  if (
    chat
      ? Boolean(input.inquiryId) === Boolean(input.branchServiceId)
      : Boolean(input.inquiryId || input.branchServiceId)
  )
    ctx.addIssue({
      code: "custom",
      path: ["inquiryId"],
      message: "Invalid conversation scope.",
    });
}
export const uploadInput = z
  .strictObject({ ...scopes, requestKey: z.uuid() })
  .superRefine(validateScope);
const listInput = z
  .strictObject({ ...scopes, ...paginationSchema.shape })
  .superRefine(validateScope);
export function parseStagedQuery(input: unknown) {
  const { limit, cursor, ...scope } = listInput.parse(input);
  const pagination = parsePagination({
    limit: String(limit),
    ...(cursor ? { cursor } : {}),
  });
  return { scope, ...pagination };
}
export const assetParams = z.strictObject({ assetId: assetIdentifier });
export type UploadInput = z.infer<typeof uploadInput>;
export const imageLimit = 5 * 1024 * 1024;
export const documentLimit = 10 * 1024 * 1024;
export const accessSeconds = 60;
