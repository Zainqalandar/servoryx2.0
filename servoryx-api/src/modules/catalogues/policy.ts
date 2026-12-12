import type { Types } from 'mongoose';
import { AppError } from '../../shared/errors';
import type { Actor } from '../media/access';
import type { Records } from '../../shared/persistence/models';
import { isCompanyDiscoverable } from '../companies/eligibility';

type Company = Pick<
  Records['companies'],
  'ownerId' | 'active' | 'verificationStatus'
> & { _id: Types.ObjectId };
export type CatalogueScope =
  | { scope: 'COMPANY'; companyId: Types.ObjectId; action: 'OWNER_ONLY' }
  | {
      scope: 'BUSINESS';
      companyId: Types.ObjectId;
      targetId: Types.ObjectId;
      action: 'OWNER_ONLY' | 'CATALOGUE_MANAGE';
    }
  | {
      scope: 'BRANCH';
      companyId: Types.ObjectId;
      targetId: Types.ObjectId;
      businessId: Types.ObjectId;
      action:
        | 'OWNER_ONLY'
        | 'BRANCH_READ'
        | 'BRANCH_UPDATE'
        | 'BRANCH_SERVICE_MANAGE';
    };

export function catalogueDenied() {
  return new AppError(
    403,
    'FORBIDDEN',
    'This catalogue operation is not permitted.',
  );
}

/** P09 can evaluate current Manager grants against this server-resolved action and scope. */
export function authorizeCatalogue(
  actor: Actor,
  company: Company,
  target: CatalogueScope,
) {
  if (
    actor.role !== 'OWNER' ||
    actor.status !== 'ACTIVE' ||
    !company.ownerId.equals(actor._id) ||
    !company._id.equals(target.companyId) ||
    !isCompanyDiscoverable(company)
  )
    throw catalogueDenied();
}
