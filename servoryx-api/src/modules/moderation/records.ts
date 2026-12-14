import {
  Types,
  type ClientSession,
  type Connection,
  type PipelineStage,
} from 'mongoose';
import type { z } from 'zod';
import { accessDenied, createAccessPolicy, type Actor } from '../access/policy';
import { businessTypes, normalizedKey } from '../../shared/persistence/values';
import { moneyDto } from '../../shared/persistence/values';
import { publicPageResult, type PublicPage } from '../discovery/contracts';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { AppError } from '../../shared/errors';
import {
  categoryEdit,
  categoryInput,
  recordDecision,
  recordKinds,
  state,
} from './contracts';

export type Kind = (typeof recordKinds)[number];
type State = z.infer<typeof state>;
type Decision = z.infer<typeof recordDecision>;
export type RequestContext = {
  actor: Actor;
  requestId: string;
  session: ClientSession;
};
type Row = Record<string, unknown> & { _id: Types.ObjectId; createdAt: Date };
const id = (value: unknown) => (value == null ? null : String(value));
export const unavailable = () =>
  new AppError(404, 'NOT_FOUND', 'This record is unavailable.');
export const stale = () =>
  new AppError(
    409,
    'CONFLICT',
    'The record has changed or this action is unavailable. Reload it before deciding.',
  );
const textOrNull = (value: unknown) =>
  typeof value === 'string' ? value : null;
const canTransition = (from: State, to: State, choices: readonly State[]) =>
  from !== to && from !== 'REMOVED' && choices.includes(to);

export function pageStages(page: PublicPage): PipelineStage[] {
  const cursor = page.cursor;
  return [
    ...(cursor
      ? [
          {
            $match: {
              $or: [
                { createdAt: { $lt: new Date(cursor.createdAt) } },
                {
                  createdAt: new Date(cursor.createdAt),
                  _id: { $lt: new Types.ObjectId(cursor.id) },
                },
              ],
            },
          },
        ]
      : []),
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: page.limit + 1 },
  ];
}

const projection = {
  name: 1,
  caption: 1,
  normalizedEmail: 1,
  role: 1,
  active: 1,
  status: 1,
  createdAt: 1,
  companyId: 1,
  businessId: 1,
  targetId: 1,
  scope: 1,
  ownerId: 1,
  verificationStatus: 1,
  type: 1,
  businessType: 1,
  city: 1,
  countryCode: 1,
  categoryId: 1,
} as const;

function recordDto(kind: Kind, row: Row) {
  const state: State =
    kind === 'ACCOUNT' || kind === 'PRODUCT' || kind === 'PORTFOLIO'
      ? (row.status as State)
      : row.active
      ? 'ACTIVE'
      : 'DISABLED';
  return {
    id: String(row._id),
    kind,
    state,
    name: String(row.name ?? (kind === 'PORTFOLIO' ? 'Portfolio post' : kind)),
    createdAt: row.createdAt.toISOString(),
    companyId: id(row.companyId),
    businessId: id(row.businessId),
    ownerId: id(row.ownerId),
    parentId: id(row.targetId),
    parentScope: textOrNull(row.scope),
    email: textOrNull(row.normalizedEmail),
    role: textOrNull(row.role),
    businessType: textOrNull(row.businessType ?? row.type),
    verificationStatus: textOrNull(row.verificationStatus),
    published:
      kind === 'PRODUCT' || kind === 'PORTFOLIO' ? row.active !== false : null,
    city: textOrNull(row.city),
    countryCode: textOrNull(row.countryCode),
    categoryId: id(row.categoryId),
  };
}

