import mongoose, {
  Types,
  type ClientSession,
  type Connection,
  type PipelineStage,
} from 'mongoose';
import { toUtcDate } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { accessDenied, createAccessPolicy, type Actor } from '../access/policy';
import { publicPageResult, type PublicPage } from '../discovery/contracts';
import { publicRating } from '../discovery/dto';
import {
  branchProfile,
  businessProfile,
  companyProfile,
} from '../discovery/pipelines';
import {
  ratingFor,
  reviewField,
  reviewList,
  type ReviewScope,
} from './pipelines';

type ReviewRow = Pick<Records['reviews'], 'stars' | 'text' | 'createdAt'> & {
  _id: Types.ObjectId;
};
type SavedReview = ReviewRow & Pick<Records['reviews'], 'moderationStatus'>;
type FeedbackRow = ReviewRow & {
  offering?: Pick<
    Records['inquiries']['offeringSnapshot'],
    'branchName' | 'serviceName'
  >;
};
type ReviewPage = {
  name: string;
  rating: { average: number; count: number }[];
  reviews: FeedbackRow[];
};
export type ReviewInput = Pick<Records['reviews'], 'stars' | 'text'>;
const publicProfiles = {
  COMPANY: companyProfile,
  BUSINESS: businessProfile,
  BRANCH: branchProfile,
};
const unavailable = () =>
  new AppError(404, 'NOT_FOUND', 'This resource is unavailable.');

function reviewDto(row: ReviewRow) {
  return {
    id: String(row._id),
    stars: row.stars,
    text: row.text,
    createdAt: toUtcDate(row.createdAt),
  };
}
function submissionDto(saved: SavedReview | null) {
  return {
    submitted: !!saved,
    review: saved?.moderationStatus === 'VISIBLE' ? reviewDto(saved) : null,
  };
}
function replay(saved: SavedReview, input: ReviewInput) {
  if (saved.stars !== input.stars || saved.text !== input.text)
    throw new AppError(409, 'CONFLICT', 'This inquiry already has a review.');
  return { created: false, data: submissionDto(saved) };
}

export function createReviewService(connection: Connection, models: Models) {
  const policy = createAccessPolicy(models);
  const scopes = {
    COMPANY: models.companies,
    BUSINESS: models.businesses,
    BRANCH: models.branches,
  };

  async function ownedInquiry(
    actor: Actor,
    id: string,
    session: ClientSession | null,
  ) {
    if (!(await policy.currentRole(actor, 'CUSTOMER', session)))
      throw accessDenied();
    const inquiry = await models.inquiries
      .findOne({ _id: id, customerId: actor._id })
      .session(session);
    if (!inquiry) throw unavailable();
    return inquiry;
  }
  function savedReview(
    inquiryId: Types.ObjectId,
    customerId: Types.ObjectId,
    session: ClientSession | null,
  ) {
    return models.reviews.findOne({ inquiryId, customerId }).session(session);
  }
  async function own(actor: Actor, id: string) {
    const inquiry = await ownedInquiry(actor, id, null);
    return submissionDto(await savedReview(inquiry._id, actor._id, null));
  }
  async function submit(actor: Actor, id: string, input: ReviewInput) {
    try {
      return await inTransaction(connection, async session => {
        const inquiry = await ownedInquiry(actor, id, session);
        const prior = await savedReview(inquiry._id, actor._id, session);
        if (prior) return replay(prior, input);
        const review = await new models.reviews({
          inquiryId: inquiry._id,
          ...input,
        }).save({ session });
        const event = await new models.pendingEvents({
          type: 'REVIEW_CREATED',
          subjectId: review._id,
        }).save({ session });
        await new models.activityEvents({
          type: 'REVIEW_CREATED',
          subjectId: review._id,
          sourceEventId: event._id,
          occurredAt: review.createdAt,
        }).save({ session });
        return { created: true, data: submissionDto(review) };
      });
    } catch (error) {
      if (
        !(error instanceof mongoose.mongo.MongoServerError) ||
        error.code !== 11000 ||
        error.keyPattern?.inquiryId !== 1
      )
        throw error;
      const inquiry = await ownedInquiry(actor, id, null);
      const winner = await savedReview(inquiry._id, actor._id, null);
      if (!winner) throw error;
      return replay(winner, input);
    }
  }

  function read(
    scope: ReviewScope,
    pipeline: PipelineStage[],
    session: ClientSession | null,
  ) {
    const query = scopes[scope]
      .aggregate<ReviewPage>(pipeline)
      .option({ maxTimeMS: 8000 });
    return (
      session ? query.session(session) : query.readConcern('snapshot')
    ).exec();
  }

  async function published(scope: ReviewScope, id: string, page: PublicPage) {
    const [row] = await read(
      scope,
      [
        ...publicProfiles[scope](new Types.ObjectId(id)),
        reviewList(reviewField[scope], page),
        { $project: { name: 1, rating: 1, reviews: 1 } },
      ],
      null,
    );
    if (!row) throw unavailable();
    return {
      scopeName: row.name,
      rating: publicRating(row),
      ...publicPageResult(row.reviews, page, reviewDto),
    };
  }
  async function feedback(
    actor: Actor,
    scope: ReviewScope,
    id: string,
    page: PublicPage,
  ) {
    return inTransaction(connection, async session => {
      const targetId = new Types.ObjectId(id);
      if (
        !(await policy.allows(actor, { scope, targetId }, ['REVIEW_READ'], {
          session,
        }))
      )
        throw accessDenied();
      const field = reviewField[scope];
      const [row] = await read(
        scope,
        [
          { $match: { _id: targetId } },
          ratingFor(field),
          reviewList(field, page, true),
          { $project: { name: 1, rating: 1, reviews: 1 } },
        ],
        session,
      );
      if (!row) throw unavailable();
      return {
        scopeName: row.name,
        rating: publicRating(row),
        ...publicPageResult(row.reviews, page, review => ({
          ...reviewDto(review),
          offering: review.offering
            ? {
                branchName: review.offering.branchName,
                serviceName: review.offering.serviceName,
              }
            : null,
        })),
      };
    });
  }
  return { own, submit, published, feedback };
}
