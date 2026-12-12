import type { Types } from 'mongoose';
import type { z } from 'zod';
import { grantValue, type actions } from '../../shared/persistence/values';

/** Structural matching. The access policy checks live actor, company, membership and grant state. */
export function matchesGrantScope(
  grant: z.output<typeof grantValue>,
  action: (typeof actions)[number],
  target: {
    scope: 'BUSINESS' | 'BRANCH';
    targetId: Types.ObjectId;
    businessId?: Types.ObjectId;
  },
): boolean {
  grantValue.parse({
    scope: grant.scope,
    targetId: grant.targetId,
    actions: grant.actions,
  });
  if (!grant.actions.includes(action)) return false;
  if (
    ['CATALOGUE_MANAGE', 'PRODUCT_MANAGE'].includes(action) &&
    target.scope !== 'BUSINESS'
  )
    return false;
  if (target.scope === 'BUSINESS')
    return grant.scope === 'BUSINESS' && grant.targetId.equals(target.targetId);
  return grant.scope === 'BRANCH'
    ? grant.targetId.equals(target.targetId)
    : !!target.businessId && grant.targetId.equals(target.businessId);
}
