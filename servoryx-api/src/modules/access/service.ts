import { randomBytes, createHash } from 'node:crypto';
import mongoose, {
  type Types,
  type Connection,
  type ClientSession,
} from 'mongoose';
import type { z } from 'zod';
import { AppError } from '../../shared/errors';
import { toUtcDate } from '../../shared/contracts';
import { cursorPage, type parsePagination } from '../../shared/pagination';
import {
  inTransaction,
  type Records,
  type Models,
} from '../../shared/persistence/models';
import { grantValue } from '../../shared/persistence/values';
import { hashPassword } from '../auth/password';
import { isCompanyDiscoverable } from '../companies/eligibility';
import {
  accessDenied,
  createAccessPolicy,
  fenceMembership,
  type Actor,
} from './policy';
import type { enrollInput, issueInput } from './contracts';

type Row<K extends keyof Records> = Records[K] & { _id: Types.ObjectId };
type Grant = z.output<typeof grantValue>;
type Page = ReturnType<typeof parsePagination>;
const newest = { createdAt: -1, _id: -1 } as const;
const missing = () =>
  new AppError(404, 'NOT_FOUND', 'This access record was not found.');
const unavailable = () =>
  new AppError(404, 'NOT_FOUND', 'This invitation is unavailable.');
const conflict = () =>
  new AppError(409, 'CONFLICT', 'The account or invitation is already in use.');
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
function after(page: Page) {
  if (!page.cursor) return {};
  const createdAt = new Date(page.cursor.createdAt);
  return {
    $or: [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new mongoose.Types.ObjectId(page.cursor.id) } },
    ],
  };
}
function resultPage<T extends { _id: Types.ObjectId; createdAt: Date }, D>(
  rows: T[],
  page: Page,
  dto: (value: T) => D,
) {
  const result = cursorPage(rows, page.limit, row => ({
    v: 1,
    id: String(row._id),
    createdAt: toUtcDate(row.createdAt),
  }));
  return { items: result.items.map(dto), page: result.page };
}
const grantInputDto = (entry: Grant) => ({
  scope: entry.scope,
  targetId: String(entry.targetId),
  actions: [...entry.actions],
});
function grantDto(row: Row<'accessGrants'>) {
  return { id: String(row._id), ...grantInputDto(row), active: row.active };
}
function invitationDto(row: Row<'managerInvitations'>) {
  return {
    id: String(row._id),
    invitedEmail: row.invitedEmail,
    status:
      row.status === 'PENDING' && row.expiresAt <= new Date()
        ? ('EXPIRED' as const)
        : row.status,
    expiresAt: toUtcDate(row.expiresAt),
    createdAt: toUtcDate(row.createdAt),
    grants: row.proposedGrants.map(grantInputDto),
  };
}
function membershipDto(row: Row<'companyMemberships'>) {
  return {
    id: String(row._id),
    companyId: String(row.companyId),
    accountId: String(row.accountId),
    status: row.status,
    createdAt: toUtcDate(row.createdAt),
  };
}

