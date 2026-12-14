import {
  Types,
  type ClientSession,
  type Connection,
  type PipelineStage,
} from 'mongoose';
import { inTransaction, type Models } from '../../shared/persistence/models';
import { accessDenied, createAccessPolicy, type Actor } from '../access/policy';
import { publicPageResult, type PublicPage } from '../discovery/contracts';
import { availableServiceCount } from '../discovery/pipelines';
import { viewTypes } from '../engagement/schemas';
import { visibleReviewFilter } from '../reviews/pipelines';
import {
  utcDay,
  type AnalyticsPeriod,
  type ScopeOption,
  type AnalyticsScope,
} from './contracts';

const viewNames = {
  COMPANY_VIEW: 'company',
  BUSINESS_VIEW: 'business',
  BRANCH_VIEW: 'branch',
  SERVICE_VIEW: 'service',
  BRANCH_SERVICE_VIEW: 'service',
  PRODUCT_VIEW: 'product',
  PORTFOLIO_VIEW: 'portfolio',
} as const satisfies Record<(typeof viewTypes)[number], string>;
type ViewType = keyof typeof viewNames;
type DailyCount = { _id: string; count: number };
type DailyRatings = DailyCount & { stars: number };
type DailyViews = { _id: { date: string; type: ViewType }; count: number };
type ScopeFilter = {
  companyId: Types.ObjectId;
  businessId?: Types.ObjectId;
  branchId?: Types.ObjectId;
};
type ScopeRow = {
  _id: Types.ObjectId;
  createdAt: Date;
  name: string;
  companyId?: Types.ObjectId;
  businessName?: string;
};

const branchParent: PipelineStage[] = [
  {
    $lookup: {
      from: 'businesses',
      localField: 'businessId',
      foreignField: '_id',
      as: 'parent',
      let: { companyId: '$companyId' },
      pipeline: [
        { $match: { $expr: { $eq: ['$companyId', '$$companyId'] } } },
        { $project: { name: 1 } },
      ],
    },
  },
  { $unwind: '$parent' },
  { $set: { businessName: '$parent.name' } },
];

function dayOf(field: 'createdAt' | 'occurredAt') {
  return {
    $dateToString: { date: '$' + field, format: '%Y-%m-%d', timezone: 'UTC' },
  };
}

function windowFor(period: AnalyticsPeriod) {
  return { $gte: period.start, $lt: period.end };
}

