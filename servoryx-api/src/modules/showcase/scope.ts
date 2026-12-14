import type { ClientSession, Types } from 'mongoose';
import { z } from 'zod';
import { recordId } from '../../shared/contracts';
import type { Models } from '../../shared/persistence/models';
import type { Target } from '../access/policy';
import {
  availableBranchProfile,
  availableBusinessProfile,
  availableCompanyProfile,
} from '../discovery/pipelines';

export const scopeName = z.enum(['COMPANY', 'BUSINESS', 'BRANCH']);
export const showcaseKind = z.enum(['products', 'portfolio']);
export type ShowcaseKind = z.infer<typeof showcaseKind>;
export const showcaseParams = z
  .strictObject({
    kind: showcaseKind,
    scope: scopeName,
    targetId: recordId,
  })
  .refine(value => value.kind === 'portfolio' || value.scope === 'BUSINESS', {
    path: ['scope'],
    message: 'Products belong to a business.',
  });
export type ShowcaseScope = z.infer<typeof showcaseParams>;

export function showcaseAction(kind: ShowcaseKind) {
  return kind === 'products' ? 'PRODUCT_MANAGE' : 'POST_MANAGE';
}

export function publicShowcaseScope(
  models: Models,
  target: Target,
  session?: ClientSession,
) {
  const { scope, targetId } = target;
  const pipeline =
    scope === 'COMPANY'
      ? availableCompanyProfile(targetId)
      : scope === 'BUSINESS'
      ? availableBusinessProfile(targetId)
      : availableBranchProfile(targetId);
  const parents =
    scope === 'COMPANY'
      ? models.companies
      : scope === 'BUSINESS'
      ? models.businesses
      : models.branches;
  const query = parents
    .aggregate<{
      _id: Types.ObjectId;
      name: string;
      companyId: Types.ObjectId;
    }>([
      ...pipeline,
      {
        $project: {
          _id: 1,
          name: 1,
          companyId: scope === 'COMPANY' ? '$_id' : 1,
        },
      },
    ])
    .option({ maxTimeMS: 8000 });
  return (
    session ? query.session(session) : query.readConcern('snapshot')
  ).exec();
}
