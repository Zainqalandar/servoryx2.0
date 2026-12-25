import { Router, type Request, type RequestHandler } from 'express';
import { z } from 'zod';
import { success } from '../../shared/contracts';
import type { Actor } from '../access/policy';
import {
  inboxQuery,
  conversationQuery,
  discussionQuery,
  readInput,
  topicQuery,
  inquiryInput,
  inquiryParams,
  messageInput,
  messagePageQuery,
} from './contracts';
import type { SavedMessageDto } from './dto';
import type { ReceiptChange } from './conversations';
import type { createInquiryService } from './service';

const empty = z.strictObject({});

export function inquiryRoutes(
  service: ReturnType<typeof createInquiryService>,
  authenticate: (header: string | undefined) => Promise<Actor>,
  publish?: (message: SavedMessageDto) => void,
  publishReceipt?: (receipt: ReceiptChange) => void,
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
    '/conversations',
    read((actor, req) =>
      service.conversations(actor, conversationQuery.parse(req.query)),
    ),
  );
  router.get(
    '/conversations/branches',
    read((actor, req) => service.branches(actor, inboxQuery.parse(req.query))),
  );
  for (const kind of ['timeline', 'discussions']) {
    router.get(
      '/inquiries/:inquiryId/' + kind,
      read((actor, req) =>
        service.timeline(
          actor,
          inquiryParams.parse(req.params).inquiryId,
          (kind === 'discussions' ? discussionQuery : topicQuery).parse(
            req.query,
          ),
          kind === 'discussions',
        ),
      ),
    );
  }
  router.post(
    '/inquiries/:inquiryId/read',
    write(async (actor, req) => {
      const { messageId, status } = readInput.parse(req.body);
      const receipt = await service.markRead(
        actor,
        inquiryParams.parse(req.params).inquiryId,
        messageId,
        status,
      );
      if (receipt) publishReceipt?.(receipt);
      return { created: false, data: { recorded: true } };
    }),
  );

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
