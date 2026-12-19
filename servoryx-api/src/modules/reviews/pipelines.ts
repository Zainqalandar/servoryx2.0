import { Types, type PipelineStage } from 'mongoose';
import type { PublicPage } from '../discovery/contracts';

export const reviewScopes = ['COMPANY', 'BUSINESS', 'BRANCH'] as const;
export type ReviewScope = (typeof reviewScopes)[number];
export const reviewField = {
  COMPANY: 'companyId',
  BUSINESS: 'businessId',
  BRANCH: 'branchId',
} as const;
type ReviewField = (typeof reviewField)[ReviewScope];

const parentScope = {
  companyId: { $ifNull: ['$companyId', '$company._id'] },
  businessId: '$businessId',
};
export const visibleReviewFilter = {
  moderationStatus: 'VISIBLE',
  stars: { $in: [1, 2, 3, 4, 5] },
} as const;

function visibleReviews(scope: ReviewField) {
  const ownerScope =
    scope === 'companyId'
      ? []
      : [
          { $eq: ['$companyId', '$$companyId'] },
          ...(scope === 'branchId'
            ? [{ $eq: ['$businessId', '$$businessId'] }]
            : []),
        ];
  return {
    ...visibleReviewFilter,
    ...(ownerScope.length ? { $expr: { $and: ownerScope } } : {}),
  };
}

export function ratingFor(scope: ReviewField, localField: '_id' | 'branchId' = '_id'): PipelineStage.Lookup {
  return {
    $lookup: {
      from: 'reviews',
      localField,
      foreignField: scope,
      as: 'rating',
      let: parentScope,
      pipeline: [
        { $match: visibleReviews(scope) },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            average: { $avg: '$stars' },
          },
        },
      ],
    },
  };
}

export function reviewList(
  scope: ReviewField,
  page: PublicPage,
  includeContext = false,
): PipelineStage.Lookup {
  const cursor = page.cursor;
  const filter = cursor && {
    $or: [
      { createdAt: { $lt: new Date(cursor.createdAt) } },
      {
        createdAt: new Date(cursor.createdAt),
        _id: { $lt: new Types.ObjectId(cursor.id) },
      },
    ],
  };
  return {
    $lookup: {
      from: 'reviews',
      localField: '_id',
      foreignField: scope,
      as: 'reviews',
      let: parentScope,
      pipeline: [
        { $match: { ...visibleReviews(scope), ...filter } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: page.limit + 1 },
        ...(includeContext
          ? [
              {
                $lookup: {
                  from: 'inquiries',
                  localField: 'inquiryId',
                  foreignField: '_id',
                  as: 'context',
                  pipeline: [
                    {
                      $project: {
                        _id: 0,
                        'offeringSnapshot.branchName': 1,
                        'offeringSnapshot.serviceName': 1,
                      },
                    },
                  ],
                },
              },
              { $set: { offering: { $first: '$context.offeringSnapshot' } } },
            ]
          : []),
        {
          $project: {
            stars: 1,
            text: 1,
            createdAt: 1,
            ...(includeContext ? { offering: 1 } : {}),
          },
        },
      ],
    },
  };
}
