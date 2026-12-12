import { Router } from 'express';
import { z } from 'zod';
import { responseMeta, success } from '../../shared/contracts';
import { parsePagination } from '../../shared/pagination';
import type { Actor } from '../media/access';
import {
  decisionInput,
  draftInput,
  profileInput,
  submissionParams,
  submitInput,
} from './contracts';
import type { createCompanyService } from './service';

const ownerPath = '/owner/company';
const historyPath = ownerPath + '/verification-submissions';
const adminPath = '/admin/verification-submissions';
const empty = z.strictObject({});

export function companyRoutes(
  service: ReturnType<typeof createCompanyService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
) {
  const router = Router();

  router.post(ownerPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    res
      .status(201)
      .json(
        success(
          req,
          await service.updateProfile(actor, draftInput.parse(req.body), true),
        ),
      );
  });

  router.get(ownerPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    res.json(success(req, await service.get(actor)));
  });

  router.patch(ownerPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    res.json(
      success(
        req,
        await service.updateProfile(actor, profileInput.parse(req.body), false),
      ),
    );
  });

  router.post(historyPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    const result = await service.submit(
      actor,
      submitInput.parse(req.body),
      responseMeta(req).requestId,
    );
    res.status(result.created ? 201 : 200).json(success(req, result.data));
  });

  router.get(historyPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(req, await service.history(actor, parsePagination(req.query))),
    );
  });

  router.get(historyPath + '/:submissionId', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(
        req,
        await service.submission(
          actor,
          submissionParams.parse(req.params).submissionId,
          false,
        ),
      ),
    );
  });

  router.get(adminPath, async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(req, await service.queue(actor, parsePagination(req.query))),
    );
  });

  router.get(adminPath + '/:submissionId', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    if (req.body !== undefined) empty.parse(req.body);
    res.json(
      success(
        req,
        await service.submission(
          actor,
          submissionParams.parse(req.params).submissionId,
          true,
        ),
      ),
    );
  });

  router.post(adminPath + '/:submissionId/decision', async (req, res) => {
    const actor = await authenticate(req.get('authorization'));
    empty.parse(req.query);
    const { submissionId } = submissionParams.parse(req.params);
    const result = await service.decide(
      actor,
      submissionId,
      decisionInput.parse(req.body),
      responseMeta(req).requestId,
    );
    res.json(success(req, result));
  });

  return router;
}
