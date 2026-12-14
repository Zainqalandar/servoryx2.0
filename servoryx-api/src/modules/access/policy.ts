import type { ClientSession, HydratedDocument, Types } from 'mongoose';
import { AppError } from '../../shared/errors';
import type { Models, Records } from '../../shared/persistence/models';
import type { actions } from '../../shared/persistence/values';
import { isCompanyDiscoverable } from '../companies/eligibility';
import { matchesGrantScope } from './scope';

export type Actor = Pick<Records['accounts'], 'role' | 'status'> & {
  _id: Types.ObjectId;
};
export type Action = (typeof actions)[number];
export type Target = {
  scope: 'COMPANY' | 'BUSINESS' | 'BRANCH';
  targetId: Types.ObjectId;
};
type Company = Records['companies'] & { _id: Types.ObjectId };
type Membership = HydratedDocument<Records['companyMemberships']>;
type Options = {
  session?: ClientSession | null;
  verified?: boolean;
  activeTarget?: boolean;
  write?: boolean;
};
type BranchFilter = {
  companyId: Types.ObjectId;
  businessId: Types.ObjectId;
  active?: true;
  _id?: { $in: Types.ObjectId[] };
};

export const accessDenied = () =>
  new AppError(403, 'FORBIDDEN', 'This operation is not permitted.');

export async function fenceMembership(row: Membership, session: ClientSession) {
  row.accessRevision = (row.accessRevision ?? 0) + 1;
  await row.save({ session, timestamps: false });
}

