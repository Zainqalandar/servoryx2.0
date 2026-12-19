import { Types, type PipelineStage } from 'mongoose';
import { discoverableCompany } from '../companies/eligibility';
import { businessTypes, currencies } from '../../shared/persistence/values';
import type { Cursor } from '../../shared/pagination';
import type { DirectoryMatch, LocationFilters, PublicPage, parseExploreListing } from './contracts';
import type { ExploreBandFilter, ExploreFeedInput } from './exploreFeed';
import { discoveryIndex } from './indexes';
import { ratingFor } from '../reviews/pipelines';

const newest = { createdAt: -1, _id: -1 } as const;
const companySummary = { _id: 1, name: 1, logo: 1 } as const;
const businessSummary = { _id: 1, name: 1, type: 1 } as const;
const validBranch = { active: true, priceCurrencyCode: { $in: currencies } };
const amountPattern = /^(0|[1-9]\d{0,11})\.\d{2}$/;

function after(cursor?: Cursor) {
  if (!cursor) return {};
  const createdAt = new Date(cursor.createdAt);
  return {
    $or: [
      { createdAt: { $lt: createdAt } },
      { createdAt, _id: { $lt: new Types.ObjectId(cursor.id) } },
    ],
  };
}
const sameScope = {
  $and: [
    { $eq: ['$companyId', '$$companyId'] },
    { $eq: ['$businessId', '$$businessId'] },
  ],
};

function publicCompanyLookup(): PipelineStage[] {
  return [
    {
      $lookup: {
        from: 'companies',
        localField: 'companyId',
        foreignField: '_id',
        as: 'company',
        pipeline: [
          { $match: discoverableCompany },
          { $project: companySummary },
        ],
      },
    },
    { $unwind: '$company' },
  ];
}
function publicBusinessLookup(
  type?: LocationFilters['businessType'],
): (PipelineStage.Lookup | PipelineStage.Unwind)[] {
  return [
    {
      $lookup: {
        from: 'businesses',
        localField: 'businessId',
        foreignField: '_id',
        as: 'business',
        let: { companyId: '$companyId' },
        pipeline: [
          {
            $match: {
              active: true,
              type: type ?? { $in: businessTypes },
              $expr: { $eq: ['$companyId', '$$companyId'] },
            },
          },
          { $project: businessSummary },
        ],
      },
    },
    { $unwind: '$business' },
  ];
}

/** Every discovery and profile query uses the same tenant and price predicate. */
function availableOfferings(
  as: 'offerings' | 'preview' | 'counts',
  limit?: number,
  options: {
    cursor?: Cursor | undefined;
    serviceId?: Types.ObjectId;
    search?: string;
  } = {},
): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'branchServices',
      localField: '_id',
      foreignField: 'branchId',
      as,
      let: {
        companyId: '$companyId',
        businessId: '$businessId',
        currency: '$priceCurrencyCode',
      },
      pipeline: [
        {
          $match: {
            enabled: true,
            ...(options.serviceId ? { serviceId: options.serviceId } : {}),
            ...after(options.cursor),
          },
        },
        { $match: { $expr: sameScope } },
        ...(limit === undefined ? [] : [{ $sort: newest }]),
        ...eligibleOfferingDetails('$$currency', options.search),
        ...(limit === undefined
          ? [{ $count: 'total' }]
          : [
              { $limit: limit },
              {
                $project: {
                  _id: 1,
                  createdAt: 1,
                  serviceId: 1,
                  service: 1,
                  effectivePrice: 1,
                  priceSource: 1,
                },
              },
            ]),
      ],
    },
  };
}

