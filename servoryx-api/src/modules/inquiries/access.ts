import type { ClientSession, Types } from 'mongoose';
import type { Models, Records } from '../../shared/persistence/models';
import { moneyValue } from '../../shared/persistence/values';
import { createAccessPolicy, type Actor } from '../access/policy';
import { discoverableCompany } from '../companies/eligibility';

export function conversationAccess(models: Models) {
  const policy = createAccessPolicy(models);
  return async (
    actor: Actor,
    inquiry: Pick<Records['inquiries'], 'branchId' | 'customerId'>,
    mode: 'read' | 'reply' | 'send',
    session: ClientSession | null = null,
  ) => {
    if (actor.role === 'CUSTOMER')
      return (
        inquiry.customerId.equals(actor._id) &&
        policy.currentRole(actor, 'CUSTOMER', session)
      );
    return policy.allows(
      actor,
      { scope: 'BRANCH', targetId: inquiry.branchId },
      mode === 'read' ? ['INQUIRY_READ'] : ['INQUIRY_READ', 'INQUIRY_REPLY'],
      { session, verified: mode !== 'read', write: mode === 'send' },
    );
  };
}

/** The public visibility and price rules apply to new conversations and their staged uploads. */
export async function availableOffering(
  models: Models,
  id: string | Types.ObjectId,
  session: ClientSession | null,
) {
  const link = await models.branchServices
    .findOne({ _id: id, enabled: true })
    .session(session);
  if (!link) return null;

  const company = await models.companies
    .exists({ _id: link.companyId, ...discoverableCompany })
    .session(session);
  if (!company) return null;

  const scope = {
    companyId: link.companyId,
    businessId: link.businessId,
    active: true,
  };
  const business = await models.businesses
    .exists({ _id: link.businessId, companyId: link.companyId, active: true })
    .session(session);
  const branch = await models.branches
    .findOne({ _id: link.branchId, ...scope })
    .session(session);
  const service = await models.services
    .findOne({ _id: link.serviceId, ...scope })
    .session(session);
  if (!business || !branch || !service) return null;

  const price = link.overridePrice ?? service.basePrice;
  return price?.currencyCode === branch.priceCurrencyCode &&
    moneyValue.safeParse({
      amount: price.amount,
      currencyCode: price.currencyCode,
    }).success
    ? link
    : null;
}
