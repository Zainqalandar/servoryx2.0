import { Router, type Request } from 'express';
import { z } from 'zod';
import { recordId, success } from '../../shared/contracts';
import { paginationSchema } from '../../shared/pagination';
import type { createAuthService } from '../auth/service';
import { scopedPage } from '../discovery/contracts';
import { inquiryParams } from '../inquiries/contracts';
import { reviewScopes } from './pipelines';
import type { createReviewService } from './service';

const empty = z.strictObject({});
const idParams = z.strictObject({ id: recordId });
const scopeParams = idParams.extend({ scope: z.enum(reviewScopes) });
const submission = z.strictObject({
  stars: z.number().int().min(1).max(5),
  text: z.string().trim().min(1).max(3000),
});
function checkBody(req: Request) {
  if (req.body !== undefined) empty.parse(req.body);
}
const publicCollections = {
  companies: 'COMPANY',
  businesses: 'BUSINESS',
  branches: 'BRANCH',
} as const;

export function reviewRoutes(
  service: ReturnType<typeof createReviewService>,
  authenticate: ReturnType<typeof createAuthService>['authenticate'],
) {
  const router = Router();
  const inquiryReview = '/inquiries/:inquiryId/review';
  router.get(inquiryReview, async (req, res) => {
    checkBody(req);
    empty.parse(req.query);
    const actor = await authenticate(req.get('authorization'));
    res.json(
      success(
        req,
        await service.own(actor, inquiryParams.parse(req.params).inquiryId),
      ),
    );
  });
  router.post(inquiryReview, async (req, res) => {
    empty.parse(req.query);
    const actor = await authenticate(req.get('authorization'));
    const { inquiryId } = inquiryParams.parse(req.params);
    const result = await service.submit(
      actor,
      inquiryId,
      submission.parse(req.body),
    );
    res.status(result.created ? 201 : 200).json(success(req, result.data));
  });
  for (const [collection, scope] of Object.entries(publicCollections)) {
    router.get('/public/' + collection + '/:id/reviews', async (req, res) => {
      checkBody(req);
      const { id } = idParams.parse(req.params);
      const page = scopedPage(paginationSchema.parse(req.query), [
        'public reviews',
        scope,
        id,
      ]);
      res.json(success(req, await service.published(scope, id, page)));
    });
  }
  router.get('/company/feedback/:scope/:id', async (req, res) => {
    checkBody(req);
    const actor = await authenticate(req.get('authorization'));
    const { scope, id } = scopeParams.parse(req.params);
    const page = scopedPage(paginationSchema.parse(req.query), [
      'company feedback',
      String(actor._id),
      scope,
      id,
    ]);
    res.json(success(req, await service.feedback(actor, scope, id, page)));
  });
  return router;
}