export function createAnalyticsService(connection: Connection, models: Models) {
  const policy = createAccessPolicy(models);

  function scopes(actor: Actor, level: AnalyticsScope, page: PublicPage) {
    return inTransaction(connection, async session => {
      const targets: Record<string, unknown>[] = [];
      const names = new Map<string, string>();
      if (actor.role === 'OWNER') {
        const company = await policy.ownedCompany(actor, {
          session,
          includeInactive: true,
        });
        if (company?.active) {
          names.set(String(company._id), company.name);
          targets.push(
            level === 'COMPANY'
              ? { _id: company._id }
              : { companyId: company._id },
          );
        }
      } else if (actor.role === 'MANAGER') {
        if (level === 'COMPANY') {
          if (!(await policy.currentRole(actor, 'MANAGER', session)))
            throw accessDenied();
        } else {
          const grants = await policy.currentGrants(
            actor,
            'ANALYTICS_READ',
            session,
          );
          for (const grant of grants) {
            names.set(String(grant.companyId), grant.companyName);
            if (grant.scope === level)
              targets.push({ companyId: grant.companyId, _id: grant.targetId });
            else if (level === 'BRANCH' && grant.scope === 'BUSINESS')
              targets.push({
                companyId: grant.companyId,
                businessId: grant.targetId,
              });
          }
        }
      } else {
        throw accessDenied();
      }
      const cursor = page.cursor;
      const filter = {
        $and: [
          { $or: targets },
          ...(cursor
            ? [
                {
                  $or: [
                    { createdAt: { $lt: new Date(cursor.createdAt) } },
                    {
                      createdAt: new Date(cursor.createdAt),
                      _id: { $lt: new Types.ObjectId(cursor.id) },
                    },
                  ],
                },
              ]
            : []),
        ],
      };
      const model =
        level === 'COMPANY'
          ? models.companies
          : level === 'BUSINESS'
          ? models.businesses
          : models.branches;
      const rows = targets.length
        ? await model
            .aggregate<ScopeRow>([
              { $match: filter },
              { $sort: { createdAt: -1, _id: -1 } },
              ...(level === 'BRANCH' ? branchParent : []),
              { $limit: page.limit + 1 },
              {
                $project: {
                  name: 1,
                  companyId: 1,
                  businessName: 1,
                  createdAt: 1,
                },
              },
            ])
            .session(session)
            .option({ maxTimeMS: 8000 })
        : [];
      return publicPageResult(
        rows,
        page,
        (row): ScopeOption => ({
          scope: level,
          id: String(row._id),
          name: row.name,
          companyName: names.get(String(row.companyId ?? row._id))!,
          businessName: row.businessName ?? null,
        }),
      );
    });
  }

  async function scopeLabel(
    level: AnalyticsScope,
    id: Types.ObjectId,
    where: ScopeFilter,
    session: ClientSession,
  ): Promise<ScopeOption> {
    const company = await models.companies
      .findById(where.companyId)
      .select('name')
      .session(session);
    if (!company) throw accessDenied();
    const row =
      level === 'COMPANY'
        ? company
        : level === 'BUSINESS'
        ? await models.businesses.findById(id).select('name').session(session)
        : await models.branches.findById(id).select('name').session(session);
    if (!row) throw accessDenied();
    const parent =
      level === 'BRANCH'
        ? await models.businesses
            .findById(where.businessId)
            .select('name')
            .session(session)
        : null;
    return {
      scope: level,
      id: String(id),
      name: row.name,
      companyName: company.name,
      businessName: parent?.name ?? null,
    };
  }

  function dashboard(
    actor: Actor,
    level: AnalyticsScope,
    id: string,
    period: AnalyticsPeriod,
  ) {
    return inTransaction(connection, async session => {
      const target = { scope: level, targetId: new Types.ObjectId(id) };
      if (
        !(await policy.allows(actor, target, ['ANALYTICS_READ'], { session }))
      )
        throw accessDenied();
      const resolved = await policy.resolve(target, session);
      if (!resolved) throw accessDenied();
      const where: ScopeFilter = { companyId: resolved.companyId };
      if (resolved.scope === 'BUSINESS') where.businessId = resolved.targetId;
      if (resolved.scope === 'BRANCH') {
        where.businessId = resolved.businessId;
        where.branchId = resolved.targetId;
      }
      const scope = await scopeLabel(level, target.targetId, where, session);

      // Use committed source records for historical totals, including work created before event collection.
      const dateRange = windowFor(period);
      const inquiryPipeline: PipelineStage[] = [
        { $match: { ...where, createdAt: dateRange } },
        { $group: { _id: dayOf('createdAt'), count: { $sum: 1 } } },
      ];
      const reviewPipeline: PipelineStage[] = [
        { $match: { ...where, ...visibleReviewFilter, createdAt: dateRange } },
        {
          $group: {
            _id: dayOf('createdAt'),
            count: { $sum: 1 },
            stars: { $sum: '$stars' },
          },
        },
      ];
      const viewPipeline: PipelineStage[] = [
        {
          $match: { ...where, type: { $in: viewTypes }, occurredAt: dateRange },
        },
        {
          $group: {
            _id: { date: dayOf('occurredAt'), type: '$type' },
            count: { $sum: 1 },
          },
        },
      ];
      const inquiries = await models.inquiries
        .aggregate<DailyCount>(inquiryPipeline)
        .session(session)
        .option({ maxTimeMS: 8000 });
      const ratings = await models.reviews
        .aggregate<DailyRatings>(reviewPipeline)
        .session(session)
        .option({ maxTimeMS: 8000 });
      const activity = await models.activityEvents
        .aggregate<DailyViews>(viewPipeline)
        .session(session)
        .option({ maxTimeMS: 8000 });
      const [available] = await models.branches
        .aggregate<{ total: number }>(availableServiceCount(where))
        .session(session)
        .option({ maxTimeMS: 8000 });

      const daily = Array.from({ length: period.days }, (_, i) => ({
        date: utcDay(period.start, i),
        inquiries: 0,
        reviews: 0,
        views: 0,
      }));
      const byDate = new Map(daily.map(row => [row.date, row]));
      const views = {
        total: 0,
        company: 0,
        business: 0,
        branch: 0,
        service: 0,
        product: 0,
        portfolio: 0,
      };
      let inquiryCount = 0;
      let reviewCount = 0;
      let stars = 0;
      for (const row of inquiries) {
        inquiryCount += row.count;
        byDate.get(row._id)!.inquiries = row.count;
      }
      for (const row of ratings) {
        reviewCount += row.count;
        stars += row.stars;
        byDate.get(row._id)!.reviews = row.count;
      }
      for (const row of activity) {
        views[viewNames[row._id.type]] += row.count;
        views.total += row.count;
        byDate.get(row._id.date)!.views += row.count;
      }
      return {
        scope,
        period: { from: period.from, to: period.to, timezone: 'UTC' as const },
        inquiries: inquiryCount,
        enabledServices: available?.total ?? 0,
        rating: {
          count: reviewCount,
          average: reviewCount
            ? Math.round((stars * 10) / reviewCount) / 10
            : null,
        },
        views,
        trend: daily,
      };
    });
  }
  return { scopes, dashboard };
}
