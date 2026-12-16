import { Types, type PipelineStage } from 'mongoose';
import { discoverableCompany } from '../companies/eligibility';
import { businessTypes, currencies } from '../../shared/persistence/values';
import type { Cursor } from '../../shared/pagination';
import type { LocationFilters, PublicPage } from './contracts';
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
  options: { cursor?: Cursor; serviceId?: Types.ObjectId; search?: string } = {},
): PipelineStage.Lookup {
  const search = options.search?.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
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
                { $eq: ['$effectivePrice.currencyCode', '$$currency'] },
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