function eligibleOfferingDetails(
  currency: string,
  term?: string,
): (PipelineStage.Lookup | PipelineStage.Unwind | PipelineStage.Set | PipelineStage.Match)[] {
  const search = term?.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&');
  return [
    {
      $lookup: {
        from: 'services',
        localField: 'serviceId',
        foreignField: '_id',
        as: 'service',
        let: { companyId: '$companyId', businessId: '$businessId' },
        pipeline: [
          {
            $match: {
              active: true,
              $expr: sameScope,
              ...(search ? { name: { $regex: search, $options: 'i' } } : {}),
            },
          },
          {
            $project: {
              _id: 1,
              name: 1,
              description: 1,
              image: 1,
              basePrice: 1,
            },
          },
        ],
      },
    },
    { $unwind: '$service' },
    {
      $set: {
        effectivePrice: {
          $ifNull: ['$overridePrice', '$service.basePrice'],
        },
        priceSource: {
          $cond: [
            { $ne: [{ $ifNull: ['$overridePrice', null] }, null] },
            'OVERRIDE',
            'BASE',
          ],
        },
      },
    },
    {
      $match: {
        $expr: {
          $and: [
            { $eq: ['$effectivePrice.currencyCode', currency] },
            { $eq: [{ $type: '$effectivePrice.amount' }, 'decimal'] },
            {
              $regexMatch: {
                input: {
                  $convert: {
                    input: '$effectivePrice.amount',
                    to: 'string',
                    onError: '',
                    onNull: '',
                  },
                },
                regex: amountPattern,
              },
            },
          ],
        },
      },
    },
  ];
}

const publicBranchFields = {
  _id: 1,
  companyId: 1,
  businessId: 1,
  createdAt: 1,
  name: 1,
  address: 1,
  contactPhone: 1,
  countryCode: 1,
  city: 1,
  serviceAreas: 1,
  location: 1,
  timezone: 1,
  workingHours: 1,
  priceCurrencyCode: 1,
  company: 1,
  business: 1,
  preview: 1,
  rating: 1,
} as const;

export function discoveryQuery(filters: LocationFilters, page: PublicPage) {
  const hint = filters.city
    ? filters.serviceArea
      ? discoveryIndex.cityArea
      : discoveryIndex.city
    : filters.serviceArea
    ? discoveryIndex.area
    : discoveryIndex.country;
  const pipeline: PipelineStage[] = [
    {
      $match: {
        ...validBranch,
        countryCode: filters.countryCode,
        ...(filters.city ? { cityKey: filters.city } : {}),
        ...(filters.serviceArea
          ? { serviceAreaKeys: filters.serviceArea }
          : {}),
        ...after(page.cursor),
      },
    },
    { $sort: newest },
    ...publicBusinessLookup(filters.businessType),
    ...publicCompanyLookup(),
    availableOfferings('preview', 1),
    { $match: { 'preview.0': { $exists: true } } },
    { $limit: page.limit + 1 },
    ratingFor('branchId'),
    { $project: publicBranchFields },
  ];
  return { hint, pipeline };
}

type ExploreFilter = ReturnType<typeof parseExploreListing>['filters'];
const maxIndexedBranchSet = 200;

function exploreBranches(
  { cityKeys, areaKey }: ExploreFilter,
  position: Record<string, unknown> = {},
): PipelineStage.Match {
  return {
    $match: {
      ...validBranch,
      countryCode: 'PK',
      cityKey: cityKeys.length === 1 ? cityKeys[0] : { $in: cityKeys },
      ...(areaKey ? { serviceAreaKeys: areaKey } : {}),
      ...position,
    },
  };
}

export function cityExploreQuery(
  { filters, page, anchor }: ReturnType<typeof parseExploreListing>,
) {
  const pipeline: PipelineStage[] = [
    exploreBranches(filters, { $and: [{ createdAt: { $lte: anchor } }, after(page.cursor)] }),
    { $sort: newest },
    ...exploreBranchCards(filters.businessType, page.limit),
  ];
  return { hint: exploreBranchIndex(filters), pipeline };
}

function exploreBranchCards(type: LocationFilters['businessType'] | undefined, limit: number): PipelineStage[] {
  return [
    ...publicBusinessLookup(type),
    ...publicCompanyLookup(),
    availableOfferings('preview', 1),
    { $match: { 'preview.0': { $exists: true } } },
    { $limit: limit + 1 },
    ratingFor('branchId'),
    { $project: { name: 1, address: 1, city: 1, createdAt: 1, company: 1, business: 1, rating: 1 } },
  ];
}

function exploreBandMatch(band: ExploreBandFilter): PipelineStage.Match {
  return { $match: { ...validBranch, countryCode: 'PK', ...band } };
}

function exploreBandIndex(band: ExploreBandFilter) {
  if (!band.cityKey || '$nin' in band.cityKey) return discoveryIndex.country;
  return typeof band.serviceAreaKeys === 'string'
    ? discoveryIndex.cityArea
    : discoveryIndex.city;
}

