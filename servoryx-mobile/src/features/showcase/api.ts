import { z } from 'zod';
import { send } from '../../services/http';
import { authorized } from '../../services/session';
import { money as moneySchema, pageSchema, recordId } from '../owner/contracts';
import { mediaReferenceSchema } from '../media/mediaApi';

export type ShowcaseTarget =
  | { kind: 'products'; scope: 'BUSINESS'; targetId: string }
  | {
      kind: 'portfolio';
      scope: 'COMPANY' | 'BUSINESS' | 'BRANCH';
      targetId: string;
    };
export type ShowcaseRecord = ShowcaseTarget & { id: string };
export type ShowcaseDraft = ShowcaseTarget & { id?: string };

const assetId = mediaReferenceSchema.shape.assetId;
const photo = mediaReferenceSchema.extend({
  resourceType: z.literal('image'),
  visibility: z.literal('PUBLIC'),
});
const common = z.object({
  id: recordId,
  createdAt: z.iso.datetime({ precision: 3 }),
});
const product = common.extend({
  name: z.string(),
  description: z.string(),
  image: photo,
  price: moneySchema.nullable(),
});
const post = common.extend({
  caption: z.string(),
  media: z.array(photo).min(1).max(10),
});
const management = {
  active: z.boolean(),
  status: z.enum(['ACTIVE', 'HIDDEN']),
};
const published = z.union([product, post]);
const managed = z.union([product.extend(management), post.extend(management)]);
const scopeName = z.object({ scopeName: z.string() });
const list = pageSchema(published).extend(scopeName.shape);
const managedList = pageSchema(managed).extend(scopeName.shape);
const detail = scopeName.extend({ item: published });
const managedDetail = scopeName.extend({ item: managed });

export const productInput = z.object({
  name: z.string().trim().min(1, 'Enter the product name.').max(160),
  description: z.string().trim().min(1, 'Enter a description.').max(4000),
  imageAssetId: assetId,
  price: moneySchema.nullable(),
});
export const postInput = z.object({
  caption: z.string().trim().min(1, 'Enter a caption.').max(4000),
  mediaAssetIds: z.array(assetId).min(1).max(10),
});
export type ShowcaseInput =
  | z.infer<typeof productInput>
  | z.infer<typeof postInput>;
export type ShowcaseItem = z.infer<typeof published>;
export type ManagedItem = z.infer<typeof managed>;
const path = (
  { kind, scope, targetId }: ShowcaseTarget,
  privateView: boolean,
) =>
  (privateView ? '/company/showcase/' : '/public/showcase/') +
  kind +
  '/' +
  scope +
  '/' +
  recordId.parse(targetId);
const record = (target: ShowcaseRecord, privateView: boolean) =>
  path(target, privateView) + '/' + recordId.parse(target.id);
export const showcaseKey = (target: ShowcaseTarget, account: string | null) =>
  ['showcase', account, target.kind, target.scope, target.targetId] as const;

export const showcaseApi = {
  publicList: (
    target: ShowcaseTarget,
    cursor: string | null,
    signal: AbortSignal,
    limit?: number,
  ) =>
    send(list, {
      url: path(target, false),
      params: { cursor, ...(limit === undefined ? {} : { limit }) },
      signal,
    }),
  managedList: (
    target: ShowcaseTarget,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(managedList, {
      url: path(target, true),
      params: { cursor },
      signal,
    }),
  publicDetail: (target: ShowcaseRecord, signal: AbortSignal) =>
    send(detail, { url: record(target, false), signal }),
  managedDetail: (target: ShowcaseRecord, signal: AbortSignal) =>
    authorized(managedDetail, { url: record(target, true), signal }),
  save: (
    target: ShowcaseDraft,
    data: ShowcaseInput,
    key: string,
    signal: AbortSignal,
  ) =>
    authorized(
      managed,
      target.id
        ? {
            url: record({ ...target, id: target.id }, true),
            method: 'PUT',
            data,
            signal,
          }
        : {
            url: path(target, true),
            method: 'POST',
            data: { ...data, requestKey: key },
            signal,
          },
    ),
  publish: (target: ShowcaseRecord, active: boolean, signal: AbortSignal) =>
    authorized(z.undefined(), {
      url: record(target, true) + '/visibility',
      method: 'PATCH',
      data: { active },
      signal,
    }),
  remove: (target: ShowcaseRecord, signal: AbortSignal) =>
    authorized(z.undefined(), {
      url: record(target, true),
      method: 'DELETE',
      signal,
    }),
};
