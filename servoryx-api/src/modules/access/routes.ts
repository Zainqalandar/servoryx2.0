import { Router, type Request, type RequestHandler } from 'express';
import { rateLimit } from 'express-rate-limit';
import type { Logger } from 'pino';
import { z } from 'zod';
import { AppError } from '../../shared/errors';
import { success } from '../../shared/contracts';
import { parsePagination } from '../../shared/pagination';
import { grantValue } from '../../shared/persistence/values';
import {
  acceptInput,
  enrollInput,
  grantParams,
  invitationParams,
  issueInput,
  memberParams,
} from './contracts';
import type { Actor } from './policy';
import type { createManagerAccessService } from './service';

const ownerInvites = '/owner/invitations';
const ownerMembers = '/owner/memberships';
const memberGrants = ownerMembers + '/:membershipId/grants';
const empty = z.strictObject({});

export function managerAccessRoutes(
  service: ReturnType<typeof createManagerAccessService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
  logger: Logger,
) {
  const router = Router();
  const throttle = (limit: number) =>
    rateLimit({
      limit,
      windowMs: 60000,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      handler: (_req, _res, next) =>
        next(
          new AppError(
            429,
            'RATE_LIMITED',
            'Too many invitation attempts. Try again shortly.',
          ),
        ),
      logger: {
        warn: () =>
          logger.warn({ event: 'invitation_rate_limit_configuration' }),
        error: () =>
          logger.error({ event: 'invitation_rate_limit_configuration' }),
      },
    });

  function endpoint(
    work: (actor: Actor, req: Request) => Promise<unknown>,
    status = 200,
    page = false,
  ): RequestHandler {
    return async (req, res) => {
      const actor = await authenticate(req.get('authorization'));
      if (!page) empty.parse(req.query);
      if (
        ['GET', 'HEAD', 'DELETE'].includes(req.method) &&
        req.body !== undefined
      )
        empty.parse(req.body);
      const data = await work(actor, req);
      if (status === 204) res.status(204).end();
      else res.status(status).json(success(req, data));
    };
  }

  router.post(
    ownerInvites,
    throttle(30),
    endpoint(
      (actor, req) =>
        service.issue(actor, issueInput.parse(req.body), String(req.id)),
      201,
    ),
  );
  router.get(
    ownerInvites,
    endpoint(
      (actor, req) =>
        service.listInvitations(actor, parsePagination(req.query)),
      200,
      true,
    ),
  );
  router.delete(
    ownerInvites + '/:invitationId',
    endpoint(
      (actor, req) =>
        service.revokeInvitation(
          actor,
          invitationParams.parse(req.params).invitationId,
          String(req.id),
        ),
      204,
    ),
  );
  router.post('/invitations/enroll', throttle(12), async (req, res) => {
    empty.parse(req.query);
    res
      .status(201)
      .json(
        success(
          req,
          await service.enroll(enrollInput.parse(req.body), String(req.id)),
        ),
      );
  });
  router.post(
    '/invitations/accept',
    throttle(12),
    endpoint((actor, req) =>
      service.accept(actor, acceptInput.parse(req.body).token, String(req.id)),
    ),
  );

  router.get(
    ownerMembers,
    endpoint(
      (actor, req) =>
        service.listMemberships(actor, parsePagination(req.query)),
      200,
      true,
    ),
  );
  router.delete(
    ownerMembers + '/:membershipId',
    endpoint(
      (actor, req) =>
        service.revokeMembership(
          actor,
          memberParams.parse(req.params).membershipId,
          String(req.id),
        ),
      204,
    ),
  );
  router.get(
    memberGrants,
    endpoint(
      (actor, req) =>
        service.listGrants(
          actor,
          memberParams.parse(req.params).membershipId,
          parsePagination(req.query),
          false,
        ),
      200,
      true,
    ),
  );
  router.put(
    memberGrants,
    endpoint((actor, req) =>
      service.setGrant(
        actor,
        memberParams.parse(req.params).membershipId,
        grantValue.parse(req.body),
        String(req.id),
      ),
    ),
  );
  router.delete(
    memberGrants + '/:grantId',
    endpoint((actor, req) => {
      const { membershipId, grantId } = grantParams.parse(req.params);
      return service.revokeGrant(actor, membershipId, grantId, String(req.id));
    }, 204),
  );

  router.get(
    '/manager/memberships',
    endpoint(
      (actor, req) => service.myMemberships(actor, parsePagination(req.query)),
      200,
      true,
    ),
  );
  router.get(
    '/manager/memberships/:membershipId/grants',
    endpoint(
      (actor, req) =>
        service.listGrants(
          actor,
          memberParams.parse(req.params).membershipId,
          parsePagination(req.query),
          true,
        ),
      200,
      true,
    ),
  );
  return router;
}