export function exploreFeedBranchesQuery(
  input: ExploreFeedInput,
  band: ExploreBandFilter,
  afterId?: string,
) {
  const matched = exploreBandMatch(band);
  const pipeline: PipelineStage[] = [
    { $match: { ...matched.$match, createdAt: { $lte: input.anchor } } },
    ...shuffledOrder(input.seed, afterId),
    ...exploreBranchCards(input.businessType, input.limit),
  ];
  return { hint: exploreBandIndex(band), pipeline };
}

export function exploreFeedCandidates(band: ExploreBandFilter) {
  const pipeline: PipelineStage[] = [
    exploreBandMatch(band),
    { $limit: maxIndexedBranchSet + 1 },
    { $project: { _id: 1 } },
  ];
  return { hint: exploreBandIndex(band), pipeline };
}

function exploreBranchIndex(filters: ExploreFilter) {
  return filters.areaKey ? discoveryIndex.cityArea : discoveryIndex.city;
}

export function cityBranchCandidates(filters: ExploreFilter) {
  const pipeline: PipelineStage[] = [
    exploreBranches(filters),
    { $limit: maxIndexedBranchSet + 1 },
    { $project: { _id: 1 } },
  ];
  return { hint: exploreBranchIndex(filters), pipeline };
}

export function cityServiceQuery(
  { filters, page, anchor }: ReturnType<typeof parseExploreListing>,
  branchIds: Types.ObjectId[],
) {
  const branchMatch = exploreBranches(filters);
  const smallSet = branchIds.length <= maxIndexedBranchSet;
  const pipeline: PipelineStage[] = [
    {
      $match: {
        enabled: true,
        ...(smallSet ? { branchId: { $in: branchIds } } : {}),
        $and: [{ createdAt: { $lte: anchor } }, after(page.cursor)],
      },
    },
    { $sort: newest },
    ...exploreServiceCards(branchMatch, filters.businessType, page.limit),
  ];
  // Small sets merge indexed branch scans. For a dense city, read the global
  // offer order and stop at the first eligible page without a large IN sort.
  const hint = smallSet ? discoveryIndex.offerBranch : discoveryIndex.offerFeed;
  return { hint, pipeline };
}

export function exploreFeedServicesQuery(
  input: ExploreFeedInput,
  band: ExploreBandFilter,
  branchIds: Types.ObjectId[],
  afterId?: string,
) {
  const smallSet = branchIds.length <= maxIndexedBranchSet;
  const pipeline: PipelineStage[] = [
    { $match: {
      enabled: true,
      createdAt: { $lte: input.anchor },
      ...(smallSet ? { branchId: { $in: branchIds } } : {}),
    } },
    ...shuffledOrder(input.seed, afterId),
    ...exploreServiceCards(exploreBandMatch(band), input.businessType, input.limit, input),
  ];
  return {
    hint: smallSet ? discoveryIndex.offerBranch : discoveryIndex.offerFeed,
    pipeline,
  };
}

function literalSearch(term: string) {
  return term.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
}

// Match catalogue names within the right trade (e.g. a water outlet is not a socket).
const issueMatches = {
  leaks: { type: 'PLUMBING', name: /leak|seep|drip/i },
  drains: { type: 'PLUMBING', name: /drain|clog|blockage|sink trap|waste pipe/i },
  sockets: { type: 'ELECTRICAL', name: /socket|outlet|switch|plug point/i },
  lighting: { type: 'ELECTRICAL', name: /light|lamp|bulb|lantern|\bled\b/i },
};

