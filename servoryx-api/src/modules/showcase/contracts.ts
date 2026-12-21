import { z } from "zod";
import { moneySchema } from "../../shared/contracts";
import { assetIdentifier, text } from "../../shared/persistence/values";

export const productInput = z.strictObject({
  name: text(160),
  description: text(4000),
  imageAssetId: assetIdentifier,
  price: moneySchema.nullish().transform((value) => value ?? null),
});
export const createProduct = productInput.extend({ requestKey: z.uuid() });
export const visibilityInput = z.strictObject({ active: z.boolean() });
export type ContentInput = z.infer<typeof productInput>;
