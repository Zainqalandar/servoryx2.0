import { Router, type Request } from 'express';
import { z } from 'zod';
import { responseMeta, success } from '../../shared/contracts';
import type { createAuthService } from '../auth/service';
import type { createCompanyService } from '../companies/service';
import { scopedPage } from '../discovery/contracts';
import { missing as mediaMissing } from '../media/access';
import { assetParams } from '../media/contracts';
import type { createMediaService } from '../media/service';
import {
  categoryEdit,
  categoryInput,
  idParams,
  kindParams,
  recordDecision,
  recordParams,
  recordsQuery,
  reportDecision,
  reportInput,
  reportsQuery,
} from './contracts';
import type { createAdminRecords } from './records';
import type { createReports } from './reports';

const empty = z.strictObject({});
const evidence = idParams.extend(assetParams.shape);
const reportPath = '/admin/reports';
const recordPath = '/admin/records/:kind';
const categoryPath = '/admin/service-categories';
function noBody(req: Request) {
  if (req.body !== undefined) empty.parse(req.body);
}

export function moderationRoutes(
  records: ReturnType<typeof createAdminRecords>,
  reports: ReturnType<typeof createReports>,
  companies: Pick<ReturnType<typeof createCompanyService>, 'submission'>,
  media: Pick<ReturnType<typeof createMediaService>, 'link'>,
  authenticate: ReturnType<typeof createAuthService>['authenticate'],
) {
  const router = Router();
  const actorFor = (req: Request) => authenticate(req.get('authorization'));

  router.post('/reports', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    const result = await reports.submit(actor, reportInput.parse(req.body));
    res.status(result.created ? 201 : 200).json(success(req, result.data));
  });

  for (const admin of [false, true]) {
    router.get(admin ? reportPath : '/reports', async (req, res) => {
      const actor = await actorFor(req);
      noBody(req);
      const { status, ...pageInput } = reportsQuery.parse(req.query);
      const page = scopedPage(pageInput, [
        'reports',
        String(actor._id),
        admin,
        status,
      ]);
      res.json(success(req, await reports.page(actor, admin, page, status)));
    });
  }

  router.get('/admin/overview', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    noBody(req);
    res.json(success(req, await records.overview(actor)));
  });

  router.get(reportPath + '/:id', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    noBody(req);
    res.json(
      success(req, await reports.detail(actor, idParams.parse(req.params).id)),
    );
  });

  router.post(reportPath + '/:id/decision', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    res.json(
      success(
        req,
        await reports.decide(
          actor,
          idParams.parse(req.params).id,
          reportDecision.parse(req.body),
          responseMeta(req).requestId,
        ),
      ),
    );
  });

  router.post(
    reportPath + '/:id/evidence/:assetId/access',
    async (req, res) => {
      const actor = await actorFor(req);
      empty.parse(req.query);
      noBody(req);
      const { id, assetId } = evidence.parse(req.params);
      res.json(success(req, await reports.evidenceTicket(actor, id, assetId)));
    },
  );

  router.post(
    '/admin/verification-submissions/:id/evidence/:assetId/access',
    async (req, res) => {
      const actor = await actorFor(req);
      empty.parse(req.query);
      noBody(req);
      const { id, assetId } = evidence.parse(req.params);
      const submission = await companies.submission(actor, id, true);
      if (!submission.documents.some(ref => ref.assetId === assetId))
        throw mediaMissing();
      res.json(success(req, await media.link(actor, assetId)));
    },
  );

  router.get(recordPath, async (req, res) => {
    const actor = await actorFor(req);
    noBody(req);
    const { kind } = kindParams.parse(req.params);
    const { parentId, q, ...pageInput } = recordsQuery.parse(req.query);
    const page = scopedPage(pageInput, [
      'admin records',
      String(actor._id),
      kind,
      parentId,
      ...(q ? [q] : []),
    ]);
    res.json(success(req, await records.list(actor, kind, page, parentId, q)));
  });

  router.get(recordPath + '/:id', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    noBody(req);
    const { kind, id } = recordParams.parse(req.params);
    res.json(success(req, await records.detail(actor, kind, id)));
  });

  router.post(recordPath + '/:id/decision', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    const { kind, id } = recordParams.parse(req.params);
    res.json(
      success(
        req,
        await records.decide(
          actor,
          kind,
          id,
          recordDecision.parse(req.body),
          responseMeta(req).requestId,
        ),
      ),
    );
  });

  router.post(categoryPath, async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    res
      .status(201)
      .json(
        success(
          req,
          await records.category(
            actor,
            categoryInput.parse(req.body),
            responseMeta(req).requestId,
          ),
        ),
      );
  });

  router.patch(categoryPath + '/:id', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    res.json(
      success(
        req,
        await records.category(
          actor,
          categoryEdit.parse(req.body),
          responseMeta(req).requestId,
          idParams.parse(req.params).id,
        ),
      ),
    );
  });

  router.delete(categoryPath + '/:id', async (req, res) => {
    const actor = await actorFor(req);
    empty.parse(req.query);
    noBody(req);
    await records.deleteCategory(
      actor,
      idParams.parse(req.params).id,
      responseMeta(req).requestId,
    );
    res.status(204).end();
  });
  return router;
}