function exploreServiceCards(
  branchMatch: PipelineStage.Match,
  type: LocationFilters['businessType'] | undefined,
  limit: number,
  search?: Pick<ExploreFeedInput, 'q' | 'issue'>,
): PipelineStage[] {
  const issue = search?.issue && issueMatches[search.issue];
  const term = search?.q && literalSearch(search.q);
  return [
    {
      $lookup: {
        from: 'branches',
        localField: 'branchId',
        foreignField: '_id',
        as: 'branch',
        let: { companyId: '$companyId', businessId: '$businessId' },
        pipeline: [
          branchMatch,
          { $match: { $expr: sameScope } },
          { $project: { companyId: 1, businessId: 1, name: 1, city: 1, priceCurrencyCode: 1 } },
        ],
      },
    },
    { $unwind: '$branch' },
    ...publicBusinessLookup(type),
    ...publicCompanyLookup(),
    ...eligibleOfferingDetails('$branch.priceCurrencyCode'),
    ...(issue ? [{ $match: { 'business.type': issue.type, 'service.name': issue.name } }] : []),
    ...(term ? [{
      $match: {
        $or: ['service.name', 'company.name', 'branch.name', 'branch.city'].map(field => ({
          [field]: { $regex: term, $options: 'i' },
        })),
      },
    }] : []),
    { $limit: limit + 1 },
    ratingFor('branchId', 'branchId'),
    { $project: {
      createdAt: 1,
      rating: 1,
      company: 1,
      business: 1,
      branch: 1,
      offering: { _id: '$_id', createdAt: '$createdAt', serviceId: '$serviceId', service: '$service', effectivePrice: '$effectivePrice', priceSource: '$priceSource' },
    } },
  ];
}

export function cityAreaQuery(cityKeys: string[], term: string) {
  const pattern = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pipeline: PipelineStage[] = [
    exploreBranches(
      { cityKeys, areaKey: undefined, businessType: undefined },
      pattern ? { serviceAreaKeys: { $regex: pattern } } : {},
    ),
    ...publicBusinessLookup(),
    ...publicCompanyLookup(),
    availableOfferings('preview', 1),
    { $match: { 'preview.0': { $exists: true } } },
    { $project: { areas: { $zip: { inputs: ['$serviceAreaKeys', '$serviceAreas'] } } } },
    { $unwind: '$areas' },
    { $project: { key: { $arrayElemAt: ['$areas', 0] }, name: { $arrayElemAt: ['$areas', 1] } } },
    { $match: { key: pattern ? { $regex: pattern } : { $type: 'string' } } },
    { $group: { _id: '$key', name: { $min: '$name' } } },
    { $sort: { _id: 1 } },
    { $limit: 31 },
    { $project: { _id: 0, key: '$_id', name: 1 } },
  ];
  return { hint: discoveryIndex.city, pipeline };
}

type DirectoryFilter =
  | {
      mode: 'feed';
      seed: string;
      businessType?: LocationFilters['businessType'] | undefined;
    }
  | { mode: 'search' | 'markers'; q: string; match: DirectoryMatch }
  | { mode: 'resolveCity'; q: string };

function shuffledOrder(
  seed: string,
  afterId?: string,
): PipelineStage[] {
  // Recompute the cursor ID's rank in MongoDB so a 64-bit hash never rounds in JS.
  const rank = (id: string) => ({
    $toHashedIndexKey: { $concat: [{ $literal: seed }, { $toString: id }] },
  });
  const position = afterId && rank(afterId);
  return [
    { $set: { directoryRank: rank('$_id') } },
    ...(afterId
      ? [
          {
            $match: {
              $expr: {
                $or: [
                  { $gt: ['$directoryRank', position] },
                  {
                    $and: [
                      { $eq: ['$directoryRank', position] },
                      { $gt: ['$_id', new Types.ObjectId(afterId)] },
                    ],
                  },
                ],
              },
            },
          },
        ]
      : []),
    { $sort: { directoryRank: 1, _id: 1 } },
  ];
}

const directoryMarkerFields = {
  _id: 1,
  createdAt: 1,
  name: 1,
  city: 1,
  location: 1,
  'company._id': 1,
  'company.name': 1,
  'business.type': 1,
} as const;
const validMarkerLocation = {
  $expr: {
    $and: [
      { $in: [{ $type: '$location.latitude' }, ['double', 'int', 'long']] },
      { $in: [{ $type: '$location.longitude' }, ['double', 'int', 'long']] },
      { $gte: ['$location.latitude', -90] },
      { $lte: ['$location.latitude', 90] },
      { $gte: ['$location.longitude', -180] },
      { $lte: ['$location.longitude', 180] },
    ],
  },
};