export function createManagerAccessService(
  connection: Connection,
  models: Models,
  permissionChanged?: (accountId: string, companyId: string) => void,
  appLinkOrigin?: string,
) {
  const policy = createAccessPolicy(models);
  async function ownerCompany(
    actor: Actor,
    session: ClientSession | null = null,
  ) {
    const company = await policy.ownedCompany(actor, {
      session,
      verified: true,
    });
    if (!company) throw accessDenied();
    return company;
  }

  async function validateTargets(
    companyId: Types.ObjectId,
    grants: readonly Grant[],
    session: ClientSession,
  ) {
    for (const grant of grants) {
      const target = await policy.resolve(grant, session);
      if (!target?.active || !target.companyId.equals(companyId))
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          'An access target is outside this company or inactive.',
        );
    }
  }

  // Keep expiry cleanup committed before reusing a slot in the pending-only unique index.
  async function expireFor(actor: Actor, email: string) {
    return inTransaction(connection, async session => {
      const company = await ownerCompany(actor, session);
      const old = await models.managerInvitations
        .findOne({
          companyId: company._id,
          invitedEmail: email,
          status: 'PENDING',
          expiresAt: { $lte: new Date() },
        })
        .session(session);
      if (old) {
        old.status = 'EXPIRED';
        await old.save({ session });
      }
    });
  }

  async function issue(
    actor: Actor,
    input: z.infer<typeof issueInput>,
    requestId: string,
  ) {
    await expireFor(actor, input.email);
    const token = randomBytes(32).toString('base64url');
    // The one-time credential only leaves the API after the transaction commits.
    const invitation = await inTransaction(connection, async session => {
      const company = await ownerCompany(actor, session);
      const candidate = await models.accounts
        .findOne({ normalizedEmail: input.email })
        .session(session);
      if (
        candidate &&
        (candidate.role !== 'MANAGER' ||
          candidate.status !== 'ACTIVE' ||
          (await models.companyMemberships
            .exists({
              companyId: company._id,
              accountId: candidate._id,
              status: 'ACTIVE',
            })
            .session(session)))
      )
        throw conflict();
      await validateTargets(company._id, input.grants, session);
      const row = await new models.managerInvitations({
        companyId: company._id,
        invitedBy: actor._id,
        invitedEmail: input.email,
        tokenHash: digest(token),
        proposedGrants: input.grants,
        expiresAt: new Date(Date.now() + input.expiresInHours * 3600000),
      }).save({ session });
      await new models.auditLogs({
        actorId: actor._id,
        action: 'INVITATION_ISSUED',
        targetType: 'INVITATION',
        targetId: row._id,
        newState: 'PENDING',
        requestId,
      }).save({ session });
      return invitationDto(row);
    });
    return {
      invitation,
      inviteToken: token,
      invitationLink:
        (appLinkOrigin
          ? `${appLinkOrigin}/company/manager-invite`
          : 'servoryx-company://manager-invite') + `#token=${token}`,
    };
  }

  async function listInvitations(actor: Actor, page: Page) {
    const company = await ownerCompany(actor);
    const items = await models.managerInvitations
      .find({ companyId: company._id, ...after(page) })
      .sort(newest)
      .limit(page.limit + 1);
    return resultPage(items, page, invitationDto);
  }

  async function revokeInvitation(actor: Actor, id: string, requestId: string) {
    await inTransaction(connection, async session => {
      const company = await ownerCompany(actor, session);
      const row = await models.managerInvitations
        .findOne({ _id: id, companyId: company._id })
        .session(session);
      if (!row) throw missing();
      if (row.status === 'REVOKED' || row.status === 'EXPIRED') return;
      if (row.status !== 'PENDING') throw conflict();
      row.status = row.expiresAt <= new Date() ? 'EXPIRED' : 'REVOKED';
      await row.save({ session });
      await new models.auditLogs({
        actorId: actor._id,
        action: 'INVITATION_REVOKED',
        targetType: 'INVITATION',
        targetId: row._id,
        previousState: 'PENDING',
        newState: row.status,
        requestId,
      }).save({ session });
    });
  }

  async function validInvitation(
    tokenHash: string,
    email: string,
    session: ClientSession | null,
  ) {
    const row = await models.managerInvitations
      .findOne({
        tokenHash,
        invitedEmail: email,
        status: 'PENDING',
        expiresAt: { $gt: new Date() },
      })
      .session(session);
    if (!row) throw unavailable();
    const company = await models.companies
      .findById(row.companyId)
      .session(session);
    const issuer = await models.accounts
      .exists({ _id: row.invitedBy, role: 'OWNER', status: 'ACTIVE' })
      .session(session);
    if (
      !company ||
      !isCompanyDiscoverable(company) ||
      !issuer ||
      !company.ownerId.equals(row.invitedBy)
    )
      throw unavailable();
    return row;
  }

  async function activate(
    invite: mongoose.HydratedDocument<Records['managerInvitations']>,
    accountId: Types.ObjectId,
    session: ClientSession,
    requestId: string,
  ) {
    await validateTargets(invite.companyId, invite.proposedGrants, session);
    const key = { companyId: invite.companyId, accountId };
    let member = await models.companyMemberships.findOne(key).session(session);
    if (member?.status === 'ACTIVE') throw conflict();
    const acceptedAt = new Date();
    if (acceptedAt >= invite.expiresAt) throw unavailable();
    invite.status = 'ACCEPTED';
    invite.acceptedBy = accountId;
    invite.acceptedAt = acceptedAt;
    await invite.save({ session });

    if (member) {
      member.status = 'ACTIVE';
      await fenceMembership(member, session);
    } else member = await new models.companyMemberships(key).save({ session });

    const oldGrants = await models.accessGrants
      .find({ membershipId: member._id, active: true })
      .session(session);
    for (const grant of oldGrants) {
      grant.active = false;
      await grant.save({ session });
    }
    const grants = [];
    for (const proposed of invite.proposedGrants) {
      const grant = await writeGrant(member, proposed, session);
      grants.push(grantDto(grant));
    }
    await new models.auditLogs({
      actorId: accountId,
      action: 'INVITATION_ACCEPTED',
      targetType: 'INVITATION',
      targetId: invite._id,
      previousState: 'PENDING',
      newState: 'ACCEPTED',
      requestId,
    }).save({ session });
    await new models.pendingEvents({
      subjectId: invite._id,
      type: 'INVITATION_ACCEPTED',
    }).save({ session });
    return { membership: membershipDto(member), grants };
  }

  async function enroll(input: z.infer<typeof enrollInput>, requestId: string) {
    const tokenHash = digest(input.token);
    await validInvitation(tokenHash, input.email, null);
    const credentialHash = await hashPassword(input.password);
    try {
      return await inTransaction(connection, async session => {
        const invite = await validInvitation(tokenHash, input.email, session);
        if (
          await models.accounts
            .exists({ normalizedEmail: input.email })
            .session(session)
        )
          throw conflict();
        const manager = await new models.accounts({
          name: input.name,
          normalizedEmail: input.email,
          credentialHash,
          role: 'MANAGER',
        }).save({ session });
        return activate(invite, manager._id, session, requestId);
      });
    } catch (error) {
      if (
        error instanceof mongoose.mongo.MongoServerError &&
        error.code === 11000
      )
        throw conflict();
      throw error;
    }
  }

  async function accept(actor: Actor, token: string, requestId: string) {
    return inTransaction(connection, async session => {
      if (actor.role !== 'MANAGER') throw accessDenied();
      const account = await models.accounts
        .findOne({ _id: actor._id, role: 'MANAGER', status: 'ACTIVE' })
        .session(session);
      if (!account) throw accessDenied();
      const row = await validInvitation(
        digest(token),
        account.normalizedEmail,
        session,
      );
      return activate(row, account._id, session, requestId);
    });
  }

  async function ownerMember(
    actor: Actor,
    id: string,
    session: ClientSession | null = null,
  ) {
    const company = await ownerCompany(actor, session);
    const row = await models.companyMemberships
      .findOne({ _id: id, companyId: company._id })
      .session(session);
    if (!row) throw missing();
    return row;
  }

  async function listMemberships(actor: Actor, page: Page) {
    const company = await ownerCompany(actor);
    const rows = await models.companyMemberships
      .find({ companyId: company._id, ...after(page) })
      .sort(newest)
      .limit(page.limit + 1);
    const accounts = await models.accounts.find({
      _id: { $in: rows.map(row => row.accountId) },
    });
    const byId = new Map(accounts.map(row => [String(row._id), row]));
    return resultPage(rows, page, row => {
      const account = byId.get(String(row.accountId));
      return {
        ...membershipDto(row),
        name: account?.name ?? null,
        email: account?.normalizedEmail ?? null,
      };
    });
  }

  async function myMemberships(actor: Actor, page: Page) {
    if (!(await policy.currentRole(actor, 'MANAGER'))) throw accessDenied();
    const rows = await models.companyMemberships.aggregate<
      Row<'companyMemberships'> & { companyName: string }
    >([
      { $match: { accountId: actor._id, status: 'ACTIVE', ...after(page) } },
      { $sort: newest },
      {
        $lookup: {
          from: 'companies',
          localField: 'companyId',
          foreignField: '_id',
          as: 'company',
        },
      },
      { $unwind: '$company' },
      { $match: { 'company.active': true } },
      { $limit: page.limit + 1 },
      {
        $project: {
          _id: 1,
          companyId: 1,
          accountId: 1,
          status: 1,
          createdAt: 1,
          companyName: '$company.name',
        },
      },
    ]);
    return resultPage(rows, page, row => ({
      ...membershipDto(row),
      companyName: row.companyName,
    }));
  }

  async function listGrants(
    actor: Actor,
    id: string,
    page: Page,
    self: boolean,
  ) {
    return inTransaction(connection, async session => {
      let row: Row<'companyMemberships'> | null;
      if (self) {
        if (!(await policy.currentRole(actor, 'MANAGER', session)))
          throw accessDenied();
        row = await models.companyMemberships
          .findOne({ _id: id, accountId: actor._id, status: 'ACTIVE' })
          .session(session);
        if (
          !row ||
          !(await models.companies
            .exists({ _id: row.companyId, active: true })
            .session(session))
        )
          throw missing();
      } else row = await ownerMember(actor, id, session);
      const grants = await models.accessGrants
        .find({
          membershipId: row._id,
          companyId: row.companyId,
          ...(self ? { active: true } : {}),
          ...after(page),
        })
        .sort(newest)
        .limit(page.limit + 1)
        .session(session);
      const branches = await models.branches
        .find({
          companyId: row.companyId,
          _id: {
            $in: grants
              .filter(grant => grant.scope === 'BRANCH')
              .map(grant => grant.targetId),
          },
        })
        .select('businessId name active')
        .session(session);
      const byBranch = new Map(
        branches.map(branch => [String(branch._id), branch]),
      );
      const businesses = await models.businesses
        .find({
          companyId: row.companyId,
          _id: {
            $in: [
              ...grants
                .filter(grant => grant.scope === 'BUSINESS')
                .map(grant => grant.targetId),
              ...branches.map(branch => branch.businessId),
            ],
          },
        })
        .select('name type active')
        .session(session);
      const byBusiness = new Map(
        businesses.map(business => [String(business._id), business]),
      );
      return resultPage(grants, page, grant => {
        const targetId = String(grant.targetId);
        const branch =
          grant.scope === 'BRANCH' ? byBranch.get(targetId) : undefined;
        const businessId =
          grant.scope === 'BUSINESS'
            ? targetId
            : branch
            ? String(branch.businessId)
            : null;
        const parent = businessId ? byBusiness.get(businessId) : undefined;
        return {
          ...grantDto(grant),
          businessId,
          businessName: parent?.name ?? null,
          businessType: parent?.type ?? null,
          targetName:
            grant.scope === 'BRANCH'
              ? branch?.name ?? null
              : parent?.name ?? null,
          targetAvailable:
            !!parent?.active &&
            (grant.scope === 'BUSINESS' || !!branch?.active),
        };
      });
    });
  }

  async function writeGrant(
    member: Row<'companyMemberships'>,
    input: Grant,
    session: ClientSession,
  ) {
    const key = {
      membershipId: member._id,
      companyId: member.companyId,
      scope: input.scope,
      targetId: input.targetId,
    };
    const row =
      (await models.accessGrants.findOne(key).session(session)) ??
      new models.accessGrants(key);
    row.actions = input.actions;
    row.active = true;
    return row.save({ session });
  }

  async function setGrant(
    actor: Actor,
    id: string,
    input: Grant,
    requestId: string,
  ) {
    const result = await inTransaction(connection, async session => {
      const member = await ownerMember(actor, id, session);
      if (
        member.status !== 'ACTIVE' ||
        !(await models.accounts
          .exists({ _id: member.accountId, role: 'MANAGER', status: 'ACTIVE' })
          .session(session))
      )
        throw conflict();
      await validateTargets(member.companyId, [input], session);
      await fenceMembership(member, session);
      const target = { scope: input.scope, targetId: input.targetId };
      const prior = await models.accessGrants
        .findOne({ membershipId: member._id, ...target })
        .session(session);
      if (
        (!prior || !prior.active) &&
        (await models.accessGrants
          .countDocuments({
            membershipId: member._id,
            active: true,
          })
          .session(session)) >= 100
      )
        throw new AppError(
          409,
          'CONFLICT',
          'This membership has reached its active grant limit.',
        );
      if (
        prior?.active &&
        prior.actions.length === input.actions.length &&
        prior.actions.every(action => input.actions.includes(action))
      )
        return { grant: grantDto(prior) };
      const grant = await writeGrant(member, input, session);
      const audit = await new models.auditLogs({
        actorId: actor._id,
        action: 'GRANT_CHANGED',
        targetType: 'GRANT',
        targetId: grant._id,
        ...(prior
          ? { previousState: prior.active ? 'ACTIVE' : 'REVOKED' }
          : {}),
        newState: 'ACTIVE',
        requestId,
      }).save({ session });
      await new models.pendingEvents({ subjectId: audit._id, type: 'GRANT_CHANGED' }).save({ session });
      return {
        grant: grantDto(grant),
        affected: {
          accountId: String(member.accountId),
          companyId: String(member.companyId),
        },
      };
    });
    if (result.affected)
      permissionChanged?.(result.affected.accountId, result.affected.companyId);
    return result.grant;
  }

  async function revokeGrant(
    actor: Actor,
    memberId: string,
    grantId: string,
    requestId: string,
  ) {
    const affected = await inTransaction(connection, async session => {
      const member = await ownerMember(actor, memberId, session);
      const row = await models.accessGrants
        .findOne({
          _id: grantId,
          membershipId: member._id,
          companyId: member.companyId,
        })
        .session(session);
      if (!row) throw missing();
      if (!row.active) return;
      await fenceMembership(member, session);
      row.active = false;
      await row.save({ session });
      const audit = await new models.auditLogs({
        actorId: actor._id,
        action: 'GRANT_CHANGED',
        targetType: 'GRANT',
        targetId: row._id,
        previousState: 'ACTIVE',
        newState: 'REVOKED',
        requestId,
      }).save({ session });
      await new models.pendingEvents({ subjectId: audit._id, type: 'GRANT_CHANGED' }).save({ session });
      return {
        accountId: String(member.accountId),
        companyId: String(member.companyId),
      };
    });
    if (affected) permissionChanged?.(affected.accountId, affected.companyId);
  }

  async function revokeMembership(actor: Actor, id: string, requestId: string) {
    const affected = await inTransaction(connection, async session => {
      const member = await ownerMember(actor, id, session);
      if (member.status === 'REVOKED') return;
      member.status = 'REVOKED';
      await fenceMembership(member, session);
      const grants = await models.accessGrants
        .find({ membershipId: member._id, active: true })
        .session(session);
      for (const grant of grants) {
        grant.active = false;
        await grant.save({ session });
      }
      await new models.auditLogs({
        actorId: actor._id,
        action: 'MEMBERSHIP_REVOKED',
        targetType: 'MEMBERSHIP',
        targetId: member._id,
        previousState: 'ACTIVE',
        newState: 'REVOKED',
        requestId,
      }).save({ session });
      await new models.pendingEvents({
        subjectId: member._id,
        type: 'MEMBERSHIP_REVOKED',
      }).save({ session });
      return {
        accountId: String(member.accountId),
        companyId: String(member.companyId),
      };
    });
    if (affected) permissionChanged?.(affected.accountId, affected.companyId);
  }

  return {
    issue,
    listInvitations,
    revokeInvitation,
    enroll,
    accept,
    listMemberships,
    myMemberships,
    listGrants,
    setGrant,
    revokeGrant,
    revokeMembership,
  };
}
