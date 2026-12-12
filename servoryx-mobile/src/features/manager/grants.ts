import {
  actionLabel,
  type Action,
  type GrantInput,
  type ScopedGrant,
} from './accessApi';

const needsBranch = new Set<Action>([
  'BRANCH_UPDATE',
  'BRANCH_SERVICE_MANAGE',
  'CATALOGUE_MANAGE',
  'PRODUCT_MANAGE',
  'POST_MANAGE',
]);
export const actions = Object.keys(actionLabel) as Action[];
export function targetActions(scope: GrantInput['scope']) {
  return actions.filter(
    action =>
      scope === 'BUSINESS' ||
      !['CATALOGUE_MANAGE', 'PRODUCT_MANAGE'].includes(action),
  );
}
export const targetKey = (target: Pick<GrantInput, 'scope' | 'targetId'>) =>
  target.scope + ':' + target.targetId;

export function toggleAction(current: Action[], action: Action) {
  const next = new Set(current);
  if (next.delete(action)) {
    if (action === 'BRANCH_READ')
      for (const dependent of needsBranch) next.delete(dependent);
    if (action === 'INQUIRY_READ') next.delete('INQUIRY_REPLY');
  } else {
    next.add(action);
    if (needsBranch.has(action)) next.add('BRANCH_READ');
    if (action === 'INQUIRY_REPLY') next.add('INQUIRY_READ');
  }
  return actions.filter(value => next.has(value));
}

export function hasGrant(
  grants: ScopedGrant[],
  action: Action,
  businessId: string,
  branchId?: string,
) {
  if (
    branchId &&
    (action === 'CATALOGUE_MANAGE' || action === 'PRODUCT_MANAGE')
  )
    return false;
  return grants.some(
    grant =>
      grant.active &&
      grant.targetAvailable &&
      grant.businessId === businessId &&
      grant.actions.includes(action) &&
      (grant.scope === 'BUSINESS' ||
        (!!branchId && grant.targetId === branchId)),
  );
}

export const operatingBranches = (grants: ScopedGrant[], businessId: string) =>
  grants.some(
    grant =>
      grant.active &&
      grant.targetAvailable &&
      grant.businessId === businessId &&
      grant.actions.includes('BRANCH_READ'),
  );