export function directoryQuery(
  filters: DirectoryFilter,
  page: Pick<PublicPage, 'limit' | 'cursor'>,
) {
  const city =
    filters.mode === 'resolveCity' ||
    (filters.mode !== 'feed' && filters.match === 'city');
  const textMatch =
    filters.mode !== 'resolveCity' && filters.mode !== 'feed' && !city;
  const pattern =
    textMatch &&
    filters.q.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
  const pipeline: PipelineStage[] = [
    {
      $match: {
        ...validBranch,
        countryCode: 'PK',
        ...(city ? { cityKey: filters.q } : {}),
        ...(filters.mode === 'markers' ? validMarkerLocation : {}),
        ...(filters.mode === 'feed' ? {} : after(page.cursor)),
      },
    },
    ...(filters.mode === 'feed'
      ? shuffledOrder(filters.seed, page.cursor?.id)
      : [{ $sort: newest } as const]),
    ...publicBusinessLookup(
      filters.mode === 'feed' ? filters.businessType : undefined,
    ),
    ...publicCompanyLookup(),
    ...(pattern
      ? [
          {
            $match: {
              $or: ['city', 'name', 'company.name'].map(field => ({
                [field]: { $regex: pattern, $options: 'i' },
              })),
            },
          },
        ]
      : []),
    availableOfferings('preview', 1),
    { $match: { 'preview.0': { $exists: true } } },
    { $limit: filters.mode === 'resolveCity' ? 1 : page.limit + 1 },
  ];
  if (filters.mode === 'resolveCity') pipeline.push({ $project: { city: 1 } });
  else if (filters.mode === 'markers')
    pipeline.push({ $project: directoryMarkerFields });
  else
    pipeline.push(ratingFor('branchId'), {
      $project: {
        _id: 1,
        createdAt: 1,
        name: 1,
        city: 1,
        address: 1,
        location: 1,
        company: 1,
        business: 1,
        preview: 1,
        rating: 1,
      },
    });
  return {
    hint: city ? discoveryIndex.city : discoveryIndex.country,
    pipeline,
  };
}

export function availableCompanyProfile(id: Types.ObjectId): PipelineStage[] {
  return [
    { $match: { _id: id, ...discoverableCompany } },
    {
      $lookup: {
        from: 'businesses',
        localField: '_id',
        foreignField: 'companyId',
        as: 'businesses',
        pipeline: [
          { $match: { active: true, type: { $in: businessTypes } } },
          { $sort: { type: 1 } },
          ...businessAvailability(),
          { $project: businessSummary },
        ],
      },
    },
    { $match: { 'businesses.0': { $exists: true } } },
  ];
}

export function companyProfile(id: Types.ObjectId): PipelineStage[] {
  return [
    ...availableCompanyProfile(id),
    ratingFor('companyId'),
    {
      $project: {
        ...companySummary,
        cover: 1,
        description: 1,
        address: 1,
        contactPhone: 1,
        contactEmail: 1,
        employeeCount: 1,
        businesses: 1,
        rating: 1,
      },
    },
  ];
}

type CompanyBranchFacet = PipelineStage.FacetPipelineStage;

export function companyBranches(
  companyId: Types.ObjectId,
  page: PublicPage,
  businessType?: LocationFilters['businessType'],
  selectedBranchId?: Types.ObjectId,
): PipelineStage[] {
  const branchFields: CompanyBranchFacet[] = [
    availableOfferings('counts'),
    {
      $project: {
        name: 1,
        city: 1,
        countryCode: 1,
        createdAt: 1,
        location: 1,
        business: 1,
        serviceCount: { $arrayElemAt: ['$counts.total', 0] },
      },
    },
  ];
  return [
    { $match: { _id: companyId, ...discoverableCompany } },
    {
      $lookup: {
        from: 'branches',
        localField: '_id',
        foreignField: 'companyId',
        as: 'catalogue',
        pipeline: [
          { $match: validBranch },
          ...publicBusinessLookup(),
          availableOfferings('preview', 1),
          { $match: { 'preview.0': { $exists: true } } },
          {
            $facet: {
              items: [
                {
                  $match: {
                    ...(businessType ? { 'business.type': businessType } : {}),
                    ...after(page.cursor),
                  },
                },
                { $sort: newest },
                { $limit: page.limit + 1 },
                ...branchFields,
              ],
              selected: selectedBranchId
                ? [{ $match: { _id: selectedBranchId } }, ...branchFields]
                : [{ $match: { _id: null } }],
              byType: [
                { $group: { _id: '$business.type', count: { $sum: 1 } } },
              ],
              cities: [
                {
                  $group: {
                    _id: { country: '$countryCode', city: '$cityKey' },
                  },
                },
                { $count: 'count' },
              ],
            },
          },
        ],
      },
    },
    { $unwind: '$catalogue' },
    { $match: { 'catalogue.byType.0': { $exists: true } } },
    { $replaceWith: '$catalogue' },
  ];
}