export function createAdminRecords(
  connection: Connection,
  models: Models,
  revoke?: (accountId: string | null, companyId: string | null) => void,
) {
  const policy = createAccessPolicy(models);
  const stores = {
    ACCOUNT: models.accounts,
    COMPANY: models.companies,
    BUSINESS: models.businesses,
    BRANCH: models.branches,
    SERVICE: models.services,
    PRODUCT: models.productListings,
    PORTFOLIO: models.portfolioPosts,
    CATEGORY: models.serviceCategories,
  } satisfies Record<Kind, unknown>;

  async function admin(actor: Actor, session: ClientSession) {
    if (!(await policy.currentRole(actor, 'ADMIN', session)))
      throw accessDenied();
  }

  async function audit(
    context: RequestContext,
    event: {
      action: Records['auditLogs']['action'];
      targetType: Records['auditLogs']['targetType'];
      targetId: string;
      previousState?: Records['auditLogs']['previousState'];
      newState?: Records['auditLogs']['newState'];
      note?: string;
    },
  ) {
    await new models.auditLogs({
      ...event,
      actorId: context.actor._id,
      requestId: context.requestId,
    }).save({ session: context.session });
  }

  async function history(
    type: Records['auditLogs']['targetType'],
    id: string,
    session: ClientSession,
  ) {
    const rows = await models.auditLogs
      .find({ targetType: type, targetId: id })
      .select('actorId action createdAt previousState newState note')
      .sort({ createdAt: -1, _id: -1 })
      .limit(30)
      .session(session)
      .lean();
    const accounts = await models.accounts
      .find({ _id: { $in: rows.map(row => row.actorId) } })
      .select('name')
      .session(session)
      .lean();
    const names = new Map(
      accounts.map(account => [String(account._id), account.name]),
    );
    return rows.map(row => ({
      id: String(row._id),
      actorId: String(row.actorId),
      actorName: names.get(String(row.actorId)) ?? null,
      action: row.action,
      createdAt: row.createdAt.toISOString(),
      previousState: row.previousState ?? null,
      newState: row.newState ?? null,
      note: row.note ?? null,
    }));
  }

  function overview(actor: Actor) {
    return inTransaction(connection, async session => {
      await admin(actor, session);
      const pendingVerification = await models.verificationSubmissions
        .countDocuments({
          status: 'PENDING_REVIEW',
          revision: { $exists: true },
        })
        .session(session);
      const openReports = await models.reports
        .countDocuments({ status: { $in: ['OPEN', 'UNDER_REVIEW'] } })
        .session(session);
      return {
        pendingVerification,
        openReports,
        supportedTypes: businessTypes,
      };
    });
  }

  function list(actor: Actor, kind: Kind, page: PublicPage, parentId?: string) {
    return inTransaction(connection, async session => {
      await admin(actor, session);
      const parent = parentId ? new Types.ObjectId(parentId) : null;
      const parentFilter =
        kind === 'BRANCH' || kind === 'SERVICE' || kind === 'PRODUCT'
          ? { businessId: parent }
          : kind === 'PORTFOLIO'
          ? { targetId: parent }
          : { companyId: parent };
      if (parent && ['ACCOUNT', 'CATEGORY', 'COMPANY'].includes(kind))
        throw unavailable();
      const rows = await stores[kind]
        .aggregate<Row>([
          ...(parent ? [{ $match: parentFilter }] : []),
          ...pageStages(page),
          { $project: projection },
        ])
        .session(session)
        .option({ maxTimeMS: 8000 });
      return publicPageResult(rows, page, row => recordDto(kind, row));
    });
  }

  async function detailInSession(
    kind: Kind,
    targetId: string,
    session: ClientSession,
  ) {
    const [row] = await stores[kind]
      .aggregate<Row>([
        { $match: { _id: new Types.ObjectId(targetId) } },
        {
          $project: {
            ...projection,
            description: 1,
            caption: 1,
            address: 1,
            contactPhone: 1,
            contactEmail: 1,
            employeeCount: 1,
            basePrice: 1,
            price: 1,
            priceCurrencyCode: 1,
            timezone: 1,
            serviceAreas: 1,
            workingHours: 1,
            location: 1,
          },
        },
      ])
      .session(session);
    if (!row) throw unavailable();
    const price = row.basePrice ?? row.price;
    const location = row.location as
      | Records['branches']['location']
      | undefined;
    const hours = (row.workingHours ??
      []) as Records['branches']['workingHours'];
    return {
      ...recordDto(kind, row),
      details: {
        description: textOrNull(row.description ?? row.caption),
        address: textOrNull(row.address),
        contactPhone: textOrNull(row.contactPhone),
        contactEmail: textOrNull(row.contactEmail),
        timezone: textOrNull(row.timezone),
        currency: textOrNull(row.priceCurrencyCode),
        employeeCount:
          typeof row.employeeCount === 'number' ? row.employeeCount : null,
        serviceAreas: (row.serviceAreas ?? []) as string[],
        location: location
          ? { latitude: location.latitude, longitude: location.longitude }
          : null,
        hours: hours.map(day => ({
          weekday: day.weekday,
          intervals: day.intervals.map(({ open, close, overnight }) => ({
            open,
            close,
            overnight,
          })),
        })),
        price: price ? moneyDto(price as Parameters<typeof moneyDto>[0]) : null,
      },
      audit: await history(kind, targetId, session),
    };
  }

  function detail(actor: Actor, kind: Kind, id: string) {
    return inTransaction(connection, async session => {
      await admin(actor, session);
      return detailInSession(kind, id, session);
    });
  }

  async function apply(
    context: RequestContext,
    kind: Kind | 'REVIEW',
    targetId: string,
    input: Decision,
  ) {
    const { session } = context;
    const { expectedState, state: next } = input;
    let accountId: string | null = null;
    let companyId: string | null = null;
    function check(current: State, choices: readonly State[]) {
      if (expectedState !== current || !canTransition(current, next, choices))
        throw stale();
    }
    if (kind === 'ACCOUNT') {
      const row = await models.accounts.findById(targetId).session(session);
      if (!row) throw unavailable();
      if (row.role === 'ADMIN') throw accessDenied();
      check(row.status, ['ACTIVE', 'BLOCKED']);
      row.status = next as typeof row.status;
      await row.save({ session });
      if (next === 'BLOCKED') {
        accountId = targetId;
        // authVersion is incremented by the account model, invalidating all token families.
        if (row.role === 'OWNER') {
          const company = await models.companies
            .findOne({ ownerId: row._id, active: true })
            .session(session);
          if (company) {
            company.active = false;
            await company.save({ session });
            companyId = String(company._id);
            await audit(context, {
              action: 'CONTENT_MODERATED',
              targetType: 'COMPANY',
              targetId: companyId,
              previousState: 'ACTIVE',
              newState: 'DISABLED',
              note: 'The company Owner account was blocked.',
            });
          }
        }
      }
    } else if (kind === 'REVIEW') {
      const row = await models.reviews.findById(targetId).session(session);
      if (!row) throw unavailable();
      check(row.moderationStatus, ['VISIBLE', 'HIDDEN', 'REMOVED']);
      row.moderationStatus = next as typeof row.moderationStatus;
      await row.save({ session });
    } else if (kind === 'PRODUCT' || kind === 'PORTFOLIO') {
      const row =
        kind === 'PRODUCT'
          ? await models.productListings.findById(targetId).session(session)
          : await models.portfolioPosts.findById(targetId).session(session);
      if (!row) throw unavailable();
      check(row.status, ['ACTIVE', 'HIDDEN', 'REMOVED']);
      row.status = next as typeof row.status;
      await row.save({ session });
    } else {
      // Keep each model's validation and optimistic concurrency checks.
      const row =
        kind === 'COMPANY'
          ? await models.companies.findById(targetId).session(session)
          : kind === 'BUSINESS'
          ? await models.businesses.findById(targetId).session(session)
          : kind === 'BRANCH'
          ? await models.branches.findById(targetId).session(session)
          : kind === 'SERVICE'
          ? await models.services.findById(targetId).session(session)
          : await models.serviceCategories.findById(targetId).session(session);
      if (!row) throw unavailable();
      check(row.active ? 'ACTIVE' : 'DISABLED', ['ACTIVE', 'DISABLED']);
      if (kind === 'COMPANY') {
        const company = await models.companies
          .findById(targetId)
          .session(session);
        if (
          next === 'ACTIVE' &&
          !(await models.accounts
            .exists({
              _id: company?.ownerId,
              role: 'OWNER',
              status: 'ACTIVE',
            })
            .session(session))
        )
          throw stale();
        if (next === 'DISABLED') companyId = targetId;
      }
      row.active = next === 'ACTIVE';
      await row.save({ session });
    }
    await audit(context, {
      action:
        kind === 'ACCOUNT' ? 'ACCOUNT_STATUS_CHANGED' : 'CONTENT_MODERATED',
      targetType: kind,
      targetId,
      previousState: expectedState,
      newState: next,
      note: input.note,
    });
    return { accountId, companyId };
  }

  function signal(
    result: { accountId: string | null; companyId: string | null } | null,
  ) {
    if (result?.accountId || result?.companyId)
      revoke?.(result.accountId, result.companyId);
  }

  async function decide(
    actor: Actor,
    kind: Kind,
    id: string,
    input: Decision,
    requestId: string,
  ) {
    const result = await inTransaction(connection, async session => {
      await admin(actor, session);
      return apply({ actor, session, requestId }, kind, id, input);
    });
    signal(result);
    return detail(actor, kind, id);
  }

  function category(
    actor: Actor,
    value: z.infer<typeof categoryInput> | z.infer<typeof categoryEdit>,
    requestId: string,
    id?: string,
  ) {
    return inTransaction(connection, async session => {
      await admin(actor, session);
      const creating = 'businessType' in value;
      const row = creating
        ? new models.serviceCategories({ businessType: value.businessType })
        : await models.serviceCategories.findById(id).session(session);
      if (!row) throw unavailable();
      if (!creating && row.name !== value.expectedName) throw stale();
      row.name = value.name;
      row.normalizedName = normalizedKey(value.name);
      await row.save({ session });
      await audit(
        { actor, session, requestId },
        {
          action: creating ? 'CATEGORY_CREATED' : 'CATEGORY_UPDATED',
          targetType: 'CATEGORY',
          targetId: String(row._id),
          ...(creating ? { newState: 'ACTIVE' } : { note: value.note }),
        },
      );
      return detailInSession('CATEGORY', String(row._id), session);
    });
  }

  return {
    admin,
    overview,
    detail,
    detailInSession,
    list,
    decide,
    category,
    audit,
    history,
    apply,
    signal,
  };
}