export function createAccessPolicy(models: Models) {
  async function currentRole(
    actor: Actor,
    role = actor.role,
    session: ClientSession | null = null,
  ) {
    return (
      actor.role === role &&
      actor.status === 'ACTIVE' &&
      !!(await models.accounts
        .exists({ _id: actor._id, role, status: 'ACTIVE' })
        .session(session))
    );
  }

  async function ownedCompany(
    actor: Actor,
    options: Options & { includeInactive?: boolean } = {},
  ) {
    const session = options.session ?? null;
    if (!(await currentRole(actor, 'OWNER', session))) throw accessDenied();
    const company = await models.companies
      .findOne({ ownerId: actor._id })
      .session(session);
    if (!company) return null;
    if (
      (!options.includeInactive && !company.active) ||
      (options.verified && !isCompanyDiscoverable(company))
    )
      throw accessDenied();
    return company;
  }

  async function resolve(target: Target, session: ClientSession | null) {
    if (target.scope === 'COMPANY')
      return {
        scope: 'COMPANY' as const,
        targetId: target.targetId,
        companyId: target.targetId,
        active: true,
      };
    if (target.scope === 'BUSINESS') {
      const business = await models.businesses
        .findById(target.targetId)
        .session(session);
      return (
        business && {
          scope: 'BUSINESS' as const,
          targetId: business._id,
          companyId: business.companyId,
          active: business.active,
        }
      );
    }
    const branch = await models.branches
      .findById(target.targetId)
      .session(session);
    if (!branch) return null;
    const parent = await models.businesses
      .findOne({ _id: branch.businessId, companyId: branch.companyId })
      .session(session);
    return (
      parent && {
        scope: 'BRANCH' as const,
        targetId: branch._id,
        companyId: parent.companyId,
        businessId: parent._id,
        active: branch.active && parent.active,
      }
    );
  }

  async function membership(
    actor: Actor,
    company: Company,
    session: ClientSession | null,
  ) {
    if (actor.role !== 'MANAGER') return null;
    return models.companyMemberships
      .findOne({
        companyId: company._id,
        accountId: actor._id,
        status: 'ACTIVE',
      })
      .session(session);
  }

  async function allows(
    actor: Actor,
    target: Target,
    required: readonly Action[] | 'OWNER_ONLY',
    options: Options = {},
  ) {
    const session = options.session ?? null;
    if (!(await currentRole(actor, actor.role, session))) return false;
    const scope = await resolve(target, session);
    if (!scope) return false;
    const company = await models.companies
      .findById(scope.companyId)
      .session(session);
    if (
      !company?.active ||
      (options.verified && !isCompanyDiscoverable(company))
    )
      return false;
    if (options.activeTarget && !scope.active) return false;
    if (actor.role === 'OWNER') return company.ownerId.equals(actor._id);
    if (
      required === 'OWNER_ONLY' ||
      !required.length ||
      scope.scope === 'COMPANY'
    )
      return false;
    const row = await membership(actor, company, session);
    if (!row) return false;
    const grants = await models.accessGrants
      .find({
        membershipId: row._id,
        companyId: company._id,
        active: true,
        targetId: {
          $in:
            scope.scope === 'BRANCH'
              ? [scope.targetId, scope.businessId]
              : [scope.targetId],
        },
      })
      .session(session);
    if (
      !required.every(action =>
        grants.some(grant => matchesGrantScope(grant, action, scope)),
      )
    )
      return false;
    if (options.write) {
      if (!session?.inTransaction())
        throw new Error('Scoped writes require a transaction.');
      await fenceMembership(row, session);
    }
    return true;
  }

  /** Use the returned filter for lists, counts and aggregates before applying pagination. */
  async function branchFilter(
    actor: Actor,
    businessId: Types.ObjectId,
    action: Action,
    options: Options = {},
  ): Promise<BranchFilter> {
    const session = options.session ?? null;
    if (!(await currentRole(actor, actor.role, session))) throw accessDenied();
    const business = await models.businesses
      .findById(businessId)
      .session(session);
    if (!business) throw accessDenied();
    const company = await models.companies
      .findById(business.companyId)
      .session(session);
    if (
      !company?.active ||
      (options.verified && !isCompanyDiscoverable(company))
    )
      throw accessDenied();
    const filter = { companyId: company._id, businessId };
    if (actor.role === 'OWNER' && company.ownerId.equals(actor._id))
      return filter;
    const row = await membership(actor, company, session);
    if (!row || (options.activeTarget && !business.active))
      throw accessDenied();
    const grants = await models.accessGrants
      .find({
        membershipId: row._id,
        companyId: company._id,
        active: true,
        actions: action,
        $or: [{ scope: 'BUSINESS', targetId: businessId }, { scope: 'BRANCH' }],
      })
      .session(session);
    const businessGrant = grants.some(
      grant =>
        grant.scope === 'BUSINESS' &&
        matchesGrantScope(grant, action, {
          scope: 'BRANCH',
          targetId: businessId,
          businessId,
        }),
    );
    const active = options.activeTarget ? { active: true as const } : {};
    if (businessGrant) return { ...filter, ...active };
    const branchIds = grants
      .filter(
        grant =>
          grant.scope === 'BRANCH' &&
          matchesGrantScope(grant, action, {
            scope: 'BRANCH',
            targetId: grant.targetId,
            businessId,
          }),
      )
      .map(grant => grant.targetId);
    const scoped = { ...filter, ...active, _id: { $in: branchIds } };
    if (!(await models.branches.exists(scoped).session(session)))
      throw accessDenied();
    return scoped;
  }

  /** Effective direct grants across active memberships, before any scoped listing. */
  async function currentGrants(actor: Actor, action: Action, session: ClientSession) {
    if (!(await currentRole(actor, 'MANAGER', session))) throw accessDenied();
    const memberships = await models.companyMemberships
      .find({ accountId: actor._id, status: 'ACTIVE' }).session(session);
    const companies = await models.companies.find({
      _id: { $in: memberships.map(row => row.companyId) }, active: true,
    }).select('name').session(session);
    const names = new Map(companies.map(company => [String(company._id), company.name]));
    const pairs = memberships.filter(row => names.has(String(row.companyId)))
      .map(row => ({ membershipId: row._id, companyId: row.companyId }));
    if (!pairs.length) return [];
    const grants = await models.accessGrants.find({
      $or: pairs, active: true, actions: action,
    }).session(session);
    return grants.map(grant => ({
      scope: grant.scope,
      targetId: grant.targetId,
      companyId: grant.companyId,
      companyName: names.get(String(grant.companyId))!,
    }));
  }

  return { currentRole, ownedCompany, resolve, allows, branchFilter, currentGrants };
}