function businessAvailability(): (
  | PipelineStage.Lookup
  | PipelineStage.Match
)[] {
  return [
    {
      $lookup: {
        from: 'branches',
        localField: '_id',
        foreignField: 'businessId',
        as: 'availableBranches',
        let: { companyId: '$companyId' },
        pipeline: [
          {
            $match: {
              ...validBranch,
              $expr: { $eq: ['$companyId', '$$companyId'] },
            },
          },
          availableOfferings('preview', 1),
          { $match: { 'preview.0': { $exists: true } } },
          { $limit: 1 },
          { $project: { _id: 1 } },
        ],
      },
    },
    { $match: { 'availableBranches.0': { $exists: true } } },
  ];
}

export function availableBusinessProfile(id: Types.ObjectId): PipelineStage[] {
  return [
    { $match: { _id: id, active: true, type: { $in: businessTypes } } },
    ...publicCompanyLookup(),
    ...businessAvailability(),
  ];
}

export function businessProfile(
  id: Types.ObjectId,
  page?: PublicPage,
): PipelineStage[] {
  const pipeline = availableBusinessProfile(id);
  if (page)
    return [
      ...pipeline,
      {
        $lookup: {
          from: 'branches',
          localField: '_id',
          foreignField: 'businessId',
          as: 'branches',
          let: { companyId: '$companyId' },
          pipeline: [
            {
              $match: {
                ...validBranch,
                ...after(page.cursor),
                $expr: { $eq: ['$companyId', '$$companyId'] },
              },
            },
            { $sort: newest },
            availableOfferings('preview', 1),
            { $match: { 'preview.0': { $exists: true } } },
            { $limit: page.limit + 1 },
            ratingFor('branchId'),
            { $project: publicBranchFields },
          ],
        },
      },
      { $project: { ...businessSummary, company: 1, branches: 1 } },
    ];
  return [
    ...pipeline,
    ratingFor('businessId'),
    { $project: { ...businessSummary, company: 1, description: 1, rating: 1 } },
  ];
}

export function availableBranchProfile(
  id: Types.ObjectId,
  serviceId?: Types.ObjectId,
): PipelineStage[] {
  return [
    { $match: { _id: id, ...validBranch } },
    ...publicBusinessLookup(),
    ...publicCompanyLookup(),
    availableOfferings('preview', 1, serviceId ? { serviceId } : {}),
    { $match: { 'preview.0': { $exists: true } } },
  ];
}

export function branchProfile(
  id: Types.ObjectId,
  page?: PublicPage,
  serviceId?: Types.ObjectId,
  search?: string,
): PipelineStage[] {
  const pipeline = availableBranchProfile(id, serviceId);
  if (page)
    return [
      ...pipeline,
      availableOfferings('offerings', page.limit + 1, {
        ...(page.cursor ? { cursor: page.cursor } : {}),
        ...(search ? { search } : {}),
      }),
      { $project: { _id: 1, businessId: 1, companyId: 1, offerings: 1 } },
    ];
  if (serviceId)
    return [
      ...pipeline,
      { $project: { _id: 1, businessId: 1, companyId: 1, preview: 1 } },
    ];
  return [...pipeline, ratingFor('branchId'), { $project: publicBranchFields }];
}

/** Count currently available branch-service offerings using the public price predicate. */
export function availableServiceCount(scope: {
  companyId: Types.ObjectId;
  businessId?: Types.ObjectId;
  branchId?: Types.ObjectId;
}): PipelineStage[] {
  const { branchId, ...parents } = scope;
  return [
    {
      $match: {
        ...parents,
        ...(branchId ? { _id: branchId } : {}),
        ...validBranch,
      },
    },
    ...publicCompanyLookup(),
    ...publicBusinessLookup(),
    availableOfferings('counts'),
    { $group: { _id: null, total: { $sum: { $first: '$counts.total' } } } },
  ];
}
