import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import type { Actor } from '../access/policy';
import {
  inboxQuery,
  inquiryInput,
  inquiryParams,
  messageInput,
  messagePageQuery,
} from './contracts';
import type { SavedMessageDto } from './dto';
import type { createInquiryService } from './service';

const empty = z.strictObject({});

export function inquiryRoutes(
  service: ReturnType<typeof createInquiryService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
  publish?: (message: SavedMessageDto) => void,
) {
  const router = Router();
  function read(
    work: (actor: Actor, req: Request) => Promise<unknown>,
  ): RequestHandler {
    return async (req, res) => {
      const actor = await authenticate(req.get('authorization'));
      if (req.body !== undefined) empty.parse(req.body);
      res.json(success(req, await work(actor, req)));
    };
  }
  function write(
    work: (
      actor: Actor,
      req: Request,
    ) => Promise<{ created: boolean; data: unknown }>,
  ): RequestHandler {
    return async (req, res) => {
      const actor = await authenticate(req.get('authorization'));
      empty.parse(req.query);
      const { created, data } = await work(actor, req);
      res.status(created ? 201 : 200).json(success(req, data));
    };
  }

  router.get(
    '/inquiries',
    read((actor, req) => service.list(actor, inboxQuery.parse(req.query))),
  );
  router.post(
    '/inquiries',
    write(async (actor, req) => {
      const result = await service.create(actor, inquiryInput.parse(req.body));
      if (result.created) publish?.(result.data.firstMessage);
      return result;
    }),
  );
  router.get(
    '/inquiries/:inquiryId',
    read((actor, req) => {
      empty.parse(req.query);
      return service.detail(actor, inquiryParams.parse(req.params).inquiryId);
    }),
  );
  router.get(
    '/inquiries/:inquiryId/messages',
    read((actor, req) =>
      service.history(
        actor,
        inquiryParams.parse(req.params).inquiryId,
        messagePageQuery.parse(req.query),
      ),
    ),
  );
  router.post(
    '/inquiries/:inquiryId/messages',
    write(async (actor, req) => {
      const result = await service.send(
        actor,
        inquiryParams.parse(req.params).inquiryId,
        messageInput.parse(req.body),
      );
      if (result.created) publish?.(result.data);
      return result;
    }),
  );
  return router;
}
