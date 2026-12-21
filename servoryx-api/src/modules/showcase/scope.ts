import type { ClientSession, Types } from "mongoose";
import { z } from "zod";
import { recordId } from "../../shared/contracts";
import type { Models } from "../../shared/persistence/models";
import type { Target } from "../access/policy";
import { availableBusinessProfile } from "../discovery/pipelines";

export const scopeName = z.enum(["BUSINESS"]);
export const showcaseKind = z.enum(["products"]);
export type ShowcaseKind = z.infer<typeof showcaseKind>;
export const showcaseParams = z.strictObject({
  kind: showcaseKind,
  scope: scopeName,
  targetId: recordId,
});
export type ShowcaseScope = z.infer<typeof showcaseParams>;

export async function publicShowcaseScope(
  models: Models,
  target: Target,
  session?: ClientSession
) {
  if (target.scope !== "BUSINESS") return [];
  const query = models.businesses
    .aggregate<{
      _id: Types.ObjectId;
      name: string;
      companyId: Types.ObjectId;
    }>([
      ...availableBusinessProfile(target.targetId),
      { $project: { _id: 1, name: 1, companyId: 1 } },
    ])
    .option({ maxTimeMS: 8000 });
  return (
    session ? query.session(session) : query.readConcern("snapshot")
  ).exec();
}
