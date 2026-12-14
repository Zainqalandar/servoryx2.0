import { Router } from 'express';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import type { createAuthService } from '../auth/service';
import { scopedPage } from '../discovery/contracts';
import { analyticsParams, analyticsPeriod, scopesQuery } from './contracts';
import type { createAnalyticsService } from './service';

const base = '/company/analytics';
const empty = z.strictObject({});

export function analyticsRoutes(
  service: ReturnType<typeof createAnalyticsService>,
  authenticate: ReturnType<typeof createAuthService>['authenticate'],
) {
  const router = Router();
  router.get(base + '/scopes', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (req.body !== undefined) empty.parse(req.body);
    const { level, ...pagination } = scopesQuery.parse(req.query);
    const page = scopedPage(pagination, [
      'analytics scopes',
      String(actor._id),
      level,
    ]);
    res.json(success(req, await service.scopes(actor, level, page)));
  });
  router.get(base + '/:scope/:id', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (req.body !== undefined) empty.parse(req.body);
    const { scope, id } = analyticsParams.parse(req.params);
    res.json(
      success(
        req,
        await service.dashboard(actor, scope, id, analyticsPeriod(req.query)),
      ),
    );
  });
  return router;
}
