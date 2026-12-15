import { z } from 'zod';
import { send } from '../../services/http';
import { authorized } from '../../services/session';
import { pageSchema, recordId } from '../owner/contracts';
import { rating } from '../discovery/discoveryApi';

export type ReviewScope = 'COMPANY' | 'BUSINESS' | 'BRANCH';
export type ReviewTarget = { scope: ReviewScope; id: string };
const collections = {
  COMPANY: 'companies',
  BUSINESS: 'businesses',
  BRANCH: 'branches',
} as const;

export const reviewInput = z.object({
  stars: z.number().int().min(1, 'Choose a rating from 1 to 5.').max(5),
  text: z.string().trim().min(1, 'Enter written feedback.').max(3000),
});
const review = reviewInput.extend({
  id: recordId,
  createdAt: z.iso.datetime({ precision: 3 }),
});
const ownState = z.object({
  submitted: z.boolean(),
  review: review.nullable(),
});
const offering = z.object({ branchName: z.string(), serviceName: z.string() });
const feedback = review.extend({ offering: offering.nullable() });
const summary = { scopeName: z.string(), rating };
const publishedPage = pageSchema(review).extend(summary);
const feedbackPage = pageSchema(feedback).extend(summary);
export type ReviewListPage = Omit<z.infer<typeof publishedPage>, 'items'> & {
  items: (z.infer<typeof review> & {
    offering?: z.infer<typeof offering> | null;
  })[];
};

const inquiryReview = (inquiryId: string) =>
  '/inquiries/' + recordId.parse(inquiryId) + '/review';
export const reviewApi = {
  own: (id: string, signal: AbortSignal) =>
    authorized(ownState, { url: inquiryReview(id), signal }),
  submit: (
    id: string,
    input: z.infer<typeof reviewInput>,
    signal: AbortSignal,
  ) =>
    authorized(ownState, {
      url: inquiryReview(id),
      method: 'POST',
      data: input,
      signal,
    }),
  published: (
    { scope, id }: ReviewTarget,
    cursor: string | null,
    signal: AbortSignal,
    limit?: number,
  ) =>
    send(publishedPage, {
      url:
        '/public/' + collections[scope] + '/' + recordId.parse(id) + '/reviews',
      params: { cursor, ...(limit === undefined ? {} : { limit }) },
      signal,
    }),
  feedback: (
    { scope, id }: ReviewTarget,
    cursor: string | null,
    signal: AbortSignal,
  ) =>
    authorized(feedbackPage, {
      url: '/company/feedback/' + scope + '/' + recordId.parse(id),
      params: { cursor },
      signal,
    }),
};
