import { Router, type Request } from 'express';
import { z } from 'zod';
import { recordId, success } from '../../shared/contracts';
import { paginationSchema } from '../../shared/pagination';
import { scopedPage } from '../discovery/contracts';
import type { RecordView } from '../analytics/activity';
import type { createAuthService } from '../auth/service';
import {
  createPost,
  createProduct,
  portfolioInput,
  productInput,
  visibilityInput,
} from './contracts';
import { showcaseParams } from './scope';
import type { createShowcaseService } from './service';

const empty = z.strictObject({});
const id = z.strictObject({ id: recordId });
const parent = '/showcase/:kind/:scope/:targetId';
function target(req: Request) {
  const { kind, scope, targetId } = req.params;
  return showcaseParams.parse({ kind, scope, targetId });
}
export function showcaseRoutes(
  service: ReturnType<typeof createShowcaseService>,
  authenticate: ReturnType<typeof createAuthService>['authenticate'],
  recordView?: RecordView,
) {
  const router = Router();
  for (const view of ['public', 'company']) {
    const pattern = '/' + view + parent;
    for (const detail of [false, true]) {
      router.get(pattern + (detail ? '/:id' : ''), async (req, res) => {
        if (req.body !== undefined) empty.parse(req.body);
        if (detail) empty.parse(req.query);
        const scope = target(req);
        const actor =
          view === 'company'
            ? await authenticate(req.get('authorization'))
            : null;
        const page = scopedPage(paginationSchema.parse(req.query), [
          view,
          actor?._id.toString(),
          scope.kind,
          scope.scope,
          scope.targetId,
        ]);
        const data = await service.browse(
          scope,
          actor,
          page,
          detail ? id.parse({ id: req.params.id }).id : undefined,
        );
        if (view === 'public' && detail && req.method === 'GET' && recordView && 'item' in data)
          await recordView(scope.kind === 'products' ? 'PRODUCT_VIEW' : 'PORTFOLIO_VIEW', data.item.id);
        res.json(success(req, data));
      });
    }
  }
  const path = '/company' + parent;
  router.post(path, async (req, res) => {
    empty.parse(req.query);
    const scope = target(req);
    const actor = await authenticate(req.get('authorization'));
    const { requestKey, ...input } = (
      scope.kind === 'products' ? createProduct : createPost
    ).parse(req.body);
    const result = await service.update(actor, scope, input, { requestKey });
    res.status(result.created ? 201 : 200).json(success(req, result.item));
  });
  router.put(path + '/:id', async (req, res) => {
    empty.parse(req.query);
    const scope = target(req);
    const actor = await authenticate(req.get('authorization'));
    const input = (
      scope.kind === 'products' ? productInput : portfolioInput
    ).parse(req.body);
    const result = await service.update(
      actor,
      scope,
      input,
      id.parse({ id: req.params.id }),
    );
    res.json(success(req, result.item));
  });
  router.patch(path + '/:id/visibility', async (req, res) => {
    empty.parse(req.query);
    const actor = await authenticate(req.get('authorization'));
    await service.publication(
      actor,
      target(req),
      id.parse({ id: req.params.id }).id,
      visibilityInput.parse(req.body).active,
    );
    res.status(204).end();
  });
  router.delete(path + '/:id', async (req, res) => {
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    const actor = await authenticate(req.get('authorization'));
    await service.publication(
      actor,
      target(req),
      id.parse({ id: req.params.id }).id,
      null,
    );
    res.status(204).end();
  });
  return router;
}
